/*
  Warnings:

  - You are about to drop the column `resultId` on the `result_status_history` table. All the data in the column will be lost.
  - You are about to drop the `department_signatures` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "department_signatures" DROP CONSTRAINT "department_signatures_departmentId_fkey";

-- DropIndex
DROP INDEX "patients_client_id_idx";

-- AlterTable
ALTER TABLE "result_status_history" DROP COLUMN "resultId";

-- DropTable
DROP TABLE "department_signatures";

-- CreateTable
CREATE TABLE "lab_result_export" (
    "patient_id" TEXT NOT NULL,
    "patient_code" TEXT NOT NULL,
    "patient_name" TEXT,
    "age" INTEGER,
    "age_unit" TEXT,
    "sex" TEXT,
    "patient_mobile" TEXT,
    "patient_address" TEXT,
    "bill_id" TEXT NOT NULL,
    "bill_no" TEXT NOT NULL,
    "lab_no" TEXT,
    "billed_at" TIMESTAMP(3),
    "bill_item_id" TEXT NOT NULL,
    "test_code" TEXT NOT NULL,
    "test_name" TEXT NOT NULL,
    "department_name" TEXT,
    "specimen_id" TEXT NOT NULL,
    "specimen_barcode" TEXT NOT NULL,
    "specimen_type" TEXT NOT NULL,
    "collected_at" TIMESTAMP(3),
    "received_at" TIMESTAMP(3),
    "test_result_id" TEXT NOT NULL,
    "result_status" TEXT NOT NULL,
    "performed_by" TEXT,
    "verified_by" TEXT,
    "verified_at" TIMESTAMP(3),
    "authorized_by" TEXT,
    "authorized_at" TIMESTAMP(3),
    "dispatched_by" TEXT,
    "dispatched_at" TIMESTAMP(3),
    "result_remarks" TEXT,
    "is_retest" BOOLEAN NOT NULL,
    "parent_result_id" TEXT,
    "result_created_at" TIMESTAMP(3),
    "parameter_result_id" TEXT NOT NULL,
    "parameter_name" TEXT,
    "analyte_code" TEXT,
    "parameter_value" TEXT,
    "is_abnormal" BOOLEAN,
    "parameter_remarks" TEXT,
    "reference_range" TEXT,
    "unit_name" TEXT,

    CONSTRAINT "lab_result_export_pkey" PRIMARY KEY ("parameter_result_id")
);

-- CreateTable
CREATE TABLE "monitoring_dashboard" (
    "department_id" TEXT NOT NULL,
    "department_name" TEXT NOT NULL,
    "date" TIMESTAMP(3),
    "test_count" INTEGER,
    "completed_count" INTEGER,
    "pending_count" INTEGER,
    "revenue" DOUBLE PRECISION,

    CONSTRAINT "monitoring_dashboard_pkey" PRIMARY KEY ("department_id")
);

-- CreateTable
CREATE TABLE "bill_summary" (
    "bill_id" TEXT NOT NULL,
    "bill_no" TEXT NOT NULL,
    "lab_no" TEXT,
    "patient_id" TEXT NOT NULL,
    "patient_code" TEXT NOT NULL,
    "patient_name" TEXT,
    "age" INTEGER,
    "sex" TEXT,
    "patient_mobile" TEXT,
    "patient_address" TEXT,
    "billed_at" TIMESTAMP(3),
    "sub_total" DOUBLE PRECISION,
    "bill_discount" DOUBLE PRECISION,
    "total_amount" DOUBLE PRECISION,
    "payment_status" TEXT,
    "total_paid" DOUBLE PRECISION,
    "balance_due" DOUBLE PRECISION,
    "payment_methods" TEXT,
    "payment_count" INTEGER,
    "last_payment_at" TIMESTAMP(3),
    "item_count" INTEGER,
    "items_total_discount" DOUBLE PRECISION,
    "items_total_net_amount" DOUBLE PRECISION,
    "item_status_summary" TEXT,
    "workflow_stage" TEXT,
    "collected_at" TIMESTAMP(3),
    "dispatched_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "bill_summary_pkey" PRIMARY KEY ("bill_id")
);

-- RenameIndex
ALTER INDEX "bills_client_id_idx" RENAME TO "bills_clientId_idx";
