-- AlterTable
ALTER TABLE "doctors" ADD COLUMN     "reportTemplateId" TEXT;

-- CreateIndex
CREATE INDEX "doctors_reportTemplateId_idx" ON "doctors"("reportTemplateId");

-- AddForeignKey
ALTER TABLE "doctors" ADD CONSTRAINT "doctors_reportTemplateId_fkey" FOREIGN KEY ("reportTemplateId") REFERENCES "report_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;
