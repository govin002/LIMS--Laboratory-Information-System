-- CreateTable
CREATE TABLE "department_signatures" (
    "id" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "designation" TEXT,
    "nmcNo" TEXT,
    "qualification" TEXT,
    "signatureImage" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "department_signatures_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "department_signatures_departmentId_sortOrder_idx" ON "department_signatures"("departmentId", "sortOrder");

-- AddForeignKey
ALTER TABLE "department_signatures" ADD CONSTRAINT "department_signatures_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
