-- Add print/copy counter to bills for tracking printed copies
ALTER TABLE "bills" ADD COLUMN "printCount" INTEGER NOT NULL DEFAULT 0;
