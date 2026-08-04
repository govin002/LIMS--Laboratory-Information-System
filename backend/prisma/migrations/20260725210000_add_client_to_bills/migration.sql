-- Add clientId column to bills table
ALTER TABLE "bills" ADD COLUMN "clientId" TEXT;

-- Add index on clientId for faster lookups
CREATE INDEX IF NOT EXISTS bills_client_id_idx ON "bills" ("clientId");

-- Add foreign key constraint
ALTER TABLE "bills" ADD CONSTRAINT "bills_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;
