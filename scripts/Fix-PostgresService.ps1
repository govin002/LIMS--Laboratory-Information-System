#requires -version 5.1
<#
.SYNOPSIS
    Restores and hardens the local PostgreSQL Windows service used by the LIMS backend.

.DESCRIPTION
    Symptom this script fixes:

        PrismaClientInitializationError:
        Can't reach database server at `localhost:5432`

    On this workstation PostgreSQL 17 keeps crashing with exception
    c0000006 (STATUS_IN_PAGE_ERROR) because its data directory lives on a
    secondary hard disk that Windows powers down after a few seconds of idle
    (power setting "Turn off hard disk after"). Every crash kills the
    "postgresql-x64-17" service, and because the service has no recovery
    actions configured it stays down until somebody starts it by hand - which
    is why the backend works, then breaks again "every second time".

    The script is idempotent and does five things:
      1. removes a stale postmaster.pid left behind by a crashed postmaster
      2. makes sure the service is set to start automatically and starts it
      3. configures Service Control Manager recovery (auto restart after crash)
      4. stops Windows from spinning the disk down (AC + battery)
      5. registers the "LIMS - PostgreSQL Watchdog" scheduled task that
         restarts the service whenever it is found stopped (runs at Windows
         startup and every minute via Ensure-PostgresRunning.ps1), so a
         service that goes down silently heals without anyone noticing

.PARAMETER ServiceName
    Windows service name. Default: postgresql-x64-17

.PARAMETER DataDir
    PostgreSQL data directory. Default: D:\PostgreSQL17\data

.PARAMETER Port
    TCP port to verify after startup. Default: 5432

.PARAMETER NoSpinDownFix
    Only clean the lock file / start the service / set recovery. Keep the
    current power plan untouched.

.PARAMETER NoElevate
    Fail instead of re-launching itself with "Run as Administrator".

.EXAMPLE
    # Normal use - run from the repository root (UAC prompt will appear):
    powershell -ExecutionPolicy Bypass -File .\scripts\Fix-PostgresService.ps1

.EXAMPLE
    # Already in an elevated PowerShell, skip the elevation dance:
    .\scripts\Fix-PostgresService.ps1 -NoElevate

.NOTES
    Safe to re-run at any time. Requires an Administrator token because it
    manipulates a Windows service and the active power scheme.
#>

[CmdletBinding()]
param(
    [string]$ServiceName = 'postgresql-x64-17',
    [string]$DataDir     = 'D:\PostgreSQL17\data',
    [int]$Port           = 5432,
    [switch]$NoSpinDownFix,
    [switch]$NoElevate
)

$ErrorActionPreference = 'Stop'

# --- Output helpers ----------------------------------------------
function Write-Section([string]$Text) {
    Write-Host ''
    Write-Host ("=== $Text " + ('=' * [Math]::Max(0, 58 - $Text.Length))) -ForegroundColor Cyan
}
function Write-Info([string]$Text)  { Write-Host "  [i]  $Text" -ForegroundColor Gray }
function Write-Ok([string]$Text)    { Write-Host "  [OK] $Text" -ForegroundColor Green }
function Write-Warn([string]$Text)  { Write-Host "  [!]  $Text" -ForegroundColor Yellow }
function Write-Fail([string]$Text)  { Write-Host "  [X]  $Text" -ForegroundColor Red }

Write-Host ''
Write-Host 'LIMS - PostgreSQL service recovery' -ForegroundColor White
Write-Host '---------------------------------'

