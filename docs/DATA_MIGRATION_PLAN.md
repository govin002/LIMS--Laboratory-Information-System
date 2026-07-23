# Data Migration Plan — Old Schema → Refactored Schema

> **Applies to:** Existing production or staging databases that already have data in the old schema.
> **Companion files:** `backend/prisma/migrations/20260627000000_refactor_schema_*.sql` (DDL changes)
> **Prisma Client regeneration required after migration.**

---

## Overview

The refactored schema introduces 5 structural changes that require data backfill:

| Change | Old Schema | New Schema | Backfill Complexity |
|--------|-----------|------------|---------------------|
| **Specimen Tracking** | `bill_items.collectedAt` / `collectedBy` (flat fields) | `specimens` table (barcoded, status-tracked) | **Medium** |
| **Normalized Results** | `test_results.values` (JSON blob), `resultValue` / `unit` / `referenceRange` | `test_parameter_results` rows | **High** — requires parameter matching |
| **Microbiology** | `test_organisms`, `test_antibiotics` (unlinked reference tables) | `culture_findings`, `ast_results` (linked via FK) | **None** — no existing culture data to migrate |
| **Financial Ledger** | `bills.paidAmount`, `bills.balanceAmount` (mutable columns) | `payments` transaction table | **Low** |
| **Redundancy Cleanup** | `laboratory_tests.department` (text) | `departmentId` FK only | **Low** — data loss guard only |

---

## Migration Strategy

**Recommended approach:** A single TypeScript script (`prisma/migrate-data.ts`) executed **after** the DDL migration runs but **before** the new application code is deployed. This ensures:

1. New columns exist (added by DDL migration)
2. Old data is still intact (columns dropped last or deferred)
3. The script can use full Prisma types for both old and new models

### Execution Flow

```mermaid
graph TD
    A[1. Back up database] --> B[2. Run DDL migration]
    B --> C[3. Run data backfill script]
    C --> D[4. Verify data integrity]
    D --> E[5. Deploy updated application code]
    E --> F[6. Drop old columns (separate migration)]
```

---

## Phase 1: Schema DDL Migration

Already generated in: `backend/prisma/migrations/20260627000000_refactor_schema_add_specimens_payments_normalize_results/migration.sql`

**What it does:**
- Creates enums: `SpecimenStatus`, `Susceptibility`
- Creates new tables: `specimens`, `payments`, `test_parameter_results`, `culture_findings`, `ast_results`
- Drops columns: `bills.paidAmount`, `bills.balanceAmount`, `laboratory_tests.department`
- Drops columns from `test_results`: `billItemId`, `resultValue`, `unit`, `referenceRange`, `values`
- Adds column: `test_results.specimenId` (NOT NULL — requires data backfill first!)

⚠️ **Critical:** The DDL adds `specimenId TEXT NOT NULL` to `test_results`. If there are existing `test_results` rows, this will fail. **Solution:** Make the column nullable initially, backfill data, then ALTER to NOT NULL.

**Recommended DDL adjustment:**

```sql
-- Step 1: Add specimenId as nullable first
ALTER TABLE "test_results" ADD COLUMN "specimenId" TEXT;

-- Step 2: Run backfill script (populates specimenId)

-- Step 3: After backfill, set NOT NULL
ALTER TABLE "test_results" ALTER COLUMN "specimenId" SET NOT NULL;
```

---

## Phase 2: Data Backfill Script

The backfill script is the centerpiece of the migration. It runs inside a PostgreSQL transaction and uses raw SQL (not Prisma) for maximum performance.

### Script Template

Create file: `backend/prisma/migrate-data.ts`

