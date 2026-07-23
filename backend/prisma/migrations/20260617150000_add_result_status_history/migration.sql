-- Create ResultStatusHistory table for full audit trail of status changes
CREATE TABLE "result_status_history" (
    "id"          TEXT         NOT NULL,
    "billItemId"  TEXT         NOT NULL,
    "resultId"    TEXT,
    "fromStatus"  TEXT,
    "toStatus"    TEXT         NOT NULL,
    "changedBy"   TEXT,
    "reason"      TEXT,
    "createdAt"   TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "result_status_history_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "result_status_history_billItemId_fkey" FOREIGN KEY ("billItemId") REFERENCES "bill_items"("id") ON DELETE CASCADE
);

-- Indexes for fast lookups
CREATE INDEX "result_status_history_billItemId_idx" ON "result_status_history"("billItemId");
CREATE INDEX "result_status_history_createdAt_idx" ON "result_status_history"("createdAt");
