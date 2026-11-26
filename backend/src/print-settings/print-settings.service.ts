import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  WorkflowStateMachine,
  TestResultStatus,
} from '../results/workflow-state-machine';

/** Priority ladder shared with the frontend rule checks (higher = later stage). */
const STATUS_PRIORITY: Record<string, number> = {
  pending: 0,
  collected: 0,
  result_entered: 1,
  completed: 1,
  verified: 2,
  authorized: 3,
  dispatched: 4,
  cancelled: -1,
};

export interface PrintRules {
  minPrintStatus: string;
  printChangesStatus: boolean;
}

/**
 * Server-side source of truth for print workflow rules.
 *
 * Rules are stored in the `site_settings` table under the `print_settings`
 * key (a JSON blob saved by the frontend settings panel). All enforcement
 * reads from THIS service so the rules cannot be bypassed by editing
 * localStorage in a browser.
 */
@Injectable()
export class PrintSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getRules(): Promise<PrintRules> {
    const row = await this.prisma.siteSetting.findUnique({
      where: { key: 'print_settings' },
    });
    if (!row) return { minPrintStatus: 'verified', printChangesStatus: true };
    try {
      const parsed = JSON.parse(row.value);
      return {
        minPrintStatus: parsed.minPrintStatus || 'verified',
        printChangesStatus: parsed.printChangesStatus !== false,
      };
    } catch {
      return { minPrintStatus: 'verified', printChangesStatus: true };
    }
  }

  /** Resolve a bill item id to its current test-result status (or bill-item status fallback). */
  private async getItemStatuses(billItemIds: string[]) {
    const items = await this.prisma.billItem.findMany({
      where: { id: { in: billItemIds } },
      include: {
        specimen: {
          include: {
            testResults: { orderBy: { createdAt: 'desc' as const }, take: 1 },
          },
        },
      },
    });
    return items.map((it) => {
      const status =
        it.specimen?.testResults?.[0]?.status || it.status || 'pending';
      return { id: it.id, status };
    });
  }

  /**
   * Throw ForbiddenException if any of the given bill items is below the
   * configured minimum print status. Used by the PDF export endpoint so that
   * an unverified/unauthorized report can never be printed, even by calling
   * the API directly.
   */
  async assertPrintable(billItemIds: string[]): Promise<void> {
    const { minPrintStatus } = await this.getRules();
    const minPriority = STATUS_PRIORITY[minPrintStatus] ?? 2;

    const statuses = await this.getItemStatuses(billItemIds);
    const missing = billItemIds.filter(
      (id) => !statuses.some((s) => s.id === id),
    );
    if (missing.length > 0) {
      throw new NotFoundException(
        `Bill items not found: ${missing.join(', ')}`,
      );
    }

    for (const item of statuses) {
      const priority = STATUS_PRIORITY[item.status] ?? 0;
      if (priority < minPriority) {
        throw new ForbiddenException(
          `Cannot print: report status "${item.status}" is below the required minimum "${minPrintStatus}". Please verify/authorize the test first.`,
        );
      }
    }
  }

  /**
   * Throw ForbiddenException if dispatching a result would release a report
   * below the configured minimum print status. Used by the results upsert
   * path when a client asks to transition to "dispatched".
   */
  async assertDispatchAllowed(currentStatus: string): Promise<void> {
    const { minPrintStatus } = await this.getRules();
    const minPriority = STATUS_PRIORITY[minPrintStatus] ?? 2;
    const priority = STATUS_PRIORITY[currentStatus] ?? 0;
    if (priority < minPriority) {
      throw new ForbiddenException(
        `Cannot dispatch: report status "${currentStatus}" is below the required minimum "${minPrintStatus}". Please verify/authorize the test first.`,
      );
    }
  }

  /** Whether printing should auto-dispatch the report (dispatch-on-print). */
  async shouldAutoDispatchOnPrint(): Promise<boolean> {
    const { printChangesStatus } = await this.getRules();
    return printChangesStatus;
  }

  /**
   * Server-side dispatch-on-print. When the rule is enabled, a successful
   * PDF print/export transitions the printed bill items to DISPATCHED so the
   * action cannot be bypassed by disabling it client-side.
   *
   * Respects the same state-machine semantics as the results upsert path:
   * only transitions from a status where printing is allowed (already checked
   * via assertPrintable) and stays a no-op when the item is already dispatched.
   */
  async dispatchAfterPrint(billItemIds: string[]): Promise<void> {
    if (!(await this.shouldAutoDispatchOnPrint())) return;

    const items = await this.prisma.billItem.findMany({
      where: { id: { in: billItemIds } },
      include: {
        specimen: {
          include: {
            testResults: { orderBy: { createdAt: 'desc' as const }, take: 1 },
          },
        },
      },
    });

    await this.prisma.$transaction(async (tx) => {
      for (const it of items) {
        const tr = it.specimen?.testResults?.[0];
        if (!tr || tr.status === TestResultStatus.DISPATCHED) continue;

        await tx.testResult.update({
          where: { id: tr.id },
          data: {
            status: TestResultStatus.DISPATCHED,
            dispatchedBy: 'System (print)',
            dispatchedAt: new Date(),
          },
        });
        await tx.billItem.update({
          where: { id: it.id },
          data: {
            status: WorkflowStateMachine.getBillItemStatus(
              TestResultStatus.DISPATCHED,
            ),
          },
        });
        await tx.resultStatusHistory.create({
          data: {
            billItemId: it.id,
            testResultId: tr.id,
            fromStatus: tr.status,
            toStatus: TestResultStatus.DISPATCHED,
            changedBy: 'System (print)',
            reason: 'Auto-dispatched on print (dispatch-on-print rule)',
          },
        });
      }
    });
  }
}
