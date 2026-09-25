/* ═══════════════════════════════════════════════════════════════
   Bootstrap Script — runs before the NestJS app starts.
   On first run:
     1. Applies all Prisma migrations (creates all tables)
     2. Seeds RBAC permissions, system roles, and the admin user
        (username: admin / password: Admin@123) with the Superadmin
        role that has ALL permissions.
   Subsequent runs are no-ops (idempotent upserts).
   ═══════════════════════════════════════════════════════════════ */

import { execFileSync, execSync } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

/* ─── Permission Matrix ──────────────────────────────────────── */

const PERMISSION_MATRIX = [
  {
    resource: 'users',
    actions: ['create', 'read', 'update', 'delete', 'assign_roles'],
  },
  {
    resource: 'roles',
    actions: ['create', 'read', 'update', 'delete', 'assign_permissions'],
  },
  {
    resource: 'patients',
    actions: ['create', 'read', 'update', 'delete', 'export'],
  },
  {
    resource: 'samples',
    actions: ['create', 'read', 'update', 'delete', 'process', 'export'],
  },
  { resource: 'tests', actions: ['create', 'read', 'update', 'delete'] },
  {
    resource: 'billing',
    actions: ['create', 'read', 'update', 'delete', 'export', 'apply_discount'],
  },
  {
    resource: 'reports',
    actions: ['create', 'read', 'update', 'delete', 'export', 'sign'],
  },
  { resource: 'dashboard', actions: ['read', 'export'] },
  { resource: 'audit_logs', actions: ['read', 'export'] },
  {
    resource: 'results',
    actions: [
      'entry',
      'verify',
      'authorize',
      'dispatch',
      'reopen',
      'edit_locked',
    ],
  },
];

/* ─── System Roles ───────────────────────────────────────────── */

const SYSTEM_ROLES = [
  {
    name: 'Superadmin',
    description: 'Superior role — full system access (all permissions)',
    isSystem: true,
    grantAll: true,
  },
  {
    name: 'Admin',
    description: 'Full system access',
    isSystem: true,
    grantAll: true,
  },
  {
    name: 'Lab Technician',
    description: 'Manages samples and results',
    isSystem: true,
    permissions: [
      'patients:read',
      'samples:create',
      'samples:read',
      'samples:update',
      'samples:process',
      'tests:read',
      'reports:create',
      'reports:read',
      'reports:update',
      'reports:sign',
      'results:entry',
      'results:verify',
      'dashboard:read',
    ],
  },
  {
    name: 'Doctor',
    description: 'Views patient data and reports',
    isSystem: true,
    permissions: [
      'patients:read',
      'samples:read',
      'tests:read',
      'reports:read',
      'reports:export',
      'results:verify',
      'results:authorize',
      'results:reopen',
      'dashboard:read',
    ],
  },
  {
    name: 'Receptionist',
    description: 'Manages patient registration and billing',
    isSystem: true,
    permissions: [
      'patients:create',
      'patients:read',
      'patients:update',
      'samples:create',
      'samples:read',
      'tests:read',
      'billing:create',
      'billing:read',
      'billing:update',
      'reports:read',
      'dashboard:read',
    ],
  },
];

/* ─── Master Data ────────────────────────────────────────────── */

const DEPARTMENTS = [
  { code: 'HEMATO', name: 'Hematology', sortOrder: 1 },
  { code: 'BIOCH', name: 'Biochemistry', sortOrder: 2 },
  { code: 'MICRO', name: 'Microbiology', sortOrder: 3 },
  { code: 'SERO', name: 'Serology', sortOrder: 4 },
  { code: 'IMMUNO', name: 'Immunology', sortOrder: 5 },
];

const METHODS = [
  { code: 'AA', name: 'Automated Analyzer' },
  { code: 'MICRO', name: 'Microscopy' },
  { code: 'CAS', name: 'Culture & Sensitivity' },
  { code: 'ELISA', name: 'ELISA' },
  { code: 'MANUAL', name: 'Manual Method' },
];

