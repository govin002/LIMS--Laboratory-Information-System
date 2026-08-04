const { PrismaClient } = require('.prisma/client');

async function main() {
  const prisma = new PrismaClient();
  
  // Check test_parameters columns
  const paramCols = await prisma.$queryRawUnsafe(
    "SELECT column_name FROM information_schema.columns WHERE table_name = 'test_parameters' ORDER BY ordinal_position"
  );
  console.log('=== test_parameters columns ===');
  console.log(paramCols.map(r => r.column_name).join(', '));
  
  // Check what columns Prisma expects
  const schemaFields = [
    'id', 'testId', 'name', 'code', 'unitId', 'defaultValue', 'inputType',
    'options', 'gender', 'referenceRange', 'sortOrder', 'isHeading',
    'decimalPlaces', 'growthOptions', 'antibioticIds', 'trackGrowth', 'organismIds',
    'createdAt', 'updatedAt'
  ];
  
  const dbCols = paramCols.map(r => r.column_name);
  const missing = schemaFields.filter(f => !dbCols.includes(f));
  const extra = dbCols.filter(f => !schemaFields.includes(f));
  
  console.log('\n=== Missing from DB (need to ADD) ===');
  console.log(missing.length ? missing.join(', ') : 'None');
  
  console.log('\n=== Extra in DB (not in schema) ===');
  console.log(extra.length ? extra.join(', ') : 'None');
  
  // Also check users table
  const userCols = await prisma.$queryRawUnsafe(
    "SELECT column_name FROM information_schema.columns WHERE table_name = 'users' ORDER BY ordinal_position"
  );
  console.log('\n=== users columns ===');
  console.log(userCols.map(r => r.column_name).join(', '));
  
  // Check patients table
  const patientCols = await prisma.$queryRawUnsafe(
    "SELECT column_name FROM information_schema.columns WHERE table_name = 'patients' ORDER BY ordinal_position"
  );
  console.log('\n=== patients columns ===');
  console.log(patientCols.map(r => r.column_name).join(', '));
  
  // Check department_signatories
  const sigCols = await prisma.$queryRawUnsafe(
    "SELECT column_name FROM information_schema.columns WHERE table_name = 'department_signatories' ORDER BY ordinal_position"
  );
  console.log('\n=== department_signatories columns ===');
  console.log(sigCols.map(r => r.column_name).join(', '));
  
  await prisma.$disconnect();
}

main().catch(e => { console.error(e); process.exit(1); });
