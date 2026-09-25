-- Add print/copy counter for lab reports (tracks ORIGINAL vs REPRINT copies)
ALTER TABLE "bills" ADD COLUMN "reportPrintCount" INTEGER NOT NULL DEFAULT 0;