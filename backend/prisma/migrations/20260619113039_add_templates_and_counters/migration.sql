-- DropForeignKey
ALTER TABLE "result_status_history" DROP CONSTRAINT "result_status_history_billItemId_fkey";

-- AlterTable
ALTER TABLE "result_status_history" ADD COLUMN     "testResultId" TEXT,
ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "test_results" ALTER COLUMN "verifiedAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "authorizedAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "dispatchedAt" SET DATA TYPE TIMESTAMP(3);

-- CreateTable
CREATE TABLE "report_templates" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "pageSize" TEXT NOT NULL DEFAULT 'A4',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "report_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "counters" (
    "id" TEXT NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 100000,

    CONSTRAINT "counters_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "report_templates_type_category_key" ON "report_templates"("type", "category");

-- AddForeignKey
ALTER TABLE "result_status_history" ADD CONSTRAINT "result_status_history_billItemId_fkey" FOREIGN KEY ("billItemId") REFERENCES "bill_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_status_history" ADD CONSTRAINT "result_status_history_testResultId_fkey" FOREIGN KEY ("testResultId") REFERENCES "test_results"("id") ON DELETE SET NULL ON UPDATE CASCADE;