# --- 1. Elevation ------------------------------------------------
$identity  = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = New-Object Security.Principal.WindowsPrincipal($identity)
$isAdmin   = $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin) {
    if ($NoElevate) {
        Write-Fail 'This script must run with Administrator rights.'
        Write-Info 'Open "Windows PowerShell" via right-click > "Run as administrator" and re-run.'
        exit 1
    }

    Write-Warn 'Not running elevated - relaunching with "Run as Administrator".'
    Write-Info 'Please accept the UAC prompt to continue.'

    $argList = @(
        '-NoProfile', '-ExecutionPolicy', 'Bypass',
        '-File', $PSCommandPath,
        '-ServiceName', $ServiceName,
        '-DataDir', $DataDir,
        '-Port', $Port
    )
    if ($NoSpinDownFix) { $argList += '-NoSpinDownFix' }

    Start-Process -FilePath 'powershell.exe' -ArgumentList $argList -Verb RunAs | Out-Null
    exit 0
}

Write-Ok 'Running with Administrator rights.'

# --- 2. Service must exist ---------------------------------------
Write-Section 'Service'
$svc = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue
if (-not $svc) {
    Write-Fail "Windows service '$ServiceName' was not found on this machine."
    Write-Info 'List PostgreSQL services with:  Get-Service *postgres*'
    exit 1
}
Write-Info "Name      : $($svc.Name)"
Write-Info "Display   : $($svc.DisplayName)"
Write-Info "Status    : $($svc.Status)"
Write-Info "StartType : $($svc.StartType)"

# --- 3. Remove a stale postmaster.pid ----------------------------
Write-Section 'Crash leftovers'
$pidFile = Join-Path $DataDir 'postmaster.pid'
if (Test-Path $pidFile) {
    $stalePid = (Get-Content $pidFile -TotalCount 1 -ErrorAction SilentlyContinue)
    $alive    = $null
    if ($stalePid -and $stalePid.Trim() -match '^\d+$') {
        $alive = Get-Process -Id ([int]$stalePid.Trim()) -ErrorAction SilentlyContinue
    }

    if ($alive) {
        Write-Info "postmaster.pid points at live PID $stalePid ($($alive.ProcessName)) - keeping it."
    } else {
        $backup = "$pidFile.bak-" + (Get-Date -Format 'yyyyMMddHHmmss')
        Move-Item -Path $pidFile -Destination $backup -Force
        Write-Ok "Removed stale postmaster.pid (PID $stalePid is no longer running)."
        Write-Info "Backup kept at: $backup"
    }
} else {
    Write-Info 'No postmaster.pid present - nothing to clean.'
}

# --- 4. Start the service ----------------------------------------
Write-Section 'Start service'
if ((Get-Service -Name $ServiceName).Status -eq 'Running') {
    Write-Ok 'Service is already running.'
} else {
    try {
        Start-Service -Name $ServiceName
    } catch {
        Write-Fail "Could not start the service: $($_.Exception.Message)"
        Write-Info "Inspect the PostgreSQL log directory: $DataDir\log"
        exit 1
    }

    $deadline = (Get-Date).AddSeconds(60)
    while ((Get-Service -Name $ServiceName).Status -ne 'Running' -and (Get-Date) -lt $deadline) {
        Start-Sleep -Milliseconds 500
    }

    if ((Get-Service -Name $ServiceName).Status -eq 'Running') {
        Write-Ok 'Service started.'
    } else {
        Write-Fail 'Service did not reach the "Running" state within 60 seconds.'
        Write-Info "Inspect the PostgreSQL log directory: $DataDir\log"
        exit 1
    }
}

# --- 5. Automatic restart on crash -------------------------------
Write-Section 'Automatic restart on crash'
& sc.exe config $ServiceName start= auto | Out-Null
Write-Ok 'Startup type set to "Automatic".'

# restart after 5s, then 15s, then 60s; failure counter resets daily.
$reset = 86400
& sc.exe failure $ServiceName reset= $reset 'actions=' 'restart/5000/restart/15000/restart/60000' | Out-Null
& sc.exe failureflag $ServiceName 1 | Out-Null
Write-Ok 'Recovery configured: restart after 5s / 15s / 60s.'

