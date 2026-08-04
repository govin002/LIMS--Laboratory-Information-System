-- Migration: Merge Signatures into Staff
-- Adds designation, nmcNo, qualification, signatureImage to users table
-- Creates department_signatories join table
-- Migrates existing department_signatures data into the new model

-- 1. Add profile columns to users table
ALTER TABLE "users" 
  ADD COLUMN "designation" TEXT,
  ADD COLUMN "nmcNo" TEXT,
  ADD COLUMN "qualification" TEXT,
  ADD COLUMN "signatureImage" TEXT;

-- 2. Create department_signatories join table
CREATE TABLE "department_signatories" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "departmentId" TEXT NOT NULL,
  "roleLabel" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "department_signatories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "department_signatories_userId_departmentId_roleLabel_key" UNIQUE ("userId", "departmentId", "roleLabel")
);

-- 3. Add foreign key constraints
ALTER TABLE "department_signatories" 
  ADD CONSTRAINT "department_signatories_userId_fkey" 
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "department_signatories" 
  ADD CONSTRAINT "department_signatories_departmentId_fkey" 
  FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 4. Create indexes
CREATE INDEX "department_signatories_departmentId_sortOrder_idx" 
  ON "department_signatories"("departmentId", "sortOrder");

-- 5. Migrate existing department_signatures data into users + department_signatories
-- For each unique (name, designation, nmcNo, qualification, signatureImage) combo in department_signatures,
-- try to match with an existing user, or create a placeholder entry.
-- Then create a signatory record linking the user to the department.

DO $$
DECLARE
  sig_record RECORD;
  matched_user_id TEXT;
  placeholder_email TEXT;
  placeholder_username TEXT;
BEGIN
  FOR sig_record IN 
    SELECT DISTINCT ON (ds."name", COALESCE(ds."designation", ''), COALESCE(ds."nmcNo", ''))
      ds."name", ds."designation", ds."nmcNo", ds."qualification", ds."signatureImage",
      ds."departmentId", ds."label", ds."sortOrder", ds."isActive"
    FROM "department_signatures" ds
    ORDER BY ds."name", COALESCE(ds."designation", ''), COALESCE(ds."nmcNo", '')
  LOOP
    -- Try to find a matching user by name (case-insensitive)
    SELECT u."id" INTO matched_user_id
    FROM "users" u
    WHERE LOWER(u."name") = LOWER(sig_record."name")
    LIMIT 1;

    IF matched_user_id IS NULL THEN
      -- No matching user found — create a placeholder user for this signatory
      placeholder_username := LOWER(REGEXP_REPLACE(sig_record."name", '[^a-zA-Z0-9]', '_', 'g'));
      placeholder_email := placeholder_username || '@lab.local';

      -- Handle duplicate placeholder names
      IF EXISTS (SELECT 1 FROM "users" WHERE "username" = placeholder_username) THEN
        placeholder_username := placeholder_username || '_sig_' || floor(random() * 10000)::text;
        placeholder_email := placeholder_username || '@lab.local';
      END IF;

      INSERT INTO "users" ("id", "name", "username", "email", "password", "designation", "nmcNo", "qualification", "signatureImage", "isActive", "createdAt", "updatedAt")
      VALUES (
        gen_random_uuid()::text,
        sig_record."name",
        placeholder_username,
        placeholder_email,
        '$2b$10$placeholder_hash_do_not_use',
        sig_record."designation",
        sig_record."nmcNo",
        sig_record."qualification",
        sig_record."signatureImage",
        true,
        NOW(),
        NOW()
      )
      RETURNING "id" INTO matched_user_id;
    ELSE
      -- Update the existing user with signature profile data (only if null)
      UPDATE "users" 
      SET 
        "designation" = COALESCE("designation", sig_record."designation"),
        "nmcNo" = COALESCE("nmcNo", sig_record."nmcNo"),
        "qualification" = COALESCE("qualification", sig_record."qualification"),
        "signatureImage" = COALESCE("signatureImage", sig_record."signatureImage")
      WHERE "id" = matched_user_id;
    END IF;

    -- Create the signatory record
    INSERT INTO "department_signatories" ("id", "userId", "departmentId", "roleLabel", "sortOrder", "isActive", "createdAt", "updatedAt")
    VALUES (
      gen_random_uuid()::text,
      matched_user_id,
      sig_record."departmentId",
      sig_record."label",
      COALESCE(sig_record."sortOrder", 0),
      COALESCE(sig_record."isActive", true),
      NOW(),
      NOW()
    );
  END LOOP;
END $$;

-- Note: The old department_signatures table is kept for backward compatibility.
-- It will be dropped in a future migration once the system fully transitions.
