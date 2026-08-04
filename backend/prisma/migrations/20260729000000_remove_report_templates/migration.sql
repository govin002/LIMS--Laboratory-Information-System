-- DropForeignKey
ALTER TABLE "doctors" DROP CONSTRAINT "doctors_reportTemplateId_fkey";

-- DropIndex
DROP INDEX "doctors_reportTemplateId_idx";

-- AlterTable
ALTER TABLE "doctors" DROP COLUMN "reportTemplateId";

-- DropTable
DROP TABLE "report_templates";
