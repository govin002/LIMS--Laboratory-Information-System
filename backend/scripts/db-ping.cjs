#!/usr/bin/env node
/**
 * db-ping.cjs - fast PostgreSQL reachability check for the LIMS backend.
 *
 * Useful because the #1 cause of a failed bootstrap on this workstation is
 * the local PostgreSQL service being stopped, which surfaces as:
 *
 *     PrismaClientInitializationError:
 *     Can't reach database server at `localhost:5432`
 *
 * The check is a plain TCP connect, so it runs in a fraction of a second and
 * needs no database driver. On failure it also reports the state of the
 * Windows PostgreSQL service(s) and prints the exact recovery commands.
 *
 * Usage:
 *     npm run db:ping
 *
 * Exit codes:
 *     0 - the configured host:port accepts TCP connections
 *     1 - unreachable, or DATABASE_URL is missing/invalid
 */

'use strict';

const fs = require('fs');
const net = require('net');
const path = require('path');
const { execFileSync } = require('child_process');

const TIMEOUT_MS = 5000;

/** Minimal .env reader (no dependency, no console banner). */
function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, 'utf8');
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    const quoted =
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"));
    if (quoted && value.length >= 2) value = value.slice(1, -1);
    if (!(key in process.env)) process.env[key] = value;
  }
}

/** Resolve the PostgreSQL service states on Windows (best effort). */
function windowsPostgresServices() {
  if (process.platform !== 'win32') return null;
  const ps = [
    '-NoProfile',
    '-NonInteractive',
    '-Command',
    "Get-Service | Where-Object { $_.Name -like '*postgres*' } | ForEach-Object { '{0} -> {1}' -f $_.Name, $_.Status }",
  ];
  try {
    return execFileSync('powershell', ps, { encoding: 'utf8', timeout: 8000 }).trim();
  } catch {
    return null;
  }
}

/** Resolve true when a TCP connection to host:port succeeds. */
function probe(host, port, timeoutMs) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (ok, reason) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({ ok, reason });
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true, null));
    socket.once('timeout', () => finish(false, 'timeout'));
    socket.once('error', (err) => finish(false, err.code || err.message));
    socket.connect(port, host);
  });
}

function printRecoveryHelp() {
  console.log('');
  console.log('  The PostgreSQL server is not accepting connections.');
  console.log('  On Windows it runs as a service that can stop after a crash and');
  console.log('  does not always restart itself. Recovery (Administrator shell):');
  console.log('');
  console.log('      Start-Service postgresql-x64-17');
  console.log('');
  console.log('  Permanent fix (one time, from the repository root):');
  console.log('');
  console.log('      powershell -ExecutionPolicy Bypass -File scripts\\Fix-PostgresService.ps1');
  console.log('');
}

async function main() {
  loadEnvFile(path.join(__dirname, '..', '.env'));

  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.error('  [X] DATABASE_URL is not set.');
    console.error('      Create backend/.env from backend/.env.example first.');
    process.exit(1);
  }

  let parsed;
  try {
    parsed = new URL(dbUrl);
  } catch {
    console.error('  [X] DATABASE_URL is not a valid connection URL.');
    process.exit(1);
  }

  const host = parsed.hostname || 'localhost';
  const port = Number(parsed.port || 5432);
  const database = (parsed.pathname || '').replace(/^\//, '') || '(default)';

  console.log(`  Checking PostgreSQL at ${host}:${port} (database "${database}") ...`);

  const { ok, reason } = await probe(host, port, TIMEOUT_MS);

  if (ok) {
    console.log('  [OK] TCP connection accepted - the database server is up.');
    process.exit(0);
  }

  console.error(`  [X] Cannot reach ${host}:${port} - ${reason}`);
  if (reason === 'ECONNREFUSED') {
    console.error('      Nothing is listening on that port: the server is stopped.');
  } else if (reason === 'timeout') {
    console.error('      Connection timed out: firewall, VPN or wrong host.');
  }

  const services = windowsPostgresServices();
  if (services) {
    console.error('');
    console.error('  PostgreSQL service state:');
    for (const line of services.split(/\r?\n/)) console.error(`      ${line}`);
  }

  printRecoveryHelp();
  process.exit(1);
}

main().catch((error) => {
  console.error(`  [X] db-ping failed: ${error && error.message ? error.message : error}`);
  process.exit(1);
});
