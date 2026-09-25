#requires -version 5.1
<#
.SYNOPSIS
    LIMS watchdog - keeps the local PostgreSQL Windows service running.

.DESCRIPTION
    Registers nothing by itself; it is executed unattended by a scheduled
    task that Fix-PostgresService.ps1 creates ("LIMS - PostgreSQL Watchdog"):
      - once at Windows startup, and
      - every minute while the machine is on.

    Symptom this watchdog heals - the backend failing with:

        PrismaClientInitializationError:
        Can't reach database server at `localhost:5432`

    The Windows service can end up stopped (crash loop, stale postmaster.pid
    left behind by a dead postmaster, machine sleep). SCM recovery only fires
    when it witnesses the failure, so a service that is simply "stopped"
    stays down forever - this script closes that gap.

    Each run is idempotent and cheap when everything is healthy (a TCP probe
    and an exit, well under a second):
      1. service Running and the port accepts connections -> done (silent)
      2. otherwise remove a stale postmaster.pid whose PID is no longer alive
      3. start (or restart a hung) service and wait until the port answers

    Only actions and failures are appended to
    scripts\logs\postgres-watchdog.log; healthy runs write nothing.

    The scheduled task runs as SYSTEM so lock cleanup and Start-Service always
    succeed. Run manually from an elevated shell for the same effect.

.PARAMETER ServiceName
    Windows service name. Default: postgresql-x64-17. If the exact name is
    not found, the first *postgres* service on the machine is used.

.PARAMETER DataDir
    PostgreSQL data directory holding postmaster.pid.
    Default: D:\PostgreSQL17\data

.PARAMETER Port
    TCP port that must accept connections once the service is up. Default: 5432

.PARAMETER StartTimeoutSec
    How long to wait for the port after issuing a start. Default: 60

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\scripts\Ensure-PostgresRunning.ps1

.NOTES
    Safe to run repeatedly. Exit codes: 0 = healthy, 1 = could not heal.
    Companion of Fix-PostgresService.ps1 (one-time hardening).
#>

[CmdletBinding()]
param(
    [string]$ServiceName  = 'postgresql-x64-17',
    [string]$DataDir      = 'D:\PostgreSQL17\data',
    [int]$Port            = 5432,
    [int]$StartTimeoutSec = 60
)

$ErrorActionPreference = 'Stop'

# --- Helpers -------------------------------------------------------

function Write-WatchdogLog([string]$Text) {
    try {
        $dir = Join-Path $PSScriptRoot 'logs'
        if (-not (Test-Path $dir)) {
            New-Item -ItemType Directory -Path $dir -Force | Out-Null
        }
        $line = '{0} {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Text
        Add-Content -Path (Join-Path $dir 'postgres-watchdog.log') -Value $line
    } catch {
        # never fail because logging failed
    }
}

function Test-PortOpen {
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $task = $client.ConnectAsync('127.0.0.1', $Port)
        if (-not $task.Wait(1500)) { return $false }
        return $client.Connected
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

# --- 0. Locate the service (best effort) ---------------------------
$svc = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue
if (-not $svc) {
    $svc = Get-Service -Name '*postgres*' -ErrorAction SilentlyContinue |
        Select-Object -First 1
    if (-not $svc) {
        # No PostgreSQL on this machine - nothing to do, stay silent.
        exit 0
    }
    $ServiceName = $svc.Name
}

# --- 1. Healthy? ---------------------------------------------------
$portOpen = Test-PortOpen
if ($svc.Status -eq 'Running' -and $portOpen) {
    exit 0
}
Write-WatchdogLog ("heal: service '{0}' status={1}, port {2} open={3}" -f `
    $ServiceName, $svc.Status, $Port, $portOpen)

# Running but silent: give a mid-startup server a moment before restarting.
if ($svc.Status -eq 'Running' -and -not $portOpen) {
    $grace = (Get-Date).AddSeconds(10)
    while ((Get-Date) -lt $grace -and -not (Test-PortOpen)) {
        Start-Sleep -Milliseconds 500
    }
    if (Test-PortOpen) { exit 0 }
}

# --- 2. Remove a stale postmaster.pid ------------------------------
$pidFile = Join-Path $DataDir 'postmaster.pid'
if (Test-Path $pidFile) {
    $stalePid = (Get-Content $pidFile -TotalCount 1 -ErrorAction SilentlyContinue)
    $alive = $null
    if ($stalePid -and $stalePid.Trim() -match '^\d+$') {
        $alive = Get-Process -Id ([int]$stalePid.Trim()) -ErrorAction SilentlyContinue
    }
    if (-not $alive) {
        try {
            $backup = "$pidFile.bak-" + (Get-Date -Format 'yyyyMMddHHmmss')
            Move-Item -Path $pidFile -Destination $backup -Force -ErrorAction Stop
            Write-WatchdogLog "removed stale postmaster.pid (PID $stalePid not running)"
        } catch {
            Write-WatchdogLog "could not remove stale postmaster.pid: $($_.Exception.Message)"
        }
    }
}

# --- 3. (Re)start the service --------------------------------------
try {
    if ($svc.Status -eq 'Running') {
        Write-WatchdogLog 'service running but port closed - restarting'
        Restart-Service -Name $ServiceName -Force -ErrorAction Stop
    } else {
        Start-Service -Name $ServiceName -ErrorAction Stop
        Write-WatchdogLog "started service '$ServiceName'"
    }
} catch {
    Write-WatchdogLog "start/restart of '$ServiceName' failed: $($_.Exception.Message)"
    exit 1
}

# --- 4. Wait until the port accepts connections ---------------------
$deadline = (Get-Date).AddSeconds($StartTimeoutSec)
while ((Get-Date) -lt $deadline) {
    Start-Sleep -Milliseconds 500
    if (Test-PortOpen) {
        Write-WatchdogLog "service '$ServiceName' healthy again (port $Port accepting connections)"
        exit 0
    }
}

Write-WatchdogLog "service '$ServiceName' did not accept connections within $StartTimeoutSec seconds"
exit 1
