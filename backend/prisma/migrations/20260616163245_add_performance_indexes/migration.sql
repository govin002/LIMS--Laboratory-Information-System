-- AlterTable
ALTER TABLE "bills" ADD COLUMN     "deletedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "bill_items_status_idx" ON "bill_items"("status");

-- CreateIndex
CREATE INDEX "bills_billedAt_idx" ON "bills"("billedAt");

-- CreateIndex
CREATE INDEX "patients_mobile_idx" ON "patients"("mobile");

-- CreateIndex
CREATE INDEX "patients_firstName_lastName_idx" ON "patients"("firstName", "lastName");
