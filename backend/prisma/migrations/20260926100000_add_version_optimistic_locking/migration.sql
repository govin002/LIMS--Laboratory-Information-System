-- Optimistic locking: version field for patients and bills.
-- Bumped on every update; update fails when the caller's version is stale.

ALTER TABLE "patients" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "bills" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
