-- ============================================================================
-- LIMS - Complete PostgreSQL Setup Script
-- Creates every enum, table, index, foreign key and reporting view required
-- by the backend, starting from an EMPTY database.
-- ============================================================================
--
-- GENERATED FROM: backend/prisma/schema.prisma
--   npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script
--
-- STEP 1 - Create the database
--   The script cannot create the database it connects to, so do this first:
--
--   Windows (cmd/PowerShell):
--     set PGPASSWORD=<your-postgres-password>
--     "D:\PostgreSQL17\bin\psql.exe" -U postgres -h localhost -c "CREATE DATABASE lims_db;"
--
--   bash:
--     PGPASSWORD=<your-postgres-password> psql -U postgres -h localhost -c "CREATE DATABASE lims_db;"
--
-- STEP 2 - Apply this script
--
--   Windows:
--     cd backend
--     "D:\PostgreSQL17\bin\psql.exe" -U postgres -h localhost -d lims_db -f prisma\setup.sql
--
--   bash:
--     cd backend
--     PGPASSWORD=<your-postgres-password> psql -U postgres -h localhost -d lims_db -f prisma/setup.sql
--
--   Or through Prisma (reads DATABASE_URL from .env, so no password needed):
--     npm run db:setup
--
-- STEP 3 - Start the backend (it seeds RBAC, the admin user, and master data)
--     npm run start:dev        ->  login: admin / Admin@123
--
-- NOTES
--   * Run this against an EMPTY database. The generated DDL uses plain
--     CREATE TABLE (no IF NOT EXISTS), so an already-populated database will
--     raise "relation already exists" and the transaction will roll back.
--   * The 3 reporting views are created in SECTION 2. In the Prisma schema
--     they are declared as models, but in PostgreSQL they are VIEWS. The
--     backend also recreates them on every startup, so they never drift.
--   * This script does NOT write to Prisma's _prisma_migrations table.
--     See the final block if you also want to keep using `npm run db:migrate`.
-- ============================================================================

SET client_encoding = 'UTF8';

BEGIN;

-- ============================================================================
-- SECTION 1 - ENUMS, TABLES, INDEXES AND FOREIGN KEYS
-- Generated from prisma/schema.prisma
-- ============================================================================