const SOURCES = [
  { code: 'BLOOD', name: 'Blood' },
  { code: 'URINE', name: 'Urine' },
  { code: 'SPUTUM', name: 'Sputum' },
  { code: 'STOOL', name: 'Stool' },
  { code: 'CSF', name: 'CSF' },
  { code: 'SWAB', name: 'Swab' },
  { code: 'SERUM', name: 'Serum' },
  { code: 'PLASMA', name: 'Plasma' },
];

const UNITS = [
  { code: 'MGDL', name: 'mg/dL' },
  { code: 'GDL', name: 'g/dL' },
  { code: 'IUL', name: 'IU/L' },
  { code: 'UL', name: 'U/L' },
  { code: 'CELLS', name: 'Cells/μL' },
  { code: 'PCT', name: '%' },
  { code: 'RATIO', name: 'Ratio' },
  { code: 'FL', name: 'fL' },
  { code: 'PG', name: 'pg' },
  { code: 'MMOL', name: 'mmol/L' },
  { code: 'CFU', name: 'CFU/mL' },
];

const ORGANISMS = [
  { name: 'E. coli', prefix: 'ECO' },
  { name: 'Staphylococcus aureus', prefix: 'SAU' },
  { name: 'Pseudomonas aeruginosa', prefix: 'PAE' },
  { name: 'Klebsiella pneumoniae', prefix: 'KPN' },
  { name: 'Streptococcus pyogenes', prefix: 'SPY' },
  { name: 'Salmonella typhi', prefix: 'STY' },
  { name: 'Proteus mirabilis', prefix: 'PMI' },
  { name: 'Enterococcus faecalis', prefix: 'EFA' },
  { name: 'Acinetobacter baumannii', prefix: 'ABA' },
  { name: 'Candida albicans', prefix: 'CAL' },
];

const ANTIBIOTICS = [
  'Amoxicillin',
  'Amoxicillin/Clavulanic Acid',
  'Ampicillin',
  'Azithromycin',
  'Cefepime',
  'Cefixime',
  'Cefotaxime',
  'Cefoxitin',
  'Ceftazidime',
  'Ceftriaxone',
  'Cefuroxime',
  'Cephalexin',
  'Ciprofloxacin',
  'Clindamycin',
  'Co-trimoxazole',
  'Doxycycline',
  'Erythromycin',
  'Gentamicin',
  'Imipenem',
  'Levofloxacin',
  'Meropenem',
  'Nitrofurantoin',
  'Norfloxacin',
  'Ofloxacin',
  'Penicillin',
  'Piperacillin/Tazobactam',
  'Tetracycline',
  'Tobramycin',
  'Vancomycin',
];

/* ─── Step 1: Apply Prisma Migrations ────────────────────────── */

function applyMigrations(): void {
  console.log('━━━ Applying Prisma migrations ─────');
  const prismaCli = path.join(
    process.cwd(),
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'prisma.cmd' : 'prisma',
  );
  if (!fs.existsSync(prismaCli)) {
    throw new Error(
      `Prisma CLI not found at ${prismaCli}. Run "npm install" first.`,
    );
  }
  const schemaPath = path.join(process.cwd(), 'prisma', 'schema.prisma');
  try {
    const output = execSync(
      `"${prismaCli}" migrate deploy --schema "${schemaPath}"`,
      { encoding: 'utf8' },
    );
    console.log(output);
    console.log('  ✓ Migrations applied successfully');
  } catch (err: unknown) {
    const migrateErr =
      err instanceof Error
        ? err.message.split('\n')[0] || err.message
        : String(err);
    console.error('  ⚠ migrate deploy failed:', migrateErr);
    console.log('  → Trying "prisma db push" as fallback...');
    try {
      const output = execSync(
        `"${prismaCli}" db push --schema "${schemaPath}" --accept-data-loss`,
        { encoding: 'utf8' },
      );
      console.log(output);
      console.log('  ✓ Database schema pushed successfully');
    } catch (pushErr: unknown) {
      const pushErrMsg =
        pushErr instanceof Error
          ? pushErr.message.split('\n')[0] || pushErr.message
          : String(pushErr);
      console.error('  ❌ Failed to create database schema:', pushErrMsg);
      throw pushErr;
    }
  }
}

