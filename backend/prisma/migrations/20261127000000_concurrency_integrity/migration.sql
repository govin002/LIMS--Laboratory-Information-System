-- Indexes and constraints that make concurrent requests safe (DB audit C3/H1/M4).
-- Every statement is idempotent so it can run on databases that drifted.

-- Bill: column that exists in the live DB but was missing from schema.prisma
ALTER TABLE "bills" ADD COLUMN IF NOT EXISTS "reportPrintCount" INTEGER NOT NULL DEFAULT 0;

-- FK indexes dropped by 20260913093222_init
CREATE INDEX IF NOT EXISTS "patients_clientId_idx" ON "patients"("clientId");
CREATE INDEX IF NOT EXISTS "patients_refDoctorId_idx" ON "patients"("refDoctorId");

-- Latest-result lookups: ORDER BY "createdAt" DESC LIMIT 1 per specimen
CREATE INDEX IF NOT EXISTS "test_results_specimenId_createdAt_idx" ON "test_results"("specimenId", "createdAt");
DROP INDEX IF EXISTS "test_results_specimenId_idx";

-- At most one original (non-retest) result per specimen. This closes the race
-- where two concurrent first saves each created a TestResult. If existing data
-- already violates it, skip with a NOTICE instead of failing the deploy;
-- clean the duplicates and re-create the index by hand.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "test_results" WHERE "isRetest" = false
    GROUP BY "specimenId" HAVING count(*) > 1
  ) THEN
    RAISE NOTICE 'test_results has duplicate original results per specimen; test_results_specimen_original_uq NOT created';
  ELSE
    CREATE UNIQUE INDEX IF NOT EXISTS "test_results_specimen_original_uq"
      ON "test_results"("specimenId") WHERE "isRetest" = false;
  END IF;
END $$;
