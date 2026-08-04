/**
 * Cleanup Script: Remove all patient-related dummy/test data.
 *
 * Deletes in safe order (child → parent) to avoid FK violations.
 * Preserves: users, roles, permissions, departments, tests, parameters,
 * methods, sources, units, organisms, antibiotics, packages, counters.
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🧹 Cleaning up patient-related dummy data...\n');

  // Order matters — delete children first

  // 1. AST Results (deepest child)
  const astDeleted = await prisma.astResult.deleteMany({});
  console.log(`  ✓ ${astDeleted.count} AST results deleted`);

  // 2. Culture Findings
  const cultureDeleted = await prisma.cultureFinding.deleteMany({});
  console.log(`  ✓ ${cultureDeleted.count} culture findings deleted`);

  // 3. Test Parameter Results
  const paramResultDeleted = await prisma.testParameterResult.deleteMany({});
  console.log(`  ✓ ${paramResultDeleted.count} parameter results deleted`);

  // 4. Result Status History
  const histDeleted = await prisma.resultStatusHistory.deleteMany({});
  console.log(`  ✓ ${histDeleted.count} status history entries deleted`);

  // 5. Test Results
  const resultDeleted = await prisma.testResult.deleteMany({});
  console.log(`  ✓ ${resultDeleted.count} test results deleted`);

  // 6. Outsource Samples
  const outsourceDeleted = await prisma.outsourceSample.deleteMany({});
  console.log(`  ✓ ${outsourceDeleted.count} outsource samples deleted`);

  // 7. Specimens
  const specDeleted = await prisma.specimen.deleteMany({});
  console.log(`  ✓ ${specDeleted.count} specimens deleted`);

  // 8. Payments
  const payDeleted = await prisma.payment.deleteMany({});
  console.log(`  ✓ ${payDeleted.count} payments deleted`);

  // 9. Bill Workflow History
  const wfHistDeleted = await prisma.billWorkflowHistory.deleteMany({});
  console.log(`  ✓ ${wfHistDeleted.count} workflow history entries deleted`);

  // 10. Bill Workflow
  const wfDeleted = await prisma.billWorkflow.deleteMany({});
  console.log(`  ✓ ${wfDeleted.count} workflows deleted`);

  // 11. Bill Items
  const itemDeleted = await prisma.billItem.deleteMany({});
  console.log(`  ✓ ${itemDeleted.count} bill items deleted`);

  // 12. Bills
  const billDeleted = await prisma.bill.deleteMany({});
  console.log(`  ✓ ${billDeleted.count} bills deleted`);

  // 13. Patients
  const patientDeleted = await prisma.patient.deleteMany({});
  console.log(`  ✓ ${patientDeleted.count} patients deleted`);

  // 14. API Integration Logs (if any test records exist)
  const apiLogDeleted = await prisma.apiIntegrationLog.deleteMany({});
  console.log(`  ✓ ${apiLogDeleted.count} API integration logs deleted`);

  console.log('\n✅ Cleanup complete!');
  console.log('   Master data (tests, departments, users, roles) preserved.');
}

main()
  .catch((e) => {
    console.error('❌ Cleanup failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
