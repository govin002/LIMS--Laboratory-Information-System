-- AlterTable
ALTER TABLE "test_parameters" ADD COLUMN     "code" TEXT;

-- CreateTable
CREATE TABLE "analyzers" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "model" TEXT,
    "manufacturer" TEXT,
    "interfaceType" TEXT NOT NULL DEFAULT 'LIS',
    "departmentId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "analyzers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analyte_mappings" (
    "id" TEXT NOT NULL,
    "analyzerId" TEXT NOT NULL,
    "analyteCode" TEXT NOT NULL,
    "parameterId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "analyte_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "analyzers_code_key" ON "analyzers"("code");

-- CreateIndex
CREATE INDEX "analyzers_isActive_idx" ON "analyzers"("isActive");

-- CreateIndex
CREATE INDEX "analyzers_departmentId_idx" ON "analyzers"("departmentId");

-- CreateIndex
CREATE INDEX "analyte_mappings_analyzerId_idx" ON "analyte_mappings"("analyzerId");

-- CreateIndex
CREATE INDEX "analyte_mappings_parameterId_idx" ON "analyte_mappings"("parameterId");

-- CreateIndex
CREATE UNIQUE INDEX "analyte_mappings_analyzerId_analyteCode_key" ON "analyte_mappings"("analyzerId", "analyteCode");

-- AddForeignKey
ALTER TABLE "analyzers" ADD CONSTRAINT "analyzers_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analyte_mappings" ADD CONSTRAINT "analyte_mappings_analyzerId_fkey" FOREIGN KEY ("analyzerId") REFERENCES "analyzers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analyte_mappings" ADD CONSTRAINT "analyte_mappings_parameterId_fkey" FOREIGN KEY ("parameterId") REFERENCES "test_parameters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
