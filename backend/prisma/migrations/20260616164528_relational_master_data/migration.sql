/*
  Warnings:

  - You are about to drop the column `methods` on the `laboratory_tests` table. All the data in the column will be lost.
  - You are about to drop the column `source` on the `laboratory_tests` table. All the data in the column will be lost.
  - You are about to drop the column `refDoctor` on the `patients` table. All the data in the column will be lost.
  - You are about to drop the column `unit` on the `test_parameters` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "laboratory_tests" DROP COLUMN "methods",
DROP COLUMN "source",
ADD COLUMN     "methodId" TEXT,
ADD COLUMN     "sourceId" TEXT;

-- AlterTable
ALTER TABLE "patients" DROP COLUMN "refDoctor",
ADD COLUMN     "refDoctorId" TEXT;

-- AlterTable
ALTER TABLE "test_parameters" DROP COLUMN "unit",
ADD COLUMN     "unitId" TEXT;

-- AddForeignKey
ALTER TABLE "laboratory_tests" ADD CONSTRAINT "laboratory_tests_methodId_fkey" FOREIGN KEY ("methodId") REFERENCES "test_methods"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laboratory_tests" ADD CONSTRAINT "laboratory_tests_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "test_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_parameters" ADD CONSTRAINT "test_parameters_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "test_units"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patients" ADD CONSTRAINT "patients_refDoctorId_fkey" FOREIGN KEY ("refDoctorId") REFERENCES "doctors"("id") ON DELETE SET NULL ON UPDATE CASCADE;