/* ─── Step 2: Seed RBAC + Super Admin ────────────────────────── */

async function seedRbacAndSuperAdmin(): Promise<void> {
  console.log('\n━━━ Seeding RBAC & Super Admin ─────');

  // 1. Create all permissions
  const allPermissions: { id: string; resource: string; action: string }[] = [];
  for (const group of PERMISSION_MATRIX) {
    for (const action of group.actions) {
      const perm = await prisma.permission.upsert({
        where: { resource_action: { resource: group.resource, action } },
        create: {
          resource: group.resource,
          action,
          description: `${action} on ${group.resource}`,
        },
        update: {},
      });
      allPermissions.push(perm);
    }
  }
  console.log(`  ✓ ${allPermissions.length} permissions`);

  // 2. Create system roles and assign permissions
  for (const roleData of SYSTEM_ROLES) {
    const role = await prisma.role.upsert({
      where: { name: roleData.name },
      create: {
        name: roleData.name,
        description: roleData.description,
        isSystem: roleData.isSystem,
      },
      update: { description: roleData.description },
    });
    const targetPermissions = roleData.grantAll
      ? allPermissions
      : allPermissions.filter((p) =>
          roleData.permissions?.includes(`${p.resource}:${p.action}`),
        );
    for (const perm of targetPermissions) {
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: role.id, permissionId: perm.id },
        },
        create: { roleId: role.id, permissionId: perm.id },
        update: {},
      });
    }
    console.log(
      `  ✓ Role "${roleData.name}" (${targetPermissions.length} permissions)`,
    );
  }

  // 3. Create/update the admin user with Superadmin + Admin roles
  const superadminRole = await prisma.role.findUnique({
    where: { name: 'Superadmin' },
  });
  const adminRole = await prisma.role.findUnique({ where: { name: 'Admin' } });

  let adminUser = await prisma.user.findUnique({
    where: { username: 'admin' },
  });
  if (!adminUser) {
    adminUser = await prisma.user.create({
      data: {
        name: 'System Administrator',
        username: 'admin',
        email: 'admin@lis.local',
        password: await bcrypt.hash('Admin@123', 10),
      },
    });
    console.log('  ✓ Admin user created');
  } else {
    console.log('  ✓ Admin user already exists');
  }

  for (const role of [superadminRole, adminRole]) {
    if (role) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: adminUser.id, roleId: role.id } },
        create: { userId: adminUser.id, roleId: role.id },
        update: {},
      });
    }
  }
  console.log(
    `  ✓ Superadmin + Admin roles assigned to "${adminUser.username}"`,
  );

  // 4. Seed master data
  console.log('\n━━━ Seeding Master Data ─────');

  // Upserts below match on BOTH unique fields (code + name). Prisma's
  // upsert() only matches one unique field, so a pre-existing row holding
  // the other unique value (e.g. same name, different code) would make
  // create() fail with P2002. Matching on either field keeps bootstrap
  // idempotent against legacy/edited rows (existing rows are canonicalized).
  for (const d of DEPARTMENTS) {
    const existing = await prisma.department.findFirst({
      where: { OR: [{ code: d.code }, { name: d.name }] },
    });
    if (existing) {
      await prisma.department.update({
        where: { id: existing.id },
        data: { code: d.code, name: d.name, sortOrder: d.sortOrder },
      });
    } else {
      await prisma.department.create({ data: d });
    }
  }
  console.log(`  ✓ ${DEPARTMENTS.length} departments`);

  for (const m of METHODS) {
    const existing = await prisma.testMethod.findFirst({
      where: { OR: [{ code: m.code }, { name: m.name }] },
    });
    if (existing) {
      await prisma.testMethod.update({
        where: { id: existing.id },
        data: { code: m.code, name: m.name },
      });
    } else {
      await prisma.testMethod.create({ data: m });
    }
  }
  console.log(`  ✓ ${METHODS.length} methods`);

  for (const s of SOURCES) {
    const existing = await prisma.testSource.findFirst({
      where: { OR: [{ code: s.code }, { name: s.name }] },
    });
    if (existing) {
      await prisma.testSource.update({
        where: { id: existing.id },
        data: { code: s.code, name: s.name },
      });
    } else {
      await prisma.testSource.create({ data: s });
    }
  }
  console.log(`  ✓ ${SOURCES.length} sources`);

  for (const u of UNITS) {
    const existing = await prisma.testUnit.findFirst({
      where: { OR: [{ code: u.code }, { name: u.name }] },
    });
    if (existing) {
      await prisma.testUnit.update({
        where: { id: existing.id },
        data: { code: u.code, name: u.name },
      });
    } else {
      await prisma.testUnit.create({ data: u });
    }
  }
  console.log(`  ✓ ${UNITS.length} units`);

  for (const o of ORGANISMS) {
    const existing = await prisma.testOrganism.findFirst({
      where: { OR: [{ code: o.prefix }, { name: o.name }] },
    });
    if (existing) {
      await prisma.testOrganism.update({
        where: { id: existing.id },
        data: { code: o.prefix, name: o.name, prefix: o.prefix },
      });
    } else {
      await prisma.testOrganism.create({
        data: { code: o.prefix, name: o.name, prefix: o.prefix },
      });
    }
  }
  console.log(`  ✓ ${ORGANISMS.length} organisms`);

  const usedCodes = new Set<string>();
  for (const a of ANTIBIOTICS) {
    const baseCode =
      a
        .replace(/[^A-Za-z]/g, '')
        .slice(0, 4)
        .toUpperCase() || a.slice(0, 4).toUpperCase();
    let code = baseCode;
    let suffix = 1;
    while (usedCodes.has(code)) {
      code = baseCode.slice(0, 3) + String(suffix);
      suffix++;
    }
    usedCodes.add(code);
    const existing = await prisma.testAntibiotic.findFirst({
      where: { OR: [{ name: a }, { code }] },
    });
    if (existing) {
      await prisma.testAntibiotic.update({
        where: { id: existing.id },
        data: { code, name: a },
      });
    } else {
      await prisma.testAntibiotic.create({ data: { code, name: a } });
    }
  }
  console.log(`  ✓ ${ANTIBIOTICS.length} antibiotics`);

  // 5. Seed counters
  await prisma.counter.upsert({
    where: { id: 'lab_no' },
    create: { id: 'lab_no', value: 100000 },
    update: {},
  });
  await prisma.counter.upsert({
    where: { id: 'bill_no' },
    create: { id: 'bill_no', value: 100000 },
    update: {},
  });
  console.log('  ✓ lab_no, bill_no counters initialized');

  // 6. Seed workflow stage permissions
  const labTechRole = await prisma.role.findUnique({
    where: { name: 'Lab Technician' },
  });
  const doctorRole = await prisma.role.findUnique({
    where: { name: 'Doctor' },
  });
  const receptionistRole = await prisma.role.findUnique({
    where: { name: 'Receptionist' },
  });

  const workflowStages = [
    { stage: 'entry', roleId: labTechRole!.id, isRequired: true, sortOrder: 1 },
    {
      stage: 'verification',
      roleId: labTechRole!.id,
      isRequired: true,
      sortOrder: 2,
    },
    {
      stage: 'authorization',
      roleId: doctorRole!.id,
      isRequired: true,
      sortOrder: 3,
    },
    {
      stage: 'dispatch',
      roleId: receptionistRole!.id,
      isRequired: true,
      sortOrder: 4,
    },
  ];

  for (const ws of workflowStages) {
    await prisma.workflowStagePermission.upsert({
      where: { stage_roleId: { stage: ws.stage, roleId: ws.roleId } },
      create: ws,
      update: { isRequired: ws.isRequired },
    });
  }
  console.log(
    '  ✓ 4 workflow stages configured: Entry → Verification → Authorization → Dispatch',
  );

  console.log('\n✅ Bootstrap complete!');
  console.log('   ─────────────────────────────────────────────');
  console.log('   Admin login: admin / Admin@123');
  console.log('   Role: Superadmin (ALL permissions)');
  console.log('   ─────────────────────────────────────────────');
}

