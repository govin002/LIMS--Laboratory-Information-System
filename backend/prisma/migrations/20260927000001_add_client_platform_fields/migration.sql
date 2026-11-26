-- Client deployment platform fields. schema.prisma models `platform` as String,
-- so these are plain columns (the earlier draft referenced a non-existent
-- "ClientPlatform" enum and could never apply).
ALTER TABLE "clients" ADD COLUMN IF NOT EXISTS "platform" TEXT NOT NULL DEFAULT 'self_hosted';
ALTER TABLE "clients" ADD COLUMN IF NOT EXISTS "isCloud" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "clients" ADD COLUMN IF NOT EXISTS "activeClients" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "clients" ADD COLUMN IF NOT EXISTS "activeBills" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS "clients_platform_idx" ON "clients"("platform");
CREATE INDEX IF NOT EXISTS "clients_isCloud_idx" ON "clients"("isCloud");
