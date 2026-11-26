import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Stages a bill visit progresses through.
 * Ordered from earliest to latest — used for priority comparison.
 */
export const BILL_WORKFLOW_STAGES = [
  'BILLED',
  'COLLECTING',
  'COLLECTED',
  'RESULT_ENTRY',
  'VERIFICATION',
  'AUTHORIZATION',
  'DISPATCHED',
  'CANCELLED',
] as const;

export type BillWorkflowStage = (typeof BILL_WORKFLOW_STAGES)[number];

/** Maps each BillItem.status to its aggregate workflow stage */
const ITEM_STATUS_TO_STAGE: Record<string, BillWorkflowStage> = {
  pending: 'BILLED',
  collected: 'COLLECTED',
  result_entered: 'RESULT_ENTRY',
  verified: 'VERIFICATION',
  authorized: 'AUTHORIZATION',
  dispatched: 'DISPATCHED',
  cancelled: 'CANCELLED',
};

/** Priority ordering — higher number = further along */
const STAGE_PRIORITY: Record<string, number> = {
  BILLED: 1,
  COLLECTING: 2,
  COLLECTED: 3,
  RESULT_ENTRY: 4,
  VERIFICATION: 5,
  AUTHORIZATION: 6,
  DISPATCHED: 7,
  CANCELLED: 0,
};

export interface WorkflowResult {
  stage: BillWorkflowStage;
  totalItems: number;
  completedItems: number;
}

@Injectable()
export class BillWorkflowService {
  private readonly logger = new Logger(BillWorkflowService.name);

  constructor(private prisma: PrismaService) {}

  // ─── Public API ──────────────────────────────────────────────────

  /**
   * Recomputes and updates the workflow stage for the given bill.
   * Call this whenever a bill item's status changes.
   *
   * @param billId   The bill to update
   * @param changedBy Optional user who triggered the change
   * @param reason   Optional reason for the change
   */
  async updateWorkflow(
    billId: string,
    changedBy?: string,
    reason?: string,
  ): Promise<void> {
    // Runs after the caller's main transaction has committed. It must never
    // turn a successful save into a 500, so failures are logged, not thrown.
    try {
      await this.prisma.$transaction(async (tx) => {
        // Serialise workflow recomputation per bill: concurrent saves on
        // different items of the same bill used to race on find-then-create
        // (P2002 on billId) and could write a stale stage.
        const locked = await tx.$queryRaw<{ id: string }[]>`
          SELECT "id" FROM "bills" WHERE "id" = ${billId} FOR UPDATE`;
        if (locked.length === 0) return;

        const items = await tx.billItem.findMany({
          where: { billId },
          select: { status: true },
        });
        const { stage, totalItems, completedItems } = this.computeStage(items);
        const now = new Date();
        const stageTimestamps: Record<string, Date> = {
          [this.stageToTimestampField(stage)]: now,
        };

        const existing = await tx.billWorkflow.findUnique({
          where: { billId },
        });
        const prevStage = existing?.currentStage ?? null;

        const workflow = await tx.billWorkflow.upsert({
          where: { billId },
          create: {
            billId,
            currentStage: stage,
            totalItems,
            completedItems,
            billedAt: now,
            ...stageTimestamps,
          },
          update: {
            currentStage: stage,
            totalItems,
            completedItems,
            // Only set the timestamp when transitioning into this stage
            ...(prevStage !== stage ? stageTimestamps : {}),
          },
        });

        // Log history only when the stage actually changes
        if (prevStage !== stage) {
          await tx.billWorkflowHistory.create({
            data: {
              workflowId: workflow.id,
              fromStage: prevStage,
              toStage: stage,
              changedBy: changedBy || null,
              reason: reason || null,
            },
          });
        }
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `Workflow update failed for bill ${billId}: ${message}`,
      );
    }
  }

  /**
   * Computes the aggregate workflow stage from an array of bill item statuses.
   */
  computeStage(items: { status: string }[]): WorkflowResult {
    const totalItems = items.length;

    if (totalItems === 0) {
      return { stage: 'CANCELLED', totalItems: 0, completedItems: 0 };
    }

    const nonCancelled = items.filter((i) => i.status !== 'cancelled');
    const allCancelled = nonCancelled.length === 0;

    if (allCancelled) {
      return { stage: 'CANCELLED', totalItems, completedItems: 0 };
    }

    // Completed = result_entered or beyond (non-collection stages)
    const completedItems = nonCancelled.filter((i) =>
      ['result_entered', 'verified', 'authorized', 'dispatched'].includes(
        i.status,
      ),
    ).length;

    // Find the highest-priority stage among all non-cancelled items
    let highestStage: BillWorkflowStage = 'BILLED';
    let highestPriority = 0;

    for (const item of nonCancelled) {
      const mappedStage = ITEM_STATUS_TO_STAGE[item.status] || 'BILLED';
      const pri = STAGE_PRIORITY[mappedStage] ?? 0;
      if (pri > highestPriority) {
        highestPriority = pri;
        highestStage = mappedStage;
      }
    }

    // Special case: if highest is COLLECTED but some are still pending → COLLECTING
    if (highestStage === 'COLLECTED') {
      const hasPending = nonCancelled.some((i) => i.status === 'pending');
      const hasCollected = nonCancelled.some((i) => i.status === 'collected');
      if (hasPending && hasCollected) {
        highestStage = 'COLLECTING';
      }
    }

    return { stage: highestStage, totalItems, completedItems };
  }

  /**
   * Returns the field name on the BillWorkflow model for a given stage's timestamp.
   */
  private stageToTimestampField(stage: BillWorkflowStage): string {
    const map: Record<string, string> = {
      BILLED: 'billedAt',
      COLLECTING: 'collectedAt',
      COLLECTED: 'collectedAt',
      RESULT_ENTRY: 'resultEntryAt',
      VERIFICATION: 'verifiedAt',
      AUTHORIZATION: 'authorizedAt',
      DISPATCHED: 'dispatchedAt',
      CANCELLED: 'cancelledAt',
    };
    return map[stage] || 'billedAt';
  }
}
