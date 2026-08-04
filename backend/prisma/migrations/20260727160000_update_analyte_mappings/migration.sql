-- Update analyte_mappings: change parameterId FK to analyteCodeId FK

-- First drop the old FK constraint pointing to test_parameters
ALTER TABLE "analyte_mappings" DROP CONSTRAINT "analyte_mappings_parameterId_fkey";

-- Drop the old index
DROP INDEX IF EXISTS "analyte_mappings_parameterId_idx";

-- Rename the column from parameterId to analyteCodeId
ALTER TABLE "analyte_mappings" RENAME COLUMN "parameterId" TO "analyteCodeId";

-- Add new FK constraint pointing to analyte_codes
ALTER TABLE "analyte_mappings" ADD CONSTRAINT "analyte_mappings_analyteCodeId_fkey"
    FOREIGN KEY ("analyteCodeId") REFERENCES "analyte_codes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Create new index
CREATE INDEX "analyte_mappings_analyteCodeId_idx" ON "analyte_mappings" ("analyteCodeId");
