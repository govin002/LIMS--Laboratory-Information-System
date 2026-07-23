-- Migration: Refactor Schema — Add Specimens, Payments, Normalize Results
-- This migration applies 5 critical improvements:
--   1. Specimen tracking (specimens table)
--   2. Normalized test results (test_parameter_results)
--   3. Connected microbiology (culture_findings, ast_results)
--   4. Financial ledger (payments table)
--   5. Removed redundancies (department text, paidAmount/balanceAmount)

-- ─── Create Enums ────────────────────────────────────────────────────────────

CREATE TYPE "SpecimenStatus" AS ENUM ('COLLECTED', 'RECEIVED', 'REJECTED');

CREATE TYPE "Susceptibility" AS ENUM ('SENSITIVE', 'INTERMEDIATE', 'RESISTANT');

-- ─── AlterTable: bills — drop redundant payment fields ──────────────────────

ALTER TABLE "bills" DROP COLUMN "paidAmount";
ALTER TABLE "bills" DROP COLUMN "balanceAmount";

-- ─── AlterTable: laboratory_tests — drop legacy department text field ────────

ALTER TABLE "laboratory_tests" DROP COLUMN "department";

-- ─── AlterTable: test_results — drop legacy fields, add specimenId ──────────

ALTER TABLE "test_results" DROP COLUMN "billItemId";
ALTER TABLE "test_results" DROP COLUMN "resultValue";
ALTER TABLE "test_results" DROP COLUMN "unit";
ALTER TABLE "test_results" DROP COLUMN "referenceRange";
ALTER TABLE "test_results" DROP COLUMN "values";
ALTER TABLE "test_results" ADD COLUMN "specimenId" TEXT NOT NULL;

-- ─── CreateTable: payments ─────────────────────────────────────────────────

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

-- ─── CreateTable: specimens ────────────────────────────────────────────────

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

-- ─── CreateTable: test_parameter_results ───────────────────────────────────

CREATE TABLE "test_parameter_results" (
    "id" TEXT NOT NULL,
    "testResultId" TEXT NOT NULL,
    "parameterId" TEXT NOT NULL,
    "value" TEXT,
    "isAbnormal" BOOLEAN NOT NULL DEFAULT false,
    "remarks" TEXT,

    CONSTRAINT "test_parameter_results_pkey" PRIMARY KEY ("id")
);

-- ─── CreateTable: culture_findings ─────────────────────────────────────────

CREATE TABLE "culture_findings" (
    "id" TEXT NOT NULL,
    "testResultId" TEXT NOT NULL,
    "organismId" TEXT NOT NULL,
    "growth" TEXT,
    "colonyCount" TEXT,
    "remarks" TEXT,

    CONSTRAINT "culture_findings_pkey" PRIMARY KEY ("id")
);

-- ─── CreateTable: ast_results ──────────────────────────────────────────────

CREATE TABLE "ast_results" (
    "id" TEXT NOT NULL,
    "cultureFindingId" TEXT NOT NULL,
    "antibioticId" TEXT NOT NULL,
    "susceptibility" "Susceptibility" NOT NULL,
    "micValue" TEXT,
    "remarks" TEXT,

    CONSTRAINT "ast_results_pkey" PRIMARY KEY ("id")
);

-- ─── CreateIndex ───────────────────────────────────────────────────────────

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

-- ─── AddForeignKey ──────────────────────────────────────────────────────────

-- Payments → bills
ALTER TABLE "payments" ADD CONSTRAINT "payments_billId_fkey" FOREIGN KEY ("billId") REFERENCES "bills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Specimens → bill_items
ALTER TABLE "specimens" ADD CONSTRAINT "specimens_billItemId_fkey" FOREIGN KEY ("billItemId") REFERENCES "bill_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Test results → specimens
ALTER TABLE "test_results" ADD CONSTRAINT "test_results_specimenId_fkey" FOREIGN KEY ("specimenId") REFERENCES "specimens"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Parameter results → test_results
ALTER TABLE "test_parameter_results" ADD CONSTRAINT "test_parameter_results_testResultId_fkey" FOREIGN KEY ("testResultId") REFERENCES "test_results"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Parameter results → test_parameters
ALTER TABLE "test_parameter_results" ADD CONSTRAINT "test_parameter_results_parameterId_fkey" FOREIGN KEY ("parameterId") REFERENCES "test_parameters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Culture findings → test_results
ALTER TABLE "culture_findings" ADD CONSTRAINT "culture_findings_testResultId_fkey" FOREIGN KEY ("testResultId") REFERENCES "test_results"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Culture findings → test_organisms
ALTER TABLE "culture_findings" ADD CONSTRAINT "culture_findings_organismId_fkey" FOREIGN KEY ("organismId") REFERENCES "test_organisms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AST results → culture_findings
ALTER TABLE "ast_results" ADD CONSTRAINT "ast_results_cultureFindingId_fkey" FOREIGN KEY ("cultureFindingId") REFERENCES "culture_findings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AST results → test_antibiotics
ALTER TABLE "ast_results" ADD CONSTRAINT "ast_results_antibioticId_fkey" FOREIGN KEY ("antibioticId") REFERENCES "test_antibiotics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