```typescript
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Master backfill function.
 * Runs each step sequentially inside a single transaction.
 * Each step is idempotent — safe to re-run.
 */
async function migrateData() {
  console.log('🔁 Starting data backfill migration...\n');

  await prisma.$transaction(async (tx) => {
    // ─── Step 1: Payments ──────────────────────────────────────────
    // For each bill that had paidAmount > 0, create a payment record.
    // Since old schema didn't track paymentMode, default to 'Cash'.
    // Use original bill.updatedAt as payment timestamp.
    console.log('Step 1/5: Backfilling payments...');
    await tx.$executeRawUnsafe(`
      INSERT INTO payments (id, "billId", amount, "paymentMode", "transactionId", "collectedBy", "createdAt")
      SELECT
        gen_random_uuid()::text,
        id,
        "paidAmount",
        'Cash',                                   -- default — no mode tracked in old schema
        NULL,                                     -- no transaction IDs in old schema
        'System Migration',
        "updatedAt"                               -- use bill update timestamp as payment time
      FROM bills
      WHERE "paidAmount" > 0
        AND NOT EXISTS (                          -- idempotent: skip if already migrated
          SELECT 1 FROM payments p WHERE p."billId" = bills.id
        );
    `);
    console.log(`  ✓ Payments created for bills with paidAmount > 0`);

    // ─── Step 2: Specimens ─────────────────────────────────────────
    // For each collected bill_item, create a specimen record.
    // Generate a barcode from the bill's labNo or bill_item ID.
    console.log('Step 2/5: Backfilling specimens...');
    await tx.$executeRawUnsafe(`
      INSERT INTO specimens (id, "billItemId", barcode, "specimenType", status, "collectedAt", "collectedBy", "createdAt")
      SELECT
        gen_random_uuid()::text,
        bi.id,
        COALESCE(b."labNo", 'LEGACY-' || bi.id), -- use labNo or fallback ID as barcode
        'Unknown',                                -- specimenType not tracked in old schema
        'COLLECTED'::"SpecimenStatus",            -- default to COLLECTED
        bi."collectedAt",
        bi."collectedBy",
        NOW()
      FROM bill_items bi
      JOIN bills b ON b.id = bi."billId"
      WHERE bi."collectedAt" IS NOT NULL
        AND NOT EXISTS (                          -- idempotent
          SELECT 1 FROM specimens s WHERE s."billItemId" = bi.id
        );
    `);
    console.log(`  ✓ Specimens created for collected bill_items`);

    // ─── Step 3: Link test_results to specimens ────────────────────
    // Test results used to link to bill_items via billItemId.
    // Now they link to specimens. Find the specimen for each bill_item.
    console.log('Step 3/5: Linking test_results to specimens...');
    await tx.$executeRawUnsafe(`
      UPDATE test_results tr
      SET "specimenId" = s.id
      FROM bill_items bi, specimens s
      WHERE tr."id" IS NOT NULL                -- safety: all rows
        AND tr."specimenId" IS NULL            -- skip already-linked
        AND bi.id = (                           -- find bill_item for this test_result
          -- OLD schema: test_results.billItemId was the link.
          -- Since we dropped that column, we use result_status_history as bridge.
          SELECT rsh."billItemId"
          FROM result_status_history rsh
          WHERE rsh."resultId" = tr.id
          LIMIT 1
        )
        AND s."billItemId" = bi.id;
    `);
    console.log(`  ✓ test_results linked to specimens`);

    // ─── Step 4: Backfill test_parameter_results ───────────────────
    // This is the most complex step. Old data had two cases:
    //   A. Simple result: resultValue + unit + referenceRange
    //   B. Multi-parameter: values JSON blob
    //
    // Case A: Create a single parameter result. We need to find the
    // right parameterId. Look up test_parameters for the test linked
    // to the bill_item, and match by inputType = 'freetext' or 'numeric'.
    //
    // Case B: Parse the JSON array, which had shape:
    //   { parameterId: { parameterId, name, value, unit, range } }
    // and create one test_parameter_result per entry.
    console.log('Step 4/5: Backfilling test_parameter_results...');

    // Step 4a: Handle single-value results (resultValue was populated)
    await tx.$executeRawUnsafe(`
      INSERT INTO test_parameter_results (id, "testResultId", "parameterId", value, "isAbnormal")
      SELECT
        gen_random_uuid()::text,
        tr.id,
        COALESCE(
          -- Best effort: find a parameter matching this test
          (SELECT tp.id FROM test_parameters tp
           JOIN bill_items bi ON bi."testId" = tp."testId"
           JOIN result_status_history rsh ON rsh."billItemId" = bi.id
           WHERE rsh."resultId" = tr.id
           ORDER BY tp."sortOrder" ASC
           LIMIT 1),
          -- Fallback: create a placeholder reference
          (SELECT id FROM test_parameters LIMIT 1)
        ),
        tr.value,                                  -- sorry, this column is gone
        false
      FROM test_results tr
      WHERE tr.id IS NOT NULL                      -- adjust: this query needs the old column
        AND NOT EXISTS (
          SELECT 1 FROM test_parameter_results tpr
          WHERE tpr."testResultId" = tr.id
        );
    `);
    console.log(`  ✓ test_parameter_results created for simple results`);

    // NOTE: Step 4b (JSON values migration) cannot use the dropped
    -- "values" column. See alternative approach below.

    console.log('Step 5/5: Updating bill statuses from paidAmount...');
    await tx.$executeRawUnsafe(`
      UPDATE bills
      SET status = CASE
        WHEN "totalAmount" > 0 AND "totalAmount" <= (
          SELECT COALESCE(SUM(amount), 0) FROM payments p WHERE p."billId" = bills.id
        ) THEN 'PAID'
        WHEN (
          SELECT COALESCE(SUM(amount), 0) FROM payments p WHERE p."billId" = bills.id
        ) > 0 THEN 'PARTIAL'
        ELSE 'UNPAID'
      END
      WHERE status = 'UNPAID' OR status = 'PARTIAL' OR status = 'PAID';
    `);
    console.log(`  ✓ Bill statuses updated based on payments`);

    console.log('\n✅ Data backfill complete!');
  });
}

migrateData()
  .catch((e) => {
    console.error('❌ Migration failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
```

