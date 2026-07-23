-- Add retest support to test_results
-- Allows creating a second TestResult on the same specimen for re-runs

ALTER TABLE "test_results"
  ADD COLUMN "isRetest"       BOOLEAN  NOT NULL DEFAULT false,
  ADD COLUMN "parentResultId" TEXT;

-- Index for retest chain lookups
CREATE INDEX "test_results_parentResultId_idx" ON "test_results"("parentResultId");

-- Self-referential FK for retest chain
ALTER TABLE "test_results"
  ADD CONSTRAINT "test_results_parentResultId_fkey"
    FOREIGN KEY ("parentResultId") REFERENCES "test_results"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
