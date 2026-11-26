/* ─────────────────────────────────────────────────────────────────
   One-time migration: split seeded demographic reference ranges.

   Seeded parameters carry sex/age-specific ranges as combined text in
   a single row tagged gender='Both':
       Hemoglobin   "M 13-17,F 12-15"
       HCT(PCV)     "M-40-54 F-35-45"
       Creatinine   "M: 0.6 - 1.3,F: 0.6 - 1.0"
       TSH          "1 - 23 Months  (0.87 - 6.15)"

   This script rewrites each such row into clean demographic rows using
   the shared splitter: the original row becomes the first variant and
   sibling rows are inserted after it; sortOrder is resequenced per test.

   DRY RUN by default:  node scripts/split-seeded-ranges.mjs
   Apply for real:      node scripts/split-seeded-ranges.mjs --apply
   ───────────────────────────────────────────────────────────────── */
import { PrismaClient } from '@prisma/client';
import { splitRange } from './range-splitter.mjs';

const APPLY = process.argv.includes('--apply');
const prisma = new PrismaClient();

/** Normalise dashes so the flag parser can read ranges: en/em dash → hyphen. */
const norm = (s) => (s ? s.replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim() : s);

let splitCount = 0, touchedTests = new Set();

const params = await prisma.testParameter.findMany({
  where: { gender: 'Both', referenceRange: { not: null } },
  orderBy: [{ testId: 'asc' }, { sortOrder: 'asc' }],
  include: { test: { select: { name: true } } },
});

for (const p of params) {
  const variants = splitRange(p.referenceRange)
    .map(v => ({ ...v, refRange: norm(v.refRange) }))
    .filter(v => v.gender !== 'General'); // no-op split (plain range) → nothing demographic to do
  if (!variants.length) continue;

  // Safety: a parameter must always have a row for every patient. If the split
  // doesn't cover both sexes (Male+Female) and has no General row, keep the
  // original text as a General fallback so e.g. adults still get a TSH row
  // when only a "1 - 23 Months (…)" band is documented.
  const coversBothSexes = variants.some(v => v.gender === 'Male') && variants.some(v => v.gender === 'Female');
  const needsFallback = !coversBothSexes;
  if (needsFallback) variants.unshift({ gender: 'General', refRange: norm(p.referenceRange), ageMinMonths: null, ageMaxMonths: null });

  splitCount++;
  touchedTests.add(p.testId);
  console.log(`${p.test.name} › ${p.name}: "${p.referenceRange}"`);
  for (const v of variants) {
    const tag = v.gender === 'Children' && v.ageMinMonths != null
      ? `${v.gender} ${v.ageMinMonths}-${v.ageMaxMonths ?? '∞'}mo`
      : v.gender;
    console.log(`   → [${tag}] ${v.refRange}`);
  }

  if (!APPLY) continue;
  // First variant replaces the original row's demographics; the rest are siblings.
  await prisma.testParameter.update({
    where: { id: p.id },
    data: {
      gender: variants[0].gender,
      referenceRange: variants[0].refRange,
      ageMinMonths: variants[0].ageMinMonths,
      ageMaxMonths: variants[0].ageMaxMonths,
    },
  });
  let order = p.sortOrder;
  for (const v of variants.slice(1)) {
    await prisma.testParameter.create({
      data: {
        testId: p.testId,
        name: p.name,
        inputType: p.inputType,
        unitId: p.unitId,
        defaultValue: p.defaultValue,
        options: p.options,
        gender: v.gender,
        referenceRange: v.refRange,
        ageMinMonths: v.ageMinMonths,
        ageMaxMonths: v.ageMaxMonths,
        sortOrder: ++order,
        isHeading: p.isHeading,
        decimalPlaces: p.decimalPlaces,
      },
    });
  }
}

if (APPLY && touchedTests.size) {
  // Resequence sortOrder per touched test so siblings sit in stable order.
  for (const testId of touchedTests) {
    const rows = await prisma.testParameter.findMany({
      where: { testId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    let i = 0;
    for (const r of rows) {
      if (r.sortOrder !== i) {
        await prisma.testParameter.update({ where: { id: r.id }, data: { sortOrder: i } });
      }
      i++;
    }
  }
}

console.log(`\n${APPLY ? 'APPLIED' : 'DRY RUN'} — split ${splitCount} parameter(s) across ${touchedTests.size} test(s)`);
if (!APPLY) console.log('re-run with --apply to split the rows');
await prisma.$disconnect();