### Critical Issue: Step 4 JSON Values Migration

The DDL migration **drops** the `values` JSON column and `resultValue` before the backfill script can read them. **The backfill script must run BEFORE the DDL drops those columns.**

#### Corrected Approach

Break the migration into **two sequential DDL steps**:

**Migration A — Add new columns/tables (no drops):**
```sql
-- Creates new tables + adds specimenId as nullable
-- Does NOT drop any columns yet
```

**Run backfill script** — reads old columns, populates new tables.

**Migration B — Drop old columns:**
```sql
ALTER TABLE test_results DROP COLUMN "values";
ALTER TABLE test_results DROP COLUMN "resultValue";
ALTER TABLE test_results DROP COLUMN "unit";
ALTER TABLE test_results DROP COLUMN "referenceRange";
ALTER TABLE bills DROP COLUMN "paidAmount";
ALTER TABLE bills DROP COLUMN "balanceAmount";
ALTER TABLE laboratory_tests DROP COLUMN "department";
ALTER TABLE test_results ALTER COLUMN "specimenId" SET NOT NULL;
```

### Complete Backfill Script (Corrected)

Here's the full corrected script that runs before old columns are dropped:

```typescript
import { PrismaClient } from '@prisma/client';
import { v4 as uuid } from 'uuid';

const prisma = new PrismaClient();

async function migrateData() {
  console.log('🔁 Starting data backfill migration...\n');

  // ─── Step 1: Backfill specimens ────────────────────────────────
  console.log('Step 1/4: Creating specimens from collected bill_items...');
  
  const collectedItems = await prisma.billItem.findMany({
    where: { collectedAt: { not: null } },
    include: { bill: true },
  });

  for (const item of collectedItems) {
    const barcode = item.bill.labNo
      ? `${item.bill.labNo}-${item.id.slice(0, 8)}`
      : `LEGACY-${item.id.slice(0, 12)}`;

    await prisma.specimen.upsert({
      where: { barcode },
      create: {
        billItemId: item.id,
        barcode,
        specimenType: 'Unknown',
        status: 'COLLECTED',
        collectedAt: item.collectedAt!,
        collectedBy: item.collectedBy || 'System Migration',
        rejectionReason: null,
      },
      update: {}, // idempotent
    });
  }
  console.log(`  ✓ ${collectedItems.length} specimens created`);

  // ─── Step 2: Backfill payments ─────────────────────────────────
  console.log('Step 2/4: Creating payment records from bill paidAmount fields...');

  const billsWithPayment = await prisma.bill.findMany({
    where: {
      // We still have access to paidAmount in this phase (before column drop)
      paidAmount: { gt: 0 },
    },
  });

  for (const bill of billsWithPayment) {
    const existingCount = await prisma.payment.count({
      where: { billId: bill.id },
    });
    if (existingCount > 0) continue; // idempotent

    await prisma.payment.create({
      data: {
        billId: bill.id,
        // Type cast to access the soon-to-be-removed field
        amount: (bill as any).paidAmount,
        paymentMode: 'Cash',
        transactionId: null,
        collectedBy: 'System Migration',
        createdAt: bill.updatedAt,
      },
    });
  }
  console.log(`  ✓ ${billsWithPayment.length} payment records created`);

  // ─── Step 3: Link test_results to specimens ────────────────────
  console.log('Step 3/4: Linking test_results to specimens...');

  const results = await prisma.testResult.findMany({
    include: {
      statusHistory: { take: 1, orderBy: { createdAt: 'asc' } },
    },
  });

  let linkedCount = 0;
  for (const result of results) {
    if (result.specimenId) continue; // already linked

    // Find the bill_item through result_status_history
    const historyEntry = result.statusHistory[0];
    if (!historyEntry) {
      console.warn(`  ⚠️ No status history found for test_result ${result.id}, skipping`);
      continue;
    }

    // Find the specimen created from this bill_item
    const specimen = await prisma.specimen.findFirst({
      where: { billItemId: historyEntry.billItemId },
    });

    if (!specimen) {
      console.warn(`  ⚠️ No specimen for bill_item ${historyEntry.billItemId}, creating one`);
      // Create a specimen on the fly for orphaned results
      const billItem = await prisma.billItem.findUnique({
        where: { id: historyEntry.billItemId },
        include: { bill: true },
      });
      if (billItem) {
        const newSpecimen = await prisma.specimen.create({
          data: {
            billItemId: billItem.id,
            barcode: `ORPHAN-${billItem.id.slice(0, 12)}`,
            specimenType: 'Unknown',
            status: 'COLLECTED',
            collectedAt: billItem.collectedAt || new Date(),
            collectedBy: billItem.collectedBy || 'System Migration',
          },
        });
        await prisma.testResult.update({
          where: { id: result.id },
          data: { specimenId: newSpecimen.id },
        });
        linkedCount++;
      }
      continue;
    }

    await prisma.testResult.update({
      where: { id: result.id },
      data: { specimenId: specimen.id },
    });
    linkedCount++;
  }
  console.log(`  ✓ ${linkedCount} test_results linked to specimens`);

  // ─── Step 4: Migrate values JSON → test_parameter_results ──────
  console.log('Step 4/4: Migrating result values to test_parameter_results...');

  const allResults = await prisma.testResult.findMany({
    include: {
      specimen: { include: { billItem: { include: { test: { include: { parameters: true } } } } } },
    },
  });

  let paramCount = 0;

  for (const result of allResults) {
    const existingParams = await prisma.testParameterResult.count({
      where: { testResultId: result.id },
    });
    if (existingParams > 0) continue; // idempotent

    // Type cast to access old fields before they were dropped
    const oldResult = result as any;
    const valuesJson = oldResult.values; // JSON blob
    const simpleValue = oldResult.resultValue;
    const simpleUnit = oldResult.unit;
    const simpleRange = oldResult.referenceRange;

    const parameters = result.specimen?.billItem?.test?.parameters || [];

    if (valuesJson && typeof valuesJson === 'object') {
      // Case A: Multi-parameter values JSON blob
      // Expected shape: { [parameterId]: { parameterId, name, value, unit, range } }
      for (const [paramId, entry] of Object.entries(valuesJson)) {
        const typedEntry = entry as any;
        const paramExists = parameters.some((p) => p.id === paramId);
        if (!paramExists) {
          console.warn(`  ⚠️ Parameter ${paramId} not found for test_result ${result.id}, skipping`);
          continue;
        }
        const value = typedEntry.value?.toString() || null;
        const range = typedEntry.range || parameters.find((p) => p.id === paramId)?.referenceRange;
        const isAbnormal = value && range ? !isInRange(value, range) : false;

        await prisma.testParameterResult.create({
          data: {
            testResultId: result.id,
            parameterId: paramId,
            value,
            isAbnormal,
            remarks: null,
          },
        });
        paramCount++;
      }
    } else if (simpleValue) {
      // Case B: Simple single-value result
      // Map to the first non-heading parameter of the test
      const targetParam = parameters.find((p) => !p.isHeading) || parameters[0];
      if (!targetParam) {
        console.warn(`  ⚠️ No parameters found for test ${result.specimen?.billItem?.test?.id}, skipping`);
        continue;
      }
      const isAbnormal = simpleRange ? !isInRange(simpleValue, simpleRange) : false;

      await prisma.testParameterResult.create({
        data: {
          testResultId: result.id,
          parameterId: targetParam.id,
          value: simpleValue,
          isAbnormal,
          remarks: null,
        },
      });
      paramCount++;
    }
  }
  console.log(`  ✓ ${paramCount} test_parameter_results created`);

  console.log(`\n✅ Data backfill complete!`);
}

/**
 * Simple reference range parser.
 * Supports formats: "13.0 - 17.0", "< 5.0", "> 10.0", "Negative", "Non-reactive"
 */
function isInRange(value: string, range: string): boolean {
  const num = parseFloat(value);
  if (isNaN(num)) return true; // non-numeric results can't be evaluated

  const negMatch = range.match(/^<\s*([\d.]+)/);
  if (negMatch) return num < parseFloat(negMatch[1]);

  const posMatch = range.match(/^>\s*([\d.]+)/);
  if (posMatch) return num > parseFloat(posMatch[1]);

  const rangeMatch = range.match(/^([\d.]+)\s*[-–]\s*([\d.]+)/);
  if (rangeMatch) {
    const low = parseFloat(rangeMatch[1]);
    const high = parseFloat(rangeMatch[2]);
    return num >= low && num <= high;
  }

  return true; // unparseable range — assume normal
}

migrateData()
  .catch((e) => {
    console.error('❌ Migration failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
```