-- CreateEnum
CREATE TYPE "SpecimenStatus" AS ENUM ('COLLECTED', 'RECEIVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "Susceptibility" AS ENUM ('SENSITIVE', 'INTERMEDIATE', 'RESISTANT');

-- CreateEnum
CREATE TYPE "OutsourceStatus" AS ENUM ('SENT', 'RECEIVED_IN_LAB', 'COMPLETED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "designation" TEXT,
    "nmcNo" TEXT,
    "qualification" TEXT,
    "signatureImage" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" TEXT NOT NULL,
    "resource" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assignedBy" TEXT,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "id" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "grantedBy" TEXT,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "resource" TEXT NOT NULL,
    "resourceId" TEXT,
    "details" JSONB,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "login_images" (
    "id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "title" TEXT,
    "subtitle" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branding_images" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "title" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "branding_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "site_settings" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "site_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "counters" (
    "id" TEXT NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 100000,

    CONSTRAINT "counters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctors" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "specialization" TEXT,
    "mobile" TEXT,
    "email" TEXT,
    "address" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "doctors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patients" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "title" TEXT,
    "firstName" TEXT NOT NULL,
    "middleName" TEXT,
    "lastName" TEXT NOT NULL,
    "age" INTEGER NOT NULL,
    "ageUnit" TEXT NOT NULL DEFAULT 'YRS',
    "sex" TEXT NOT NULL,
    "dob" TIMESTAMP(3),
    "bloodGroup" TEXT,
    "mobile" TEXT NOT NULL,
    "email" TEXT,
    "address" TEXT,
    "agent" TEXT NOT NULL DEFAULT 'SELF',
    "source" TEXT NOT NULL DEFAULT 'In-house',
    "refDoctorId" TEXT,
    "clientId" TEXT,
    "photo" TEXT,
    "diagnosis" TEXT,
    "dobBS" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "patients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "departments" (
    "id" TEXT NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "laboratory_tests" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "departmentId" TEXT,
    "methodId" TEXT,
    "sourceId" TEXT,
    "prefix" TEXT,
    "suffix" TEXT,
    "category" TEXT,
    "price" DOUBLE PRECISION NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "laboratory_tests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_parameters" (
    "id" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "unitId" TEXT,
    "defaultValue" TEXT,
    "inputType" TEXT NOT NULL,
    "options" TEXT,
    "gender" TEXT NOT NULL DEFAULT 'Both',
    "referenceRange" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isHeading" BOOLEAN NOT NULL DEFAULT false,
    "decimalPlaces" INTEGER,
    "growthOptions" TEXT,
    "antibioticIds" TEXT,
    "trackGrowth" BOOLEAN NOT NULL DEFAULT true,
    "organismIds" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_parameters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_units" (
    "id" TEXT NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "test_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_methods" (
    "id" TEXT NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "test_methods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_sources" (
    "id" TEXT NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "test_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_organisms" (
    "id" TEXT NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "prefix" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "test_organisms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_antibiotics" (
    "id" TEXT NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "test_antibiotics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_packages" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price" DOUBLE PRECISION NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_package_items" (
    "id" TEXT NOT NULL,
    "packageId" TEXT NOT NULL,
    "testId" TEXT NOT NULL,

    CONSTRAINT "test_package_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bills" (
    "id" TEXT NOT NULL,
    "billNo" TEXT NOT NULL,
    "labNo" TEXT,
    "patientId" TEXT NOT NULL,
    "clientId" TEXT,
    "subTotal" DOUBLE PRECISION NOT NULL,
    "discount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalAmount" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'UNPAID',
    "billedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "billedAtBS" TEXT,
    "printCount" INTEGER NOT NULL DEFAULT 0,
    "reportPrintCount" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "bills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bill_items" (
    "id" TEXT NOT NULL,
    "billId" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "discount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "netAmount" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "collectedAt" TIMESTAMP(3),
    "collectedBy" TEXT,

    CONSTRAINT "bill_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" TEXT NOT NULL,
    "billId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "paymentMode" TEXT NOT NULL,
    "transactionId" TEXT,
    "collectedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "specimens" (
    "id" TEXT NOT NULL,
    "billItemId" TEXT NOT NULL,
    "barcode" TEXT NOT NULL,
    "specimenType" TEXT NOT NULL,
    "status" "SpecimenStatus" NOT NULL DEFAULT 'COLLECTED',
    "collectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "collectedBy" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "specimens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_results" (
    "id" TEXT NOT NULL,
    "specimenId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "remarks" TEXT,
    "performedBy" TEXT,
    "verifiedBy" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "authorizedBy" TEXT,
    "authorizedAt" TIMESTAMP(3),
    "dispatchedBy" TEXT,
    "dispatchedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "isRetest" BOOLEAN NOT NULL DEFAULT false,
    "parentResultId" TEXT,

    CONSTRAINT "test_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_parameter_results" (
    "id" TEXT NOT NULL,
    "testResultId" TEXT NOT NULL,
    "parameterId" TEXT NOT NULL,
    "value" TEXT,
    "isAbnormal" BOOLEAN NOT NULL DEFAULT false,
    "remarks" TEXT,

    CONSTRAINT "test_parameter_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "culture_findings" (
    "id" TEXT NOT NULL,
    "testResultId" TEXT NOT NULL,
    "organismId" TEXT NOT NULL,
    "growth" TEXT,
    "colonyCount" TEXT,
    "remarks" TEXT,

    CONSTRAINT "culture_findings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ast_results" (
    "id" TEXT NOT NULL,
    "cultureFindingId" TEXT NOT NULL,
    "antibioticId" TEXT NOT NULL,
    "susceptibility" "Susceptibility" NOT NULL,
    "micValue" TEXT,
    "remarks" TEXT,

    CONSTRAINT "ast_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "result_status_history" (
    "id" TEXT NOT NULL,
    "billItemId" TEXT NOT NULL,
    "fromStatus" TEXT,
    "toStatus" TEXT NOT NULL,
    "changedBy" TEXT,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "testResultId" TEXT,

    CONSTRAINT "result_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bill_workflow" (
    "id" TEXT NOT NULL,
    "billId" TEXT NOT NULL,
    "currentStage" TEXT NOT NULL DEFAULT 'BILLED',
    "totalItems" INTEGER NOT NULL DEFAULT 0,
    "completedItems" INTEGER NOT NULL DEFAULT 0,
    "billedAt" TIMESTAMP(3),
    "collectedAt" TIMESTAMP(3),
    "resultEntryAt" TIMESTAMP(3),
    "verifiedAt" TIMESTAMP(3),
    "authorizedAt" TIMESTAMP(3),
    "dispatchedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bill_workflow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bill_workflow_history" (
    "id" TEXT NOT NULL,
    "workflowId" TEXT NOT NULL,
    "fromStage" TEXT,
    "toStage" TEXT NOT NULL,
    "changedBy" TEXT,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bill_workflow_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_comments" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_stage_permissions" (
    "id" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workflow_stage_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clients" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contactPerson" TEXT,
    "mobile" TEXT,
    "email" TEXT,
    "address" TEXT,
    "commissionRate" DOUBLE PRECISION,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clients_pkey" PRIMARY KEY ("id")
);




-- CreateTable
CREATE TABLE "outsource_labs" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "mobile" TEXT,
    "email" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "outsource_labs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analyzers" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "model" TEXT,
    "manufacturer" TEXT,
    "interfaceType" TEXT NOT NULL DEFAULT 'LIS',
    "departmentId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "analyzers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analyte_mappings" (
    "id" TEXT NOT NULL,
    "analyzerId" TEXT NOT NULL,
    "analyteCode" TEXT NOT NULL,
    "analyteCodeId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "analyte_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analyte_codes" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "unitName" TEXT,
    "referenceRange" TEXT,
    "departmentId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "analyte_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "api_integration_logs" (
    "id" TEXT NOT NULL,
    "integrationKey" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "httpMethod" TEXT NOT NULL,
    "requestHeaders" JSONB,
    "requestBody" JSONB,
    "responseStatus" INTEGER,
    "responseBody" JSONB,
    "success" BOOLEAN NOT NULL DEFAULT false,
    "errorMessage" TEXT,
    "durationMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_integration_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outsource_samples" (
    "id" TEXT NOT NULL,
    "billItemId" TEXT NOT NULL,
    "outsourceLabId" TEXT NOT NULL,
    "testName" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentBy" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3),
    "resultReceivedAt" TIMESTAMP(3),
    "resultValue" TEXT,
    "remarks" TEXT,
    "status" "OutsourceStatus" NOT NULL DEFAULT 'SENT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "outsource_samples_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_isActive_idx" ON "users"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_resource_action_key" ON "permissions"("resource", "action");

-- CreateIndex
CREATE UNIQUE INDEX "user_roles_userId_roleId_key" ON "user_roles"("userId", "roleId");

-- CreateIndex
CREATE UNIQUE INDEX "role_permissions_roleId_permissionId_key" ON "role_permissions"("roleId", "permissionId");

-- CreateIndex
CREATE INDEX "audit_logs_userId_createdAt_idx" ON "audit_logs"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "branding_images_type_idx" ON "branding_images"("type");

-- CreateIndex
CREATE INDEX "doctors_name_idx" ON "doctors"("name");

-- CreateIndex
CREATE UNIQUE INDEX "patients_patientId_key" ON "patients"("patientId");

-- CreateIndex
CREATE INDEX "patients_mobile_idx" ON "patients"("mobile");

-- CreateIndex
CREATE INDEX "patients_firstName_lastName_idx" ON "patients"("firstName", "lastName");

-- CreateIndex
CREATE INDEX "patients_createdAt_idx" ON "patients"("createdAt");

-- CreateIndex
CREATE INDEX "patients_updatedAt_idx" ON "patients"("updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "departments_code_key" ON "departments"("code");

-- CreateIndex
CREATE UNIQUE INDEX "departments_name_key" ON "departments"("name");

-- CreateIndex
CREATE INDEX "departments_sortOrder_idx" ON "departments"("sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "laboratory_tests_code_key" ON "laboratory_tests"("code");

-- CreateIndex
CREATE INDEX "laboratory_tests_isActive_name_idx" ON "laboratory_tests"("isActive", "name");

-- CreateIndex
CREATE INDEX "laboratory_tests_departmentId_idx" ON "laboratory_tests"("departmentId");

-- CreateIndex
CREATE INDEX "test_parameters_testId_sortOrder_idx" ON "test_parameters"("testId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "test_units_code_key" ON "test_units"("code");

-- CreateIndex
CREATE UNIQUE INDEX "test_units_name_key" ON "test_units"("name");

-- CreateIndex
CREATE UNIQUE INDEX "test_methods_code_key" ON "test_methods"("code");

-- CreateIndex
CREATE UNIQUE INDEX "test_methods_name_key" ON "test_methods"("name");

-- CreateIndex
CREATE UNIQUE INDEX "test_sources_code_key" ON "test_sources"("code");

-- CreateIndex
CREATE UNIQUE INDEX "test_sources_name_key" ON "test_sources"("name");

-- CreateIndex
CREATE UNIQUE INDEX "test_organisms_code_key" ON "test_organisms"("code");

-- CreateIndex
CREATE UNIQUE INDEX "test_organisms_name_key" ON "test_organisms"("name");

-- CreateIndex
CREATE UNIQUE INDEX "test_antibiotics_code_key" ON "test_antibiotics"("code");

-- CreateIndex
CREATE UNIQUE INDEX "test_antibiotics_name_key" ON "test_antibiotics"("name");

-- CreateIndex
CREATE UNIQUE INDEX "test_packages_code_key" ON "test_packages"("code");

-- CreateIndex
CREATE INDEX "test_packages_name_idx" ON "test_packages"("name");

-- CreateIndex
CREATE UNIQUE INDEX "test_package_items_packageId_testId_key" ON "test_package_items"("packageId", "testId");

-- CreateIndex
CREATE UNIQUE INDEX "bills_billNo_key" ON "bills"("billNo");

-- CreateIndex
CREATE UNIQUE INDEX "bills_labNo_key" ON "bills"("labNo");

-- CreateIndex
CREATE INDEX "bills_status_billedAt_idx" ON "bills"("status", "billedAt");

-- CreateIndex
CREATE INDEX "bills_billedAt_idx" ON "bills"("billedAt");

-- CreateIndex
CREATE INDEX "bills_patientId_billedAt_idx" ON "bills"("patientId", "billedAt");

-- CreateIndex
CREATE INDEX "bills_clientId_idx" ON "bills"("clientId");

-- CreateIndex
CREATE INDEX "bill_items_status_idx" ON "bill_items"("status");

-- CreateIndex
CREATE INDEX "bill_items_billId_idx" ON "bill_items"("billId");

-- CreateIndex
CREATE INDEX "bill_items_testId_idx" ON "bill_items"("testId");

-- CreateIndex
CREATE INDEX "bill_items_collectedAt_idx" ON "bill_items"("collectedAt");

-- CreateIndex
CREATE INDEX "payments_billId_idx" ON "payments"("billId");

-- CreateIndex
CREATE UNIQUE INDEX "specimens_billItemId_key" ON "specimens"("billItemId");

-- CreateIndex
CREATE UNIQUE INDEX "specimens_barcode_key" ON "specimens"("barcode");

-- CreateIndex
CREATE INDEX "test_results_specimenId_idx" ON "test_results"("specimenId");

-- CreateIndex
CREATE INDEX "test_results_status_idx" ON "test_results"("status");

-- CreateIndex
CREATE INDEX "test_results_parentResultId_idx" ON "test_results"("parentResultId");

-- CreateIndex
CREATE INDEX "test_parameter_results_testResultId_idx" ON "test_parameter_results"("testResultId");

-- CreateIndex
CREATE INDEX "test_parameter_results_parameterId_idx" ON "test_parameter_results"("parameterId");

-- CreateIndex
CREATE UNIQUE INDEX "test_parameter_results_testResultId_parameterId_key" ON "test_parameter_results"("testResultId", "parameterId");

-- CreateIndex
CREATE INDEX "culture_findings_testResultId_idx" ON "culture_findings"("testResultId");

-- CreateIndex
CREATE INDEX "ast_results_cultureFindingId_idx" ON "ast_results"("cultureFindingId");

-- CreateIndex
CREATE INDEX "result_status_history_billItemId_idx" ON "result_status_history"("billItemId");

-- CreateIndex
CREATE INDEX "result_status_history_createdAt_idx" ON "result_status_history"("createdAt");

-- CreateIndex
CREATE INDEX "result_status_history_billItemId_createdAt_idx" ON "result_status_history"("billItemId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "bill_workflow_billId_key" ON "bill_workflow"("billId");

-- CreateIndex
CREATE INDEX "bill_workflow_history_workflowId_createdAt_idx" ON "bill_workflow_history"("workflowId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "test_comments_name_key" ON "test_comments"("name");

-- CreateIndex
CREATE INDEX "test_comments_isActive_idx" ON "test_comments"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "workflow_stage_permissions_stage_roleId_key" ON "workflow_stage_permissions"("stage", "roleId");

-- CreateIndex
CREATE UNIQUE INDEX "clients_code_key" ON "clients"("code");

-- CreateIndex
CREATE INDEX "clients_name_idx" ON "clients"("name");

-- CreateIndex
CREATE INDEX "clients_isActive_idx" ON "clients"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "outsource_labs_code_key" ON "outsource_labs"("code");

-- CreateIndex
CREATE INDEX "outsource_labs_name_idx" ON "outsource_labs"("name");

-- CreateIndex
CREATE UNIQUE INDEX "analyzers_code_key" ON "analyzers"("code");

-- CreateIndex
CREATE INDEX "analyzers_isActive_idx" ON "analyzers"("isActive");

-- CreateIndex
CREATE INDEX "analyzers_departmentId_idx" ON "analyzers"("departmentId");

-- CreateIndex
CREATE INDEX "analyte_mappings_analyzerId_idx" ON "analyte_mappings"("analyzerId");

-- CreateIndex
CREATE INDEX "analyte_mappings_analyteCodeId_idx" ON "analyte_mappings"("analyteCodeId");

-- CreateIndex
CREATE UNIQUE INDEX "analyte_mappings_analyzerId_analyteCode_key" ON "analyte_mappings"("analyzerId", "analyteCode");

-- CreateIndex
CREATE UNIQUE INDEX "analyte_codes_code_key" ON "analyte_codes"("code");

-- CreateIndex
CREATE INDEX "analyte_codes_isActive_idx" ON "analyte_codes"("isActive");

-- CreateIndex
CREATE INDEX "analyte_codes_departmentId_idx" ON "analyte_codes"("departmentId");

-- CreateIndex
CREATE INDEX "analyte_codes_code_idx" ON "analyte_codes"("code");

-- CreateIndex
CREATE INDEX "api_integration_logs_integrationKey_createdAt_idx" ON "api_integration_logs"("integrationKey", "createdAt");

-- CreateIndex
CREATE INDEX "api_integration_logs_success_idx" ON "api_integration_logs"("success");

-- CreateIndex
CREATE INDEX "outsource_samples_billItemId_idx" ON "outsource_samples"("billItemId");

-- CreateIndex
CREATE INDEX "outsource_samples_outsourceLabId_idx" ON "outsource_samples"("outsourceLabId");

-- CreateIndex
CREATE INDEX "outsource_samples_status_idx" ON "outsource_samples"("status");

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patients" ADD CONSTRAINT "patients_refDoctorId_fkey" FOREIGN KEY ("refDoctorId") REFERENCES "doctors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patients" ADD CONSTRAINT "patients_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laboratory_tests" ADD CONSTRAINT "laboratory_tests_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laboratory_tests" ADD CONSTRAINT "laboratory_tests_methodId_fkey" FOREIGN KEY ("methodId") REFERENCES "test_methods"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laboratory_tests" ADD CONSTRAINT "laboratory_tests_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "test_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_parameters" ADD CONSTRAINT "test_parameters_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "test_units"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_parameters" ADD CONSTRAINT "test_parameters_testId_fkey" FOREIGN KEY ("testId") REFERENCES "laboratory_tests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_package_items" ADD CONSTRAINT "test_package_items_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "test_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_package_items" ADD CONSTRAINT "test_package_items_testId_fkey" FOREIGN KEY ("testId") REFERENCES "laboratory_tests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bills" ADD CONSTRAINT "bills_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bills" ADD CONSTRAINT "bills_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bill_items" ADD CONSTRAINT "bill_items_billId_fkey" FOREIGN KEY ("billId") REFERENCES "bills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bill_items" ADD CONSTRAINT "bill_items_testId_fkey" FOREIGN KEY ("testId") REFERENCES "laboratory_tests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_billId_fkey" FOREIGN KEY ("billId") REFERENCES "bills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "specimens" ADD CONSTRAINT "specimens_billItemId_fkey" FOREIGN KEY ("billItemId") REFERENCES "bill_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_results" ADD CONSTRAINT "test_results_parentResultId_fkey" FOREIGN KEY ("parentResultId") REFERENCES "test_results"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_results" ADD CONSTRAINT "test_results_specimenId_fkey" FOREIGN KEY ("specimenId") REFERENCES "specimens"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_parameter_results" ADD CONSTRAINT "test_parameter_results_testResultId_fkey" FOREIGN KEY ("testResultId") REFERENCES "test_results"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_parameter_results" ADD CONSTRAINT "test_parameter_results_parameterId_fkey" FOREIGN KEY ("parameterId") REFERENCES "test_parameters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culture_findings" ADD CONSTRAINT "culture_findings_testResultId_fkey" FOREIGN KEY ("testResultId") REFERENCES "test_results"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culture_findings" ADD CONSTRAINT "culture_findings_organismId_fkey" FOREIGN KEY ("organismId") REFERENCES "test_organisms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ast_results" ADD CONSTRAINT "ast_results_cultureFindingId_fkey" FOREIGN KEY ("cultureFindingId") REFERENCES "culture_findings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ast_results" ADD CONSTRAINT "ast_results_antibioticId_fkey" FOREIGN KEY ("antibioticId") REFERENCES "test_antibiotics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_status_history" ADD CONSTRAINT "result_status_history_billItemId_fkey" FOREIGN KEY ("billItemId") REFERENCES "bill_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_status_history" ADD CONSTRAINT "result_status_history_testResultId_fkey" FOREIGN KEY ("testResultId") REFERENCES "test_results"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bill_workflow" ADD CONSTRAINT "bill_workflow_billId_fkey" FOREIGN KEY ("billId") REFERENCES "bills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bill_workflow_history" ADD CONSTRAINT "bill_workflow_history_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "bill_workflow"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_stage_permissions" ADD CONSTRAINT "workflow_stage_permissions_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analyzers" ADD CONSTRAINT "analyzers_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analyte_mappings" ADD CONSTRAINT "analyte_mappings_analyzerId_fkey" FOREIGN KEY ("analyzerId") REFERENCES "analyzers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analyte_mappings" ADD CONSTRAINT "analyte_mappings_analyteCodeId_fkey" FOREIGN KEY ("analyteCodeId") REFERENCES "analyte_codes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analyte_codes" ADD CONSTRAINT "analyte_codes_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outsource_samples" ADD CONSTRAINT "outsource_samples_billItemId_fkey" FOREIGN KEY ("billItemId") REFERENCES "bill_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outsource_samples" ADD CONSTRAINT "outsource_samples_outsourceLabId_fkey" FOREIGN KEY ("outsourceLabId") REFERENCES "outsource_labs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ============================================================================
-- SECTION 2 - REPORTING VIEWS
-- Declared as models in schema.prisma, but they are VIEWS in PostgreSQL.
-- Definitions taken from the live database (pg_get_viewdef).
-- ============================================================================

CREATE OR REPLACE VIEW bill_summary AS  SELECT b.id AS bill_id,
    b."billNo" AS bill_no,
    b."labNo" AS lab_no,
    p.id AS patient_id,
    p."patientId" AS patient_code,
    concat_ws(' '::text, p.title, p."firstName", p."middleName", p."lastName") AS patient_name,
    p.age,
    p.sex,
    p.mobile AS patient_mobile,
    p.address AS patient_address,
    b."billedAt" AS billed_at,
    b."subTotal" AS sub_total,
    b.discount AS bill_discount,
    b."totalAmount" AS total_amount,
    b.status AS payment_status,
    COALESCE(pay.total_paid, 0::double precision) AS total_paid,
    GREATEST(0::double precision, b."totalAmount" - COALESCE(pay.total_paid, 0::double precision)) AS balance_due,
    COALESCE(pay.payment_methods, ''::text) AS payment_methods,
    COALESCE(pay.payment_count, 0::bigint)::integer AS payment_count,
    pay.last_payment_at,
    COALESCE(itm.item_count, 0::bigint)::integer AS item_count,
    COALESCE(itm.items_discount, 0::double precision) AS items_total_discount,
    COALESCE(itm.items_net, 0::double precision) AS items_total_net_amount,
    itm.status_summary AS item_status_summary,
    wf."currentStage" AS workflow_stage,
    wf."collectedAt" AS collected_at,
    wf."dispatchedAt" AS dispatched_at,
    b."updatedAt" AS updated_at
   FROM bills b
     JOIN patients p ON p.id = b."patientId"
     LEFT JOIN ( SELECT payments."billId",
            COALESCE(sum(payments.amount), 0::double precision) AS total_paid,
            string_agg(DISTINCT payments."paymentMode", ', '::text ORDER BY payments."paymentMode") AS payment_methods,
            count(*) AS payment_count,
            max(payments."createdAt") AS last_payment_at
           FROM payments
          GROUP BY payments."billId") pay ON pay."billId" = b.id
     LEFT JOIN ( SELECT bill_items."billId",
            count(*) AS item_count,
            COALESCE(sum(bill_items.discount), 0::double precision) AS items_discount,
            COALESCE(sum(bill_items."netAmount"), 0::double precision) AS items_net,
            string_agg(DISTINCT bill_items.status, ', '::text ORDER BY bill_items.status) AS status_summary
           FROM bill_items
          GROUP BY bill_items."billId") itm ON itm."billId" = b.id
     LEFT JOIN bill_workflow wf ON wf."billId" = b.id
  WHERE b."deletedAt" IS NULL;

CREATE OR REPLACE VIEW lab_result_export AS  SELECT p.id AS patient_id,
    p."patientId" AS patient_code,
    concat_ws(' '::text, p.title, p."firstName", p."middleName", p."lastName") AS patient_name,
    p.age,
    p."ageUnit" AS age_unit,
    p.sex,
    p.mobile AS patient_mobile,
    p.address AS patient_address,
    b.id AS bill_id,
    b."billNo" AS bill_no,
    b."labNo" AS lab_no,
    b."billedAt" AS billed_at,
    bi.id AS bill_item_id,
    lt.code AS test_code,
    lt.name AS test_name,
    d.name AS department_name,
    s.id AS specimen_id,
    s.barcode AS specimen_barcode,
    s."specimenType" AS specimen_type,
    s."collectedAt" AS collected_at,
    s."receivedAt" AS received_at,
    tr.id AS test_result_id,
    tr.status AS result_status,
    tr."performedBy" AS performed_by,
    tr."verifiedBy" AS verified_by,
    tr."verifiedAt" AS verified_at,
    tr."authorizedBy" AS authorized_by,
    tr."authorizedAt" AS authorized_at,
    tr."dispatchedBy" AS dispatched_by,
    tr."dispatchedAt" AS dispatched_at,
    tr.remarks AS result_remarks,
    tr."isRetest" AS is_retest,
    tr."parentResultId" AS parent_result_id,
    tr."createdAt" AS result_created_at,
    tpr.id AS parameter_result_id,
    tp.name AS parameter_name,
    tp.code AS analyte_code,
    tpr.value AS parameter_value,
    tpr."isAbnormal" AS is_abnormal,
    tpr.remarks AS parameter_remarks,
    tp."referenceRange" AS reference_range,
    tu.name AS unit_name
   FROM test_results tr
     JOIN specimens s ON s.id = tr."specimenId"
     JOIN bill_items bi ON bi.id = s."billItemId"
     JOIN bills b ON b.id = bi."billId"
     JOIN patients p ON p.id = b."patientId"
     JOIN laboratory_tests lt ON lt.id = bi."testId"
     LEFT JOIN departments d ON d.id = lt."departmentId"
     LEFT JOIN test_parameter_results tpr ON tpr."testResultId" = tr.id
     LEFT JOIN test_parameters tp ON tp.id = tpr."parameterId"
     LEFT JOIN test_units tu ON tu.id = tp."unitId"
  WHERE tr.status = 'DISPATCHED'::text AND tr."isRetest" = false;

CREATE OR REPLACE VIEW monitoring_dashboard AS  SELECT d.id AS department_id,
    d.name AS department_name,
    date(b."billedAt") AS date,
    count(DISTINCT bi.id)::integer AS test_count,
    count(DISTINCT tr.id) FILTER (WHERE tr.status = 'DISPATCHED'::text)::integer AS completed_count,
    count(DISTINCT bi.id)::integer - count(DISTINCT tr.id) FILTER (WHERE tr.status = 'DISPATCHED'::text)::integer AS pending_count,
    COALESCE(sum(bi."netAmount") FILTER (WHERE tr.status = 'DISPATCHED'::text), 0::double precision) AS revenue
   FROM departments d
     LEFT JOIN laboratory_tests lt ON lt."departmentId" = d.id
     LEFT JOIN bill_items bi ON bi."testId" = lt.id AND bi.status <> 'cancelled'::text
     LEFT JOIN bills b ON b.id = bi."billId" AND b."deletedAt" IS NULL
     LEFT JOIN specimens s ON s."billItemId" = bi.id
     LEFT JOIN test_results tr ON tr."specimenId" = s.id AND tr."isRetest" = false
  GROUP BY d.id, d.name, (date(b."billedAt"))
 HAVING count(bi.id) > 0
  ORDER BY (date(b."billedAt")) DESC NULLS LAST, d.name;

-- One row per ordered test (bill item) with patient, bill, specimen and
-- result/workflow status — the "patient test details" tracking report.
CREATE OR REPLACE VIEW patient_test_details AS  SELECT bi.id AS bill_item_id,
    b.id AS bill_id,
    b."billNo" AS bill_no,
    b."labNo" AS lab_no,
    b."billedAt" AS billed_at,
    p.id AS patient_id,
    p."patientId" AS patient_code,
    concat_ws(' '::text, p.title, p."firstName", p."middleName", p."lastName") AS patient_name,
    p.age,
    p."ageUnit" AS age_unit,
    p.sex,
    p.mobile AS patient_mobile,
    doc.name AS ref_doctor_name,
    lt.id AS test_id,
    lt.code AS test_code,
    lt.name AS test_name,
    d.name AS department_name,
    bi.status AS item_status,
    s.id AS specimen_id,
    s.barcode AS specimen_barcode,
    s."specimenType" AS specimen_type,
    s.status::text AS specimen_status,
    s."collectedAt" AS collected_at,
    s."receivedAt" AS received_at,
    tr.id AS test_result_id,
    tr.status AS result_status,
    tr."performedBy" AS performed_by,
    tr."verifiedBy" AS verified_by,
    tr."verifiedAt" AS verified_at,
    tr."authorizedBy" AS authorized_by,
    tr."authorizedAt" AS authorized_at,
    tr."dispatchedBy" AS dispatched_by,
    tr."dispatchedAt" AS dispatched_at,
    tr."isRetest" AS is_retest,
    wf."currentStage" AS workflow_stage,
    os."outsourceLabId" IS NOT NULL AS is_outsourced,
    ol.name AS outsource_lab_name,
    os.status::text AS outsource_status
   FROM bill_items bi
     JOIN bills b ON b.id = bi."billId" AND b."deletedAt" IS NULL
     JOIN patients p ON p.id = b."patientId"
     JOIN laboratory_tests lt ON lt.id = bi."testId"
     LEFT JOIN departments d ON d.id = lt."departmentId"
     LEFT JOIN doctors doc ON doc.id = p."refDoctorId"
     LEFT JOIN specimens s ON s."billItemId" = bi.id
     LEFT JOIN test_results tr ON tr."specimenId" = s.id AND tr."isRetest" = false
     LEFT JOIN bill_workflow wf ON wf."billId" = b.id
     LEFT JOIN outsource_samples os ON os."billItemId" = bi.id
     LEFT JOIN outsource_labs ol ON ol.id = os."outsourceLabId";

COMMIT;

-- ============================================================================
-- OPTIONAL - Baseline Prisma's migration history
-- ----------------------------------------------------------------------------
-- This script creates the schema directly and does NOT populate
-- _prisma_migrations. If you want `npm run db:status` / `npm run db:migrate`
-- to report a clean state afterwards, mark the existing migrations as already
-- applied (run from the backend/ directory):
--
--   Windows PowerShell:
--     Get-ChildItem prisma/migrations -Directory |
--       ForEach-Object { npx prisma migrate resolve --applied $_.Name }
--
--   bash:
--     for d in prisma/migrations/*/; do
--       npx prisma migrate resolve --applied "$(basename "$d")"
--     done
--
-- Without this step, `npm run db:migrate` against a database created by this
-- script fails with "relation already exists".
-- ============================================================================
