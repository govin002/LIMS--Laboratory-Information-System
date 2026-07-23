-- AlterTable
ALTER TABLE "test_parameters" ADD COLUMN     "organismIds" TEXT,
ADD COLUMN     "trackGrowth" BOOLEAN NOT NULL DEFAULT true;