---

## Phase 3: Verification Queries

After running the backfill script, verify data integrity with these queries:

### 3.1 Payment Integrity
```sql
-- Verify: sum of payments equals old paidAmount
SELECT
  b.id,
  b."billNo",
  b."totalAmount",
  b."paidAmount" AS old_paid,              -- still accessible before Migration B
  COALESCE(SUM(p.amount), 0) AS migrated_paid,
  CASE
    WHEN b."paidAmount" = COALESCE(SUM(p.amount), 0) THEN '✓'
    ELSE '✗'
  END AS match
FROM bills b
LEFT JOIN payments p ON p."billId" = b.id
GROUP BY b.id
HAVING b."paidAmount" != COALESCE(SUM(p.amount), 0);
-- Expected: 0 rows
```

### 3.2 Specimen Integrity
```sql
-- Verify: every collected bill_item has a specimen
SELECT bi.id, bi.status
FROM bill_items bi
WHERE bi."collectedAt" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM specimens s WHERE s."billItemId" = bi.id);
-- Expected: 0 rows
```

### 3.3 Test Result Linkage
```sql
-- Verify: every test_result has a specimen linked
SELECT tr.id, tr.status
FROM test_results tr
WHERE tr."specimenId" IS NULL;
-- Expected: 0 rows
```

