-- Restored: the original file was overwritten by a git error message.
-- This is the DDL that was applied (live columns are nullable INTEGER).
-- IF NOT EXISTS keeps it safe on databases that already have the columns.
ALTER TABLE "test_parameters" ADD COLUMN IF NOT EXISTS "ageMinMonths" INTEGER;
ALTER TABLE "test_parameters" ADD COLUMN IF NOT EXISTS "ageMaxMonths" INTEGER;
