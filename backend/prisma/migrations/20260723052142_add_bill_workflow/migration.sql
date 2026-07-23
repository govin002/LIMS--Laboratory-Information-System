-- CreateTable
CREATE TABLE "bill_workflow" (
    "id" TEXT NOT NULL,
    "billId" TEXT NOT NULL,
    "currentStage" TEXT NOT NULL DEFAULT 'BILLED',
    "totalItems" INTEGER NOT NULL DEFAULT 0,
    "completedItems" INTEGER NOT NULL DEFAULT 0,
    "billedAt" TIMESTAMP(3),
    "collectedAt" TIMESTAMP(3),
    "resultEntryAt" TIMESTAMP(3),
    "verifiedAt" TIMESTAMP(3),
    "authorizedAt" TIMESTAMP(3),
    "dispatchedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bill_workflow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bill_workflow_history" (
    "id" TEXT NOT NULL,
    "workflowId" TEXT NOT NULL,
    "fromStage" TEXT,
    "toStage" TEXT NOT NULL,
    "changedBy" TEXT,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bill_workflow_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "bill_workflow_billId_key" ON "bill_workflow"("billId");

-- CreateIndex
CREATE INDEX "bill_workflow_history_workflowId_createdAt_idx" ON "bill_workflow_history"("workflowId", "createdAt");

-- AddForeignKey
ALTER TABLE "bill_workflow" ADD CONSTRAINT "bill_workflow_billId_fkey" FOREIGN KEY ("billId") REFERENCES "bills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bill_workflow_history" ADD CONSTRAINT "bill_workflow_history_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "bill_workflow"("id") ON DELETE CASCADE ON UPDATE CASCADE;
