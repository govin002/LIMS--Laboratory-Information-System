-- Add client deployment platform fields: platform, isCloud, activeClients, activeBills
ALTER TYPE "ClientPlatform" ADD VALUE IF NOT EXISTS 'self_hosted';
ALTER TYPE "ClientPlatform" ADD VALUE IF NOT EXISTS 'cloud';

ALTER TABLE "clients" ADD COLUMN "platform" "ClientPlatform" NOT NULL DEFAULT 'self_hosted';
ALTER TABLE "clients" ADD COLUMN "isCloud" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "clients" ADD COLUMN "activeClients" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "clients" ADD COLUMN "activeBills" INTEGER NOT NULL DEFAULT 0;
