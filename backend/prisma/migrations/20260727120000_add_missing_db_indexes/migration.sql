-- Add missing database indexes for query performance

-- 1. bill_items.billId - FK join index (CRITICAL - used in EVERY bill detail query)
CREATE INDEX IF NOT EXISTS "bill_items_billId_idx" ON "bill_items" ("billId");

-- 2. bills.billedAt standalone index (for ORDER BY + pagination without status filter)
CREATE INDEX IF NOT EXISTS "bills_billedAt_idx" ON "bills" ("billedAt");

-- 3. test_parameter_results.parameterId - join index for result fetching
CREATE INDEX IF NOT EXISTS "test_parameter_results_parameterId_idx" ON "test_parameter_results" ("parameterId");
