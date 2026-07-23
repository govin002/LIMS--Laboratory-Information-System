-- ============================================================================
-- LIMS (Laboratory Information Management System) — Full Database Schema
-- PostgreSQL DDL — Refactored (2026-06-27)
-- Changes:
--   1. Added specimen tracking (specimens table)
--   2. Normalized test results (test_parameter_results)
--   3. Connected microbiology (culture_findings, ast_results)
--   4. Financial ledger (payments table)
--   5. Removed redundancies (department text, paidAmount/balanceAmount)
-- ============================================================================
-- Run: psql -U <user> -d <dbname> -f lims_full_schema.sql
-- ============================================================================

BEGIN;

-- ────────────────────────────────────────────────────────────────────────────
-- ENUMS
-- ────────────────────────────────────────────────────────────────────────────

CREATE TYPE "SpecimenStatus" AS ENUM ('COLLECTED', 'RECEIVED', 'REJECTED');
COMMENT ON TYPE "SpecimenStatus" IS 'Lifecycle status for a laboratory specimen';

CREATE TYPE "Susceptibility" AS ENUM ('SENSITIVE', 'INTERMEDIATE', 'RESISTANT');
COMMENT ON TYPE "Susceptibility" IS 'Antibiotic susceptibility interpretation for AST results';

-- ────────────────────────────────────────────────────────────────────────────
-- 1. AUTH & RBAC MODULE (6 tables — unchanged)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "users" (
    "id"        TEXT NOT NULL,
    "name"      TEXT NOT NULL,
    "username"  TEXT NOT NULL,
    "email"     TEXT NOT NULL,
    "password"  TEXT NOT NULL,
    "isActive"  BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);
COMMENT ON TABLE  "users" IS 'System user accounts';

CREATE TABLE IF NOT EXISTS "roles" (
    "id"          TEXT NOT NULL,
    "name"        TEXT NOT NULL,
    "description" TEXT,
    "isSystem"    BOOLEAN NOT NULL DEFAULT false,
    "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"   TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);
COMMENT ON TABLE  "roles" IS 'Role definitions for RBAC';

