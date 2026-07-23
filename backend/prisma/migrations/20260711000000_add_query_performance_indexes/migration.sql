-- Add indexes for commonly queried columns to improve query performance
-- Migration generated from analysis of backend service query patterns

-- ── User ──────────────────────────────────────────────────────────────
CREATE INDEX "users_isActive_idx" ON "users"("isActive");

-- ── Patient ───────────────────────────────────────────────────────────
CREATE INDEX "patients_createdAt_idx" ON "patients"("createdAt");
CREATE INDEX "patients_updatedAt_idx" ON "patients"("updatedAt");

-- ── LaboratoryTest ────────────────────────────────────────────────────
CREATE INDEX "laboratory_tests_isActive_name_idx" ON "laboratory_tests"("isActive", "name");
CREATE INDEX "laboratory_tests_departmentId_idx" ON "laboratory_tests"("departmentId");

-- ── TestParameter ─────────────────────────────────────────────────────
CREATE INDEX "test_parameters_testId_sortOrder_idx" ON "test_parameters"("testId", "sortOrder");

-- ── Bill ──────────────────────────────────────────────────────────────
-- Composite replaces old single-column (billedAt) and (patientId) indexes
DROP INDEX IF EXISTS "bills_billedAt_idx";
DROP INDEX IF EXISTS "bills_patientId_idx";
CREATE INDEX "bills_status_billedAt_idx" ON "bills"("status", "billedAt");
CREATE INDEX "bills_patientId_billedAt_idx" ON "bills"("patientId", "billedAt");

-- ── BillItem ──────────────────────────────────────────────────────────
CREATE INDEX "bill_items_testId_idx" ON "bill_items"("testId");
CREATE INDEX "bill_items_collectedAt_idx" ON "bill_items"("collectedAt");

-- ── TestResult ────────────────────────────────────────────────────────
CREATE INDEX "test_results_status_idx" ON "test_results"("status");

-- ── AuditLog ──────────────────────────────────────────────────────────
CREATE INDEX "audit_logs_userId_createdAt_idx" ON "audit_logs"("userId", "createdAt");

-- ── Doctor ────────────────────────────────────────────────────────────
CREATE INDEX "doctors_name_idx" ON "doctors"("name");

-- ── TestPackage ───────────────────────────────────────────────────────
CREATE INDEX "test_packages_name_idx" ON "test_packages"("name");

-- ── ResultStatusHistory ───────────────────────────────────────────────
CREATE INDEX "result_status_history_billItemId_createdAt_idx" ON "result_status_history"("billItemId", "createdAt");