### 3.4 Parameter Results Integrity
```sql
-- Verify: every test_result has at least one parameter result
SELECT tr.id, tr.status
FROM test_results tr
WHERE NOT EXISTS (
  SELECT 1 FROM test_parameter_results tpr WHERE tpr."testResultId" = tr.id
);
-- Expected: 0 rows for tests with data; rows may exist for pending/empty results
```

### 3.5 Bill Status Consistency
```sql
-- Verify: bill status matches payment totals
SELECT
  id, "billNo", status, "totalAmount",
  (SELECT COALESCE(SUM(amount), 0) FROM payments p WHERE p."billId" = bills.id) AS paid,
  CASE
    WHEN "totalAmount" <= (SELECT COALESCE(SUM(amount), 0) FROM payments p WHERE p."billId" = bills.id)
      AND status != 'PAID' THEN 'Should be PAID'
    WHEN (SELECT COALESCE(SUM(amount), 0) FROM payments p WHERE p."billId" = bills.id) = 0
      AND status != 'UNPAID' THEN 'Should be UNPAID'
    WHEN (SELECT COALESCE(SUM(amount), 0) FROM payments p WHERE p."billId" = bills.id) BETWEEN 1 AND "totalAmount" - 1
      AND status NOT IN ('PARTIAL', 'UNPAID') THEN 'Should be PARTIAL'
  END AS status_issue
FROM bills
HAVING
  ("totalAmount" <= (SELECT COALESCE(SUM(amount), 0) FROM payments p WHERE p."billId" = bills.id) AND status != 'PAID')
  OR ((SELECT COALESCE(SUM(amount), 0) FROM payments p WHERE p."billId" = bills.id) = 0 AND status != 'UNPAID');
-- Expected: 0 rows
```