# --- 6. Stop the disk from spinning down -------------------------
Write-Section 'Disk spin-down (prevents the postgres.exe c0000006 crashes)'
if ($NoSpinDownFix) {
    Write-Info 'Skipped because -NoSpinDownFix was given.'
} else {
    & powercfg /setacvalueindex SCHEME_CURRENT SUB_DISK DISKIDLE 0 | Out-Null
    & powercfg /setdcvalueindex SCHEME_CURRENT SUB_DISK DISKIDLE 0 | Out-Null
    & powercfg /setactive SCHEME_CURRENT | Out-Null
    Write-Ok 'Hard disks are no longer powered down when idle (AC + battery).'
}

# --- 7. Watchdog scheduled task ------------------------------------
Write-Section 'Watchdog (restart the service if it ever stops again)'
$watchdog = Join-Path $PSScriptRoot 'Ensure-PostgresRunning.ps1'
if (-not (Test-Path $watchdog)) {
    Write-Warn "Watchdog script not found at $watchdog - task not registered."
} else {
    $watchdogArg = "-NoProfile -ExecutionPolicy Bypass -File `"$watchdog`""
    $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $watchdogArg
    # NOTE: the Task Scheduler XML rejects repetition intervals shorter than
    # 1 minute (PT30S fails with 0x80041318), so the watchdog ticks once a
    # minute plus once at Windows startup.
    $triggers = @(
        (New-ScheduledTaskTrigger -AtStartup),
        (New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) `
            -RepetitionInterval (New-TimeSpan -Minutes 1) `
            -RepetitionDuration (New-TimeSpan -Days 3650))
    )
    $principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -RunLevel Highest
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable `
        -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
        -ExecutionTimeLimit (New-TimeSpan -Minutes 5)
    try {
        Register-ScheduledTask -TaskName 'LIMS - PostgreSQL Watchdog' `
            -Action $action -Trigger $triggers -Principal $principal `
            -Settings $settings -Force -ErrorAction Stop | Out-Null
        $registered = Get-ScheduledTask -TaskName 'LIMS - PostgreSQL Watchdog' -ErrorAction Stop
        if ($registered) {
            Write-Ok 'Watchdog task registered: at startup + every minute (as SYSTEM).'
        } else {
            Write-Fail 'Watchdog task could not be verified after registration.'
        }
    } catch {
        Write-Fail "Could not register watchdog task: $($_.Exception.Message)"
        Write-Info 'The service still auto-restarts after a witnessed crash, but a'
        Write-Info 'service found stopped will not self-heal until this task exists.'
    }
}

# --- 8. Verify ----------------------------------------------------
Write-Section 'Verify'
$status = (Get-Service -Name $ServiceName).Status
Write-Info "Service status : $status"

$portOk = $false
try {
    $client = New-Object System.Net.Sockets.TcpClient
    $client.Connect('127.0.0.1', $Port)
    $portOk = $client.Connected
    $client.Close()
} catch {
    $portOk = $false
}
if ($portOk) {
    Write-Ok "TCP 127.0.0.1:$Port is accepting connections."
} else {
    Write-Fail "Nothing is listening on TCP 127.0.0.1:$Port."
    Write-Info 'Check pg_hba.conf / postgresql.conf (listen_addresses, port).'
}

# --- Summary ------------------------------------------------------
Write-Host ''
if ($status -eq 'Running' -and $portOk) {
    Write-Host 'PostgreSQL is up and the service will heal itself from now on.' -ForegroundColor Green
    Write-Host ''
    Write-Host 'Next step - verify from the repository:' -ForegroundColor White
    Write-Host '    cd backend'
    Write-Host '    npm run db:ping'
    Write-Host ''
    Write-Host 'Tip: the definitive fix is to move PostgreSQL off the' -ForegroundColor DarkGray
    Write-Host '     spinning hard disk onto the SSD (C:).' -ForegroundColor DarkGray
    exit 0
} else {
    Write-Host 'PostgreSQL could not be fully verified - see the messages above.' -ForegroundColor Yellow
    exit 1
}