/* ─── Connection diagnostics ─────────────────────────────────── */

/**
 * True when the failure means "the PostgreSQL server could not be reached"
 * (Prisma error code P1001) rather than a schema, credential or data problem.
 * Prisma wraps the driver error, so the message text is checked as well.
 */
function isDatabaseUnreachable(error: unknown): boolean {
  if (error && typeof error === 'object') {
    const code = (error as { errorCode?: unknown }).errorCode;
    if (code === 'P1001') return true;
  }
  const message = error instanceof Error ? error.message : String(error);
  return /can't reach database server|P1001|ECONNREFUSED|ETIMEDOUT/i.test(
    message,
  );
}

/** Recovery instructions printed when PostgreSQL itself is down. */
function printDatabaseUnreachableHelp(): void {
  console.error(
    '\n  The PostgreSQL server is not accepting connections, so seeding could',
  );
  console.error('  not run. The backend needs the database to start.\n');
  console.error(
    '  The "LIMS - PostgreSQL Watchdog" scheduled task normally restarts the',
  );
  console.error(
    '  service automatically within a minute. If it is still down, recover',
  );
  console.error('  manually (Administrator PowerShell):\n');
  console.error('      1. Start the service now:');
  console.error('           Start-Service postgresql-x64-17\n');
  console.error(
    '      2. Re-run the one-time hardening (cleans stale lock files, sets',
  );
  console.error('         crash recovery, registers the watchdog):');
  const fixScript = findRepoScript('Fix-PostgresService.ps1');
  const fixCmd = fixScript
    ? path.relative(process.cwd(), fixScript)
    : path.join('scripts', 'Fix-PostgresService.ps1');
  console.error(
    `           powershell -ExecutionPolicy Bypass -File "${fixCmd}"\n`,
  );
  console.error('      3. Verify connectivity:');
  console.error('           npm run db:ping\n');
}

