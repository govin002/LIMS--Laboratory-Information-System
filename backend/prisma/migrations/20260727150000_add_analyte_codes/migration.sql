-- Create analyte_codes table for standalone analyte code management
CREATE TABLE "analyte_codes" (
    "id"           TEXT NOT NULL,
    "code"         TEXT NOT NULL,
    "name"         TEXT NOT NULL,
    "description"  TEXT,
    "unitName"     TEXT,
    "referenceRange" TEXT,
    "departmentId" TEXT,
    "isActive"     BOOLEAN NOT NULL DEFAULT true,
    "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"    TIMESTAMP(3) NOT NULL,

    CONSTRAINT "analyte_codes_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "analyte_codes_code_key" UNIQUE ("code")
);

CREATE INDEX "analyte_codes_isActive_idx" ON "analyte_codes" ("isActive");
CREATE INDEX "analyte_codes_departmentId_idx" ON "analyte_codes" ("departmentId");
CREATE INDEX "analyte_codes_code_idx" ON "analyte_codes" ("code");

ALTER TABLE "analyte_codes" ADD CONSTRAINT "analyte_codes_departmentId_fkey"
    FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