CREATE TABLE IF NOT EXISTS "permissions" (
    "id"          TEXT NOT NULL,
    "resource"    TEXT NOT NULL,
    "action"      TEXT NOT NULL,
    "description" TEXT,
    "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "user_roles" (
    "id"         TEXT NOT NULL,
    "userId"     TEXT NOT NULL,
    "roleId"     TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assignedBy" TEXT,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "role_permissions" (
    "id"           TEXT NOT NULL,
    "roleId"       TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,
    "grantedAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "grantedBy"    TEXT,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "audit_logs" (
    "id"         TEXT NOT NULL,
    "userId"     TEXT NOT NULL,
    "action"     TEXT NOT NULL,
    "resource"   TEXT NOT NULL,
    "resourceId" TEXT,
    "details"    JSONB,
    "ipAddress"  TEXT,
    "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- ────────────────────────────────────────────────────────────────────────────
-- 2. SETTINGS & BRANDING (4 tables — unchanged)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "site_settings" (
    "key"   TEXT NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "site_settings_pkey" PRIMARY KEY ("key")
);

CREATE TABLE IF NOT EXISTS "login_images" (
    "id"        TEXT NOT NULL,
    "filename"  TEXT NOT NULL,
    "title"     TEXT,
    "subtitle"  TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_images_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "report_templates" (
    "id"        TEXT NOT NULL,
    "type"      TEXT NOT NULL,
    "category"  TEXT NOT NULL,
    "name"      TEXT NOT NULL,
    "content"   JSONB NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "pageSize"  TEXT NOT NULL DEFAULT 'A4',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "report_templates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "counters" (
    "id"    TEXT NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 100000,

    CONSTRAINT "counters_pkey" PRIMARY KEY ("id")
);

-- ────────────────────────────────────────────────────────────────────────────
-- 3. DOCTORS & PATIENTS MODULE (2 tables — unchanged)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "doctors" (
    "id"               TEXT NOT NULL,
    "name"             TEXT NOT NULL,
    "specialization"   TEXT,
    "mobile"           TEXT,
    "email"            TEXT,
    "address"          TEXT,
    "isActive"         BOOLEAN NOT NULL DEFAULT true,
    "reportTemplateId" TEXT,
    "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"        TIMESTAMP(3) NOT NULL,

    CONSTRAINT "doctors_pkey" PRIMARY KEY ("id")
);
COMMENT ON TABLE "doctors" IS 'Referring doctors';

CREATE TABLE IF NOT EXISTS "patients" (
    "id"           TEXT NOT NULL,
    "patientId"    TEXT NOT NULL,
    "title"        TEXT,
    "firstName"    TEXT NOT NULL,
    "middleName"   TEXT,
    "lastName"     TEXT NOT NULL,
    "age"          INTEGER NOT NULL,
    "ageUnit"      TEXT NOT NULL DEFAULT 'YRS',
    "sex"          TEXT NOT NULL,
    "dob"          TIMESTAMP(3),
    "bloodGroup"   TEXT,
    "mobile"       TEXT NOT NULL,
    "email"        TEXT,
    "address"      TEXT,
    "agent"        TEXT NOT NULL DEFAULT 'SELF',
    "source"       TEXT NOT NULL DEFAULT 'In-house',
    "refDoctorId"  TEXT,
    "photo"        TEXT,
    "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"    TIMESTAMP(3) NOT NULL,

    CONSTRAINT "patients_pkey" PRIMARY KEY ("id")
);
COMMENT ON TABLE  "patients" IS 'Patient demographic records';

-- ────────────────────────────────────────────────────────────────────────────
-- 4. TEST CATALOG MODULE (8 tables — laboratory_tests.department REMOVED)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "departments" (
    "id"          TEXT NOT NULL,
    "code"        TEXT,
    "name"        TEXT NOT NULL,
    "description" TEXT,
    "isActive"    BOOLEAN NOT NULL DEFAULT true,
    "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"   TIMESTAMP(3) NOT NULL,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "test_units" (
    "id"        TEXT NOT NULL,
    "code"      TEXT,
    "name"      TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "test_units_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "test_methods" (
    "id"        TEXT NOT NULL,
    "code"      TEXT,
    "name"      TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "test_methods_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "test_sources" (
    "id"        TEXT NOT NULL,
    "code"      TEXT,
    "name"      TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "test_sources_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "test_organisms" (
    "id"        TEXT NOT NULL,
    "code"      TEXT,
    "name"      TEXT NOT NULL,
    "prefix"    TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "test_organisms_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "test_antibiotics" (
    "id"        TEXT NOT NULL,
    "code"      TEXT,
    "name"      TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "test_antibiotics_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "laboratory_tests" (
    "id"           TEXT NOT NULL,
    "code"         TEXT NOT NULL,
    "name"         TEXT NOT NULL,
    "departmentId" TEXT,           -- FK only — department text column REMOVED
    "methodId"     TEXT,
    "sourceId"     TEXT,
    "prefix"       TEXT,
    "sufix"        TEXT,
    "category"     TEXT,
    "price"        DOUBLE PRECISION NOT NULL,
    "isActive"     BOOLEAN NOT NULL DEFAULT true,
    "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"    TIMESTAMP(3) NOT NULL,

    CONSTRAINT "laboratory_tests_pkey" PRIMARY KEY ("id")
);
COMMENT ON TABLE "laboratory_tests" IS 'Laboratory test catalog (department text column removed — use departmentId FK)';

CREATE TABLE IF NOT EXISTS "test_parameters" (
    "id"             TEXT NOT NULL,
    "testId"         TEXT NOT NULL,
    "name"           TEXT NOT NULL,
    "unitId"         TEXT,
    "defaultValue"   TEXT,
    "inputType"      TEXT NOT NULL,
    "options"        TEXT,
    "gender"         TEXT NOT NULL DEFAULT 'Both',
    "referenceRange" TEXT,
    "sortOrder"      INTEGER NOT NULL DEFAULT 0,
    "isHeading"      BOOLEAN NOT NULL DEFAULT false,
    "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"      TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_parameters_pkey" PRIMARY KEY ("id")
);
COMMENT ON TABLE "test_parameters" IS 'Individual result fields / parameters for each test';

-- ────────────────────────────────────────────────────────────────────────────
-- 5. TEST PACKAGES MODULE (2 tables — unchanged)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "test_packages" (
    "id"          TEXT NOT NULL,
    "code"        TEXT NOT NULL,
    "name"        TEXT NOT NULL,
    "description" TEXT,
    "price"       DOUBLE PRECISION NOT NULL,
    "isActive"    BOOLEAN NOT NULL DEFAULT true,
    "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"   TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_packages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "test_package_items" (
    "id"        TEXT NOT NULL,
    "packageId" TEXT NOT NULL,
    "testId"    TEXT NOT NULL,

    CONSTRAINT "test_package_items_pkey" PRIMARY KEY ("id")
);

-- ────────────────────────────────────────────────────────────────────────────
-- 6. BILLING & PAYMENTS MODULE (3 tables — paidAmount/balanceAmount REMOVED)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "bills" (
    "id"          TEXT NOT NULL,
    "billNo"      TEXT NOT NULL,
    "labNo"       TEXT,
    "patientId"   TEXT NOT NULL,
    "subTotal"    DOUBLE PRECISION NOT NULL,
    "discount"    DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalAmount" DOUBLE PRECISION NOT NULL,
    "status"      TEXT NOT NULL DEFAULT 'UNPAID',
    "billedAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"   TIMESTAMP(3) NOT NULL,
    "deletedAt"   TIMESTAMP(3),

    CONSTRAINT "bills_pkey" PRIMARY KEY ("id")
);
COMMENT ON TABLE  "bills" IS 'Invoice records (paidAmount & balanceAmount removed — use payments table)';
COMMENT ON COLUMN "bills"."status" IS 'UNPAID | PARTIAL | PAID | CANCELLED';

CREATE TABLE IF NOT EXISTS "bill_items" (
    "id"          TEXT NOT NULL,
    "billId"      TEXT NOT NULL,
    "testId"      TEXT NOT NULL,
    "price"       DOUBLE PRECISION NOT NULL,
    "discount"    DOUBLE PRECISION NOT NULL DEFAULT 0,
    "netAmount"   DOUBLE PRECISION NOT NULL,
    "status"      TEXT NOT NULL DEFAULT 'pending',
    "collectedAt" TIMESTAMP(3),
    "collectedBy" TEXT,

    CONSTRAINT "bill_items_pkey" PRIMARY KEY ("id")
);
COMMENT ON TABLE  "bill_items" IS 'Line items on each bill';

CREATE TABLE IF NOT EXISTS "payments" (
    "id"            TEXT NOT NULL,
    "billId"        TEXT NOT NULL,
    "amount"        DOUBLE PRECISION NOT NULL,
    "paymentMode"   TEXT NOT NULL,
    "transactionId" TEXT,
    "collectedBy"   TEXT NOT NULL,
    "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);
COMMENT ON TABLE  "payments" IS 'Financial ledger — each row is one payment transaction against a bill';
COMMENT ON COLUMN "payments"."paymentMode" IS 'Cash | Card | QR | Bank Transfer | Cheque | Online';

-- ────────────────────────────────────────────────────────────────────────────
-- 7. SPECIMEN TRACKING MODULE (1 table — NEW)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "specimens" (
    "id"              TEXT NOT NULL,
    "billItemId"      TEXT NOT NULL,
    "barcode"         TEXT NOT NULL,
    "specimenType"    TEXT NOT NULL,
    "status"          "SpecimenStatus" NOT NULL DEFAULT 'COLLECTED',
    "collectedAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "collectedBy"     TEXT NOT NULL,
    "receivedAt"      TIMESTAMP(3),
    "rejectionReason" TEXT,
    "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "specimens_pkey" PRIMARY KEY ("id")
);
COMMENT ON TABLE  "specimens" IS 'Specimen tracking — bridges bill_items to test_results with chain-of-custody';
COMMENT ON COLUMN "specimens"."barcode" IS 'Unique specimen barcode/QR for tracking';
COMMENT ON COLUMN "specimens"."specimenType" IS 'Blood | Urine | Sputum | Stool | CSF | Swab | Tissue | etc.';
COMMENT ON COLUMN "specimens"."rejectionReason" IS 'Populated when status = REJECTED';

-- ────────────────────────────────────────────────────────────────────────────
-- 8. RESULTS MODULE (5 tables — values JSON REMOVED from test_results)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "test_results" (
    "id"            TEXT NOT NULL,
    "specimenId"    TEXT NOT NULL,       -- FK to specimens (replaces billItemId)
    "status"        TEXT NOT NULL DEFAULT 'pending',
    "remarks"       TEXT,
    "performedBy"   TEXT,
    "verifiedBy"    TEXT,
    "verifiedAt"    TIMESTAMP(3),
    "authorizedBy"  TEXT,
    "authorizedAt"  TIMESTAMP(3),
    "dispatchedBy"  TEXT,
    "dispatchedAt"  TIMESTAMP(3),
    "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"     TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_results_pkey" PRIMARY KEY ("id")
);
COMMENT ON TABLE  "test_results" IS 'Master result record — individual parameter values are in test_parameter_results';
COMMENT ON COLUMN "test_results"."status" IS 'pending | entered | verified | authorized | dispatched';

CREATE TABLE IF NOT EXISTS "test_parameter_results" (
    "id"           TEXT NOT NULL,
    "testResultId" TEXT NOT NULL,
    "parameterId"  TEXT NOT NULL,
    "value"        TEXT,
    "isAbnormal"   BOOLEAN NOT NULL DEFAULT false,
    "remarks"      TEXT,

    CONSTRAINT "test_parameter_results_pkey" PRIMARY KEY ("id")
);
COMMENT ON TABLE  "test_parameter_results" IS 'Individual parameter values — breaks the JSON blob bottleneck';

CREATE TABLE IF NOT EXISTS "culture_findings" (
    "id"           TEXT NOT NULL,
    "testResultId" TEXT NOT NULL,
    "organismId"   TEXT NOT NULL,
    "growth"       TEXT,
    "colonyCount"  TEXT,
    "remarks"      TEXT,

    CONSTRAINT "culture_findings_pkey" PRIMARY KEY ("id")
);
COMMENT ON TABLE  "culture_findings" IS 'Microbiology culture isolates linked to test results';
COMMENT ON COLUMN "culture_findings"."growth" IS 'Heavy | Moderate | Scanty | No Growth';

CREATE TABLE IF NOT EXISTS "ast_results" (
    "id"               TEXT NOT NULL,
    "cultureFindingId" TEXT NOT NULL,
    "antibioticId"     TEXT NOT NULL,
    "susceptibility"   "Susceptibility" NOT NULL,
    "micValue"         TEXT,
    "remarks"          TEXT,

    CONSTRAINT "ast_results_pkey" PRIMARY KEY ("id")
);
COMMENT ON TABLE  "ast_results" IS 'Antibiotic Susceptibility Testing — sensitivity per organism isolate';
COMMENT ON COLUMN "ast_results"."micValue" IS 'Minimum Inhibitory Concentration, e.g. <=0.25 μg/mL';

CREATE TABLE IF NOT EXISTS "result_status_history" (
    "id"         TEXT NOT NULL,
    "billItemId" TEXT NOT NULL,
    "resultId"   TEXT,
    "fromStatus" TEXT,
    "toStatus"   TEXT NOT NULL,
    "changedBy"  TEXT,
    "reason"     TEXT,
    "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "result_status_history_pkey" PRIMARY KEY ("id")
);
COMMENT ON TABLE "result_status_history" IS 'Audit trail of status changes for test results';

-- ────────────────────────────────────────────────────────────────────────────
-- UNIQUE CONSTRAINTS & INDEXES
-- ────────────────────────────────────────────────────────────────────────────

-- Users
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");
CREATE UNIQUE INDEX "users_email_key"    ON "users"("email");

-- Roles
CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

-- Permissions
CREATE UNIQUE INDEX "permissions_resource_action_key" ON "permissions"("resource", "action");

-- Junction tables
CREATE UNIQUE INDEX "user_roles_userId_roleId_key"         ON "user_roles"("userId", "roleId");
CREATE UNIQUE INDEX "role_permissions_roleId_permissionId_key" ON "role_permissions"("roleId", "permissionId");

-- Patients
CREATE UNIQUE INDEX "patients_patientId_key" ON "patients"("patientId");
CREATE INDEX "patients_mobile_idx"           ON "patients"("mobile");
CREATE INDEX "patients_firstName_lastName_idx" ON "patients"("firstName", "lastName");

-- Doctors
CREATE INDEX "doctors_reportTemplateId_idx" ON "doctors"("reportTemplateId");

-- Departments
CREATE UNIQUE INDEX "departments_code_key" ON "departments"("code");
CREATE UNIQUE INDEX "departments_name_key" ON "departments"("name");

-- Tests
CREATE UNIQUE INDEX "laboratory_tests_code_key" ON "laboratory_tests"("code");

-- Reference data
CREATE UNIQUE INDEX "test_units_code_key"      ON "test_units"("code");
CREATE UNIQUE INDEX "test_units_name_key"      ON "test_units"("name");
CREATE UNIQUE INDEX "test_methods_code_key"    ON "test_methods"("code");
CREATE UNIQUE INDEX "test_methods_name_key"    ON "test_methods"("name");
CREATE UNIQUE INDEX "test_sources_code_key"    ON "test_sources"("code");
CREATE UNIQUE INDEX "test_sources_name_key"    ON "test_sources"("name");
CREATE UNIQUE INDEX "test_organisms_code_key"  ON "test_organisms"("code");
CREATE UNIQUE INDEX "test_organisms_name_key"  ON "test_organisms"("name");
CREATE UNIQUE INDEX "test_antibiotics_code_key" ON "test_antibiotics"("code");
CREATE UNIQUE INDEX "test_antibiotics_name_key" ON "test_antibiotics"("name");

-- Packages
CREATE UNIQUE INDEX "test_packages_code_key" ON "test_packages"("code");
CREATE UNIQUE INDEX "test_package_items_packageId_testId_key" ON "test_package_items"("packageId", "testId");

-- Templates
CREATE UNIQUE INDEX "report_templates_type_category_key" ON "report_templates"("type", "category");

-- Billing
CREATE UNIQUE INDEX "bills_billNo_key" ON "bills"("billNo");
CREATE UNIQUE INDEX "bills_labNo_key"  ON "bills"("labNo");
CREATE INDEX "bills_billedAt_idx"      ON "bills"("billedAt");

-- Bill items
CREATE INDEX "bill_items_status_idx" ON "bill_items"("status");

-- Payments
CREATE INDEX "payments_billId_idx" ON "payments"("billId");

-- Specimens
CREATE UNIQUE INDEX "specimens_barcode_key"     ON "specimens"("barcode");
CREATE UNIQUE INDEX "specimens_billItemId_key"   ON "specimens"("billItemId");

-- Results
CREATE INDEX "test_results_specimenId_idx" ON "test_results"("specimenId");

-- Parameter results
CREATE UNIQUE INDEX "test_parameter_results_testResultId_parameterId_key" ON "test_parameter_results"("testResultId", "parameterId");
CREATE INDEX "test_parameter_results_testResultId_idx" ON "test_parameter_results"("testResultId");

-- Culture findings
CREATE INDEX "culture_findings_testResultId_idx" ON "culture_findings"("testResultId");

-- AST results
CREATE INDEX "ast_results_cultureFindingId_idx" ON "ast_results"("cultureFindingId");

-- Status history
CREATE INDEX "result_status_history_billItemId_idx" ON "result_status_history"("billItemId");
CREATE INDEX "result_status_history_createdAt_idx"  ON "result_status_history"("createdAt");

-- ────────────────────────────────────────────────────────────────────────────
-- FOREIGN KEY CONSTRAINTS
-- ────────────────────────────────────────────────────────────────────────────

-- Auth / RBAC
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_roleId_fkey"       FOREIGN KEY ("roleId")       REFERENCES "roles"("id")       ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Templates
ALTER TABLE "doctors" ADD CONSTRAINT "doctors_reportTemplateId_fkey" FOREIGN KEY ("reportTemplateId") REFERENCES "report_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Patients
ALTER TABLE "patients" ADD CONSTRAINT "patients_refDoctorId_fkey" FOREIGN KEY ("refDoctorId") REFERENCES "doctors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Test catalog
ALTER TABLE "laboratory_tests" ADD CONSTRAINT "laboratory_tests_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "laboratory_tests" ADD CONSTRAINT "laboratory_tests_methodId_fkey"     FOREIGN KEY ("methodId")     REFERENCES "test_methods"("id")  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "laboratory_tests" ADD CONSTRAINT "laboratory_tests_sourceId_fkey"     FOREIGN KEY ("sourceId")     REFERENCES "test_sources"("id")  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "test_parameters"  ADD CONSTRAINT "test_parameters_testId_fkey"        FOREIGN KEY ("testId")       REFERENCES "laboratory_tests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "test_parameters"  ADD CONSTRAINT "test_parameters_unitId_fkey"        FOREIGN KEY ("unitId")       REFERENCES "test_units"("id")    ON DELETE SET NULL ON UPDATE CASCADE;

-- Packages
ALTER TABLE "test_package_items" ADD CONSTRAINT "test_package_items_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "test_packages"("id")   ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "test_package_items" ADD CONSTRAINT "test_package_items_testId_fkey"    FOREIGN KEY ("testId")    REFERENCES "laboratory_tests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Billing
ALTER TABLE "bills"      ADD CONSTRAINT "bills_patientId_fkey"  FOREIGN KEY ("patientId") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "bill_items" ADD CONSTRAINT "bill_items_billId_fkey" FOREIGN KEY ("billId")    REFERENCES "bills"("id")    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "bill_items" ADD CONSTRAINT "bill_items_testId_fkey" FOREIGN KEY ("testId")    REFERENCES "laboratory_tests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Payments
ALTER TABLE "payments" ADD CONSTRAINT "payments_billId_fkey" FOREIGN KEY ("billId") REFERENCES "bills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Specimens
ALTER TABLE "specimens" ADD CONSTRAINT "specimens_billItemId_fkey" FOREIGN KEY ("billItemId") REFERENCES "bill_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Results
ALTER TABLE "test_results" ADD CONSTRAINT "test_results_specimenId_fkey" FOREIGN KEY ("specimenId") REFERENCES "specimens"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Parameter results
ALTER TABLE "test_parameter_results" ADD CONSTRAINT "test_parameter_results_testResultId_fkey" FOREIGN KEY ("testResultId") REFERENCES "test_results"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "test_parameter_results" ADD CONSTRAINT "test_parameter_results_parameterId_fkey" FOREIGN KEY ("parameterId")  REFERENCES "test_parameters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Culture findings
ALTER TABLE "culture_findings" ADD CONSTRAINT "culture_findings_testResultId_fkey" FOREIGN KEY ("testResultId") REFERENCES "test_results"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "culture_findings" ADD CONSTRAINT "culture_findings_organismId_fkey"  FOREIGN KEY ("organismId")   REFERENCES "test_organisms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AST results
ALTER TABLE "ast_results" ADD CONSTRAINT "ast_results_cultureFindingId_fkey" FOREIGN KEY ("cultureFindingId") REFERENCES "culture_findings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ast_results" ADD CONSTRAINT "ast_results_antibioticId_fkey"     FOREIGN KEY ("antibioticId")     REFERENCES "test_antibiotics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Status history
ALTER TABLE "result_status_history" ADD CONSTRAINT "result_status_history_billItemId_fkey" FOREIGN KEY ("billItemId") REFERENCES "bill_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "result_status_history" ADD CONSTRAINT "result_status_history_resultId_fkey"   FOREIGN KEY ("resultId")   REFERENCES "test_results"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;

-- ────────────────────────────────────────────────────────────────────────────
-- ROLLBACK:
-- DROP TABLE IF EXISTS "ast_results","culture_findings","test_parameter_results",
--   "payments","specimens",
--   "result_status_history","test_results",
--   "bill_items","bills",
--   "test_package_items","test_packages",
--   "test_parameters","laboratory_tests",
--   "test_antibiotics","test_organisms","test_sources","test_methods","test_units",
--   "departments",
--   "patients","doctors",
--   "counters","report_templates",
--   "login_images","site_settings",
--   "audit_logs","role_permissions","user_roles","permissions","roles","users" CASCADE;
-- DROP TYPE IF EXISTS "Susceptibility";
-- DROP TYPE IF EXISTS "SpecimenStatus";
-- ────────────────────────────────────────────────────────────────────────────
