/* ─────────────────────────────────────────────────────────────────
   Purge E2E test data from the dev database.
   Targets ONLY records created by scripts/test-e2e-flow.mjs, identified
   by the marker address "E2E Test Street".
   - Bills are deleted first (all children cascade: items, specimens,
     test results, parameter results, payments, workflow + status
     history, outsource samples — see schema.prisma onDelete: Cascade).
   - Patients are deleted after.
   - Audit logs are kept (no FK; they are the historical trail).
   - Counters (lab_no / bill_no) are NOT reset — no collision risk.
   Usage:  node purge-e2e-data.mjs          (report + purge)
           node purge-e2e-data.mjs --dry    (report only)
   Run from the backend/ directory (resolves @prisma/client + .env).
   ───────────────────────────────────────────────────────────────── */
import { PrismaClient } from '@prisma/client';

const dry = process.argv.includes('--dry');
const MARKER = 'E2E Test Street';
const prisma = new PrismaClient();

try {
  const patients = await prisma.patient.findMany({
    where: { address: MARKER },
    select: { id: true, firstName: true, lastName: true, patientId: true },
  });
  const ids = patients.map(p => p.id);

  const billCount = ids.length
    ? await prisma.bill.count({ where: { patientId: { in: ids } } })
    : 0;

  console.log(`E2E patients found : ${patients.length}`);
  console.log(`E2E bills to delete: ${billCount}`);
  if (patients.length > 0) {
    console.log(`sample: ${patients.slice(0, 3).map(p => `${p.patientId} ${p.firstName} ${p.lastName}`).join(' | ')}`);
  }

  if (dry || ids.length === 0) {
    console.log(dry ? 'dry run — nothing deleted' : 'nothing to purge');
    process.exit(0);
  }

  const t0 = Date.now();
  const [billsDeleted, patientsDeleted] = await prisma.$transaction([
    prisma.bill.deleteMany({ where: { patientId: { in: ids } } }),
    prisma.patient.deleteMany({ where: { id: { in: ids } } }),
  ]);
  console.log(`deleted ${billsDeleted.count} bills + ${patientsDeleted.count} patients in ${Date.now() - t0}ms`);

  // Verify nothing remains
  const remaining = await prisma.patient.count({ where: { address: MARKER } });
  console.log(remaining === 0 ? '✓ purge verified — 0 E2E records remain' : `✗ ${remaining} E2E patients still remain!`);
  process.exit(remaining === 0 ? 0 : 1);
} finally {
  await prisma.$disconnect();
}