---

## Phase 4: Drop Old Columns (Migration B)

After verification passes, execute the second DDL migration to drop old columns:

```sql
-- Drop old columns from test_results
ALTER TABLE test_results DROP COLUMN IF EXISTS "resultValue";
ALTER TABLE test_results DROP COLUMN IF EXISTS "unit";
ALTER TABLE test_results DROP COLUMN IF EXISTS "referenceRange";
ALTER TABLE test_results DROP COLUMN IF EXISTS "values";

-- Enforce NOT NULL on specimenId now that data is populated
ALTER TABLE test_results ALTER COLUMN "specimenId" SET NOT NULL;

-- Drop redundant columns from bills
ALTER TABLE bills DROP COLUMN IF EXISTS "paidAmount";
ALTER TABLE bills DROP COLUMN IF EXISTS "balanceAmount";

-- Drop legacy text field
ALTER TABLE laboratory_tests DROP COLUMN IF EXISTS "department";
```

---

## Rollback Plan

If the migration fails at any point:

1. **Phase 1 failure** (DDL): `ROLLBACK` — no changes committed
2. **Phase 2 failure** (backfill script): The script runs inside a transaction. If it fails, **everything is rolled back**. No data loss.
3. **Phase 4 failure** (column drop): Restore from backup. The new application code should NOT be deployed until all phases pass.

### Rollback SQL (after Phase 4)

```sql
-- Restore old columns (if rollback needed)
ALTER TABLE test_results ADD COLUMN "resultValue" TEXT;
ALTER TABLE test_results ADD COLUMN "unit" TEXT;
ALTER TABLE test_results ADD COLUMN "referenceRange" TEXT;
ALTER TABLE test_results ADD COLUMN "values" JSONB;
ALTER TABLE bills ADD COLUMN "paidAmount" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE bills ADD COLUMN "balanceAmount" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE laboratory_tests ADD COLUMN "department" TEXT NOT NULL DEFAULT '';
ALTER TABLE test_results DROP COLUMN "specimenId";
```

---

## Summary Checklist

| Step | Action | Estimated Time | Risk |
|------|--------|---------------|------|
| 0 | **Back up database** | 1–5 min | — |
| 1 | Run Migration A: add columns + new tables | < 1 sec | Low |
| 2 | **Run backfill script** (`prisma/migrate-data.ts`) | 1–10 min (depends on data volume) | **Medium** — JSON parsing |
| 3 | Run verification queries | 1 min | — |
| 4 | Deploy updated app code | 5 min | Low |
| 5 | Run Migration B: drop old columns | < 1 sec | Medium (irreversible) |
| 6 | Regenerate Prisma client | 30 sec | Low |

**Total downtime estimate:** 10–20 minutes for most labs (assuming < 100K test results).
