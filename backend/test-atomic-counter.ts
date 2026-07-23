import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // Ensure counter row exists  
  await prisma.counter.upsert({
    where: { id: 'test_atomic' },
    create: { id: 'test_atomic', value: 0 },
    update: {},
  });

  const CONCURRENCY = 50;
  console.log(`Firing ${CONCURRENCY} concurrent counter increments...`);

  // Fire all increments in parallel (simulating multi-computer scenario)
  const results = await Promise.all(
    Array.from({ length: CONCURRENCY }, () =>
      prisma.counter.update({
        where: { id: 'test_atomic' },
        data: { value: { increment: 1 } },
      })
    )
  );

  const values = results.map(r => r.value);
  const uniqueValues = new Set(values);
  const duplicates = values.length - uniqueValues.size;

  // Read final counter
  const finalCounter = await prisma.counter.findUnique({ where: { id: 'test_atomic' } });

  console.log('');
  console.log('=== RESULTS ===');
  console.log(`Requests fired:     ${CONCURRENCY}`);
  console.log(`Unique values:      ${uniqueValues.size}`);
  console.log(`Duplicates:         ${duplicates}`);
  console.log(`Expected max value: ${CONCURRENCY}`);
  console.log(`Actual final value: ${finalCounter?.value}`);
  console.log(`Min value:          ${Math.min(...values)}`);
  console.log(`Max value:          ${Math.max(...values)}`);
  console.log(`First 10 values:    ${values.slice(0, 10).join(', ')}`);
  console.log('');

  if (duplicates === 0 && uniqueValues.size === CONCURRENCY) {
    console.log('✅ PASS: Atomic counter is working correctly - no duplicates!');
  } else {
    console.log('❌ FAIL: Concurrency issue detected! Duplicates found.');
  }

  // Cleanup
  await prisma.counter.delete({ where: { id: 'test_atomic' } }).catch(() => {});
  await prisma.$disconnect();
}

main().catch(e => {
  console.error('Test failed:', e);
  process.exit(1);
});
