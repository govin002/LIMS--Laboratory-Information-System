-- Migration: Add BrandingImage table
-- Moves logo/letterhead/footer/watermark out of site_settings (key-value) into
-- a structured branding_images table, then removes the old keys.

-- 1. CreateTable
CREATE TABLE "branding_images" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "title" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "branding_images_pkey" PRIMARY KEY ("id")
);

-- 2. CreateIndex
CREATE INDEX "branding_images_type_idx" ON "branding_images"("type");

-- 3. Backfill existing branding assets from site_settings
INSERT INTO "branding_images" ("id", "type", "filename", "title", "sortOrder", "createdAt")
SELECT
  gen_random_uuid()::text,
  CASE ss."key"
    WHEN 'lab_logo' THEN 'logo'
    WHEN 'lab_letterhead' THEN 'letterhead'
    WHEN 'lab_footer' THEN 'footer'
    WHEN 'lab_watermark' THEN 'watermark'
  END,
  ss."value",
  NULL,
  0,
  NOW()
FROM "site_settings" ss
WHERE ss."key" IN ('lab_logo', 'lab_letterhead', 'lab_footer', 'lab_watermark');

-- 4. Remove migrated keys — branding_images is now the single source of truth
DELETE FROM "site_settings"
WHERE "key" IN ('lab_logo', 'lab_letterhead', 'lab_footer', 'lab_watermark');
