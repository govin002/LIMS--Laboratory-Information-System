-- AlterTable: Add two-tier verification fields to test_results
ALTER TABLE "test_results" 
  ADD COLUMN     "verifiedAt"    TIMESTAMPTZ,
  ADD COLUMN     "authorizedBy"  TEXT,
  ADD COLUMN     "authorizedAt"  TIMESTAMPTZ,
  ADD COLUMN     "dispatchedBy"  TEXT,
  ADD COLUMN     "dispatchedAt"  TIMESTAMPTZ;
