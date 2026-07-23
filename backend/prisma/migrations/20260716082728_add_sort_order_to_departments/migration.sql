-- AlterTable
ALTER TABLE "departments" ADD COLUMN     "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "laboratory_tests" ADD COLUMN     "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "departments_sortOrder_idx" ON "departments"("sortOrder");
