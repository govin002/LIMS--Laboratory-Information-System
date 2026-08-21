-- Add clientId column to patients table
ALTER TABLE "patients" ADD COLUMN "clientId" TEXT;

-- Add index on clientId for faster lookups
CREATE INDEX IF NOT EXISTS patients_client_id_idx ON "patients" ("clientId");

-- Add foreign key constraint
ALTER TABLE "patients" ADD CONSTRAINT "patients_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;