/* ─── Database readiness: wait + auto-heal ─────────────────────── */

/**
 * Thrown when the database still refuses connections after the startup wait
 * budget elapsed. The message is intentionally concise - `main.ts` prints it
 * without a stack trace, right after the recovery help above.
 */
export class DatabaseUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseUnavailableError';
  }
}

/** Sleep helper used between connection retries. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * How long (ms) to keep retrying an unreachable database at startup.
 * Override with DB_STARTUP_WAIT_MS (0 = fail on the first attempt).
 * Default: 60s - covers a cold PostgreSQL start plus the one-minute tick of
 * the "LIMS - PostgreSQL Watchdog" scheduled task.
 */
function dbStartupWaitBudgetMs(): number {
  const raw = process.env.DB_STARTUP_WAIT_MS;
  if (raw === undefined || raw.trim() === '') return 60_000;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 60_000;
}

/** Host:port of the database for friendly messages (best effort). */
function databaseAddress(): string {
  const match = (process.env.DATABASE_URL ?? '').match(/@([^:/?]+):(\d+)/);
  return match ? `${match[1]}:${match[2]}` : 'localhost:5432';
}

/**
 * Find a file in the `scripts/` folder of this directory or one of its
 * ancestors. Works from `src/` (ts-node) and from `dist/` (nest build).
 */
function findRepoScript(name: string): string | undefined {
  let dir = __dirname;
  for (let i = 0; i < 6; i++) {
    const candidate = path.join(dir, 'scripts', name);
    if (fs.existsSync(candidate)) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return undefined;
}

/**
 * Best effort: run the machine-level watchdog that removes a stale
 * postmaster.pid and (re)starts the local PostgreSQL Windows service.
 * Silently skipped when not on Windows, when the script is missing, or when
 * this process lacks the rights to start a service - the scheduled SYSTEM
 * task then does the same job within a minute.
 */
function tryRunWatchdog(): void {
  if (process.platform !== 'win32') return;
  const script = findRepoScript('Ensure-PostgresRunning.ps1');
  if (!script) return;
  try {
    execFileSync(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script],
      { stdio: 'ignore', timeout: 90_000 },
    );
  } catch {
    /* best effort - the scheduled watchdog task is the safety net */
  }
}

