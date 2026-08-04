-- CreateEnum
CREATE TYPE "OutsourceStatus" AS ENUM ('SENT', 'RECEIVED_IN_LAB', 'COMPLETED');

-- AlterTable
ALTER TABLE "patients" ADD COLUMN     "diagnosis" TEXT;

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
CREATE INDEX "outsource_samples_billItemId_idx" ON "outsource_samples"("billItemId");

-- CreateIndex
CREATE INDEX "outsource_samples_outsourceLabId_idx" ON "outsource_samples"("outsourceLabId");

-- CreateIndex
CREATE INDEX "outsource_samples_status_idx" ON "outsource_samples"("status");

-- AddForeignKey
ALTER TABLE "workflow_stage_permissions" ADD CONSTRAINT "workflow_stage_permissions_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outsource_samples" ADD CONSTRAINT "outsource_samples_billItemId_fkey" FOREIGN KEY ("billItemId") REFERENCES "bill_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outsource_samples" ADD CONSTRAINT "outsource_samples_outsourceLabId_fkey" FOREIGN KEY ("outsourceLabId") REFERENCES "outsource_labs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
