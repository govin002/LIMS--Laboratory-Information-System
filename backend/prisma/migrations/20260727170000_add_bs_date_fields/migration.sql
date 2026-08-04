-- Add BS date fields to store Nepali (Bikram Sambat) dates alongside AD/Gregorian dates

-- Add dobBS to patients table
ALTER TABLE "patients" ADD COLUMN "dobBS" TEXT;

-- Add billedAtBS to bills table
ALTER TABLE "bills" ADD COLUMN "billedAtBS" TEXT;