/**
 * Waits until the database accepts connections before seeding.
 *
 * PostgreSQL sometimes comes back a few seconds late (service restart, crash
 * recovery, watchdog tick), and a single failed attempt used to kill the
 * whole backend boot. Retries within a bounded budget; the first failure
 * kicks the watchdog script once. Only connectivity problems are retried -
 * schema, credential or data errors are rethrown immediately.
 */
async function ensureDatabaseReady(): Promise<void> {
  const budgetMs = dbStartupWaitBudgetMs();
  const deadline = Date.now() + budgetMs;
  const address = databaseAddress();
  let watchdogKicked = false;
  let waitingLogged = false;

  for (;;) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      if (waitingLogged) {
        process.stdout.write('\n');
        console.log(`  ✓ Database reachable at ${address}`);
      }
      return;
    } catch (error: unknown) {
      if (!isDatabaseUnreachable(error)) throw error;

      if (!waitingLogged) {
        waitingLogged = true;
        console.log(
          `  ⏳ Database at ${address} is unreachable - waiting up to ` +
            `${Math.round(budgetMs / 1000)}s for it to come back...`,
        );
        process.stdout.write('    ');
      }
      if (!watchdogKicked) {
        watchdogKicked = true;
        tryRunWatchdog();
      }

      if (Date.now() >= deadline) {
        process.stdout.write('\n');
        throw new DatabaseUnavailableError(
          `PostgreSQL at ${address} is not accepting connections ` +
            `(waited ${Math.round(budgetMs / 1000)}s).`,
        );
      }
      process.stdout.write('.');
      await sleep(1_500);
    }
  }
}

/* ─── Exported bootstrap entry ───────────────────────────────── */

/** Whether migrations should be applied during app startup (default: no). */
function runMigrationsOnStartup(): boolean {
  const flag = (process.env.RUN_MIGRATIONS_ON_STARTUP ?? '')
    .trim()
    .toLowerCase();
  return flag === '1' || flag === 'true' || flag === 'yes' || flag === 'on';
}

/**
 * App-startup bootstrap — SEEDING ONLY.
 *
 * Migrations are deliberately NOT applied here. Running `prisma migrate
 * deploy` on every `npm run start`/`start:dev` is slow, and it also makes the
 * whole app fail to boot whenever the database is briefly unreachable.
 * Schema changes are applied explicitly instead:
 *
 *     npm run db:migrate
 *
 * Opt back in to migrate-on-startup with RUN_MIGRATIONS_ON_STARTUP=true.
 *
 * Seeding uses idempotent upserts, so it is safe to call on every startup.
 */
export async function ensureBootstrap(): Promise<void> {
  console.log('🚀 LIMS Bootstrap starting...\n');
  if (runMigrationsOnStartup()) {
    applyMigrations();
  } else {
    console.log(
      '  ⓘ Skipping migrations — run "npm run db:migrate" after schema changes',
    );
    console.log('    (or set RUN_MIGRATIONS_ON_STARTUP=true).\n');
  }
  try {
    await ensureDatabaseReady();
    await seedRbacAndSuperAdmin();
  } catch (error: unknown) {
    if (
      error instanceof DatabaseUnavailableError ||
      isDatabaseUnreachable(error)
    ) {
      printDatabaseUnreachableHelp();
    }
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

/**
 * Full database setup: apply pending Prisma migrations FIRST, then seed RBAC
 * permissions, system roles, the super admin user, and master data.
 * Used by `npm run bootstrap` for first-time setup, or after pulling a branch
 * that contains new migrations.
 */
export async function setupDatabase(): Promise<void> {
  console.log('🚀 LIMS Bootstrap starting...\n');
  try {
    await ensureDatabaseReady();
    applyMigrations();
    await seedRbacAndSuperAdmin();
  } catch (error: unknown) {
    if (
      error instanceof DatabaseUnavailableError ||
      isDatabaseUnreachable(error)
    ) {
      printDatabaseUnreachableHelp();
    }
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

/* ─── CLI entrypoint ───────────────────────────────────────────
   Allows running directly: `ts-node src/bootstrap.ts` */
if (require.main === module) {
  setupDatabase().catch((e: unknown) => {
    console.error(
      '\n❌ Bootstrap failed:',
      e instanceof Error ? e.message : String(e),
    );
    process.exit(1);
  });
}
