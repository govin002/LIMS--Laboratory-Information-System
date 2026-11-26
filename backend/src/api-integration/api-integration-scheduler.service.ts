import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { ApiIntegrationService } from './api-integration.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Cron-based auto-sync for the API Integration module.
 *
 * - Ticks every 30 seconds.
 * - Checks each config's `schedule.enabled` / `schedule.intervalMinutes`.
 * - For Result API: discovers recently dispatched bill items and sends them.
 * - For Work Order API: polls each configured analyzer for new work orders.
 *
 * Last-run timestamps are tracked in-memory (reset on app restart).
 */
@Injectable()
export class ApiIntegrationScheduler {
  private readonly logger = new Logger(ApiIntegrationScheduler.name);

  /** Track last run times (epoch ms) per integration key */
  private lastRunAt = new Map<string, number>();

  constructor(
    private readonly apiService: ApiIntegrationService,
    private readonly prisma: PrismaService,
  ) {}

  // ── Tick every 30 seconds ─────────────────────────────────────

  @Interval(30_000)
  async autoSyncTick() {
    try {
      await Promise.all([this.syncResultsIfDue(), this.syncWorkOrdersIfDue()]);
    } catch (err: any) {
      this.logger.error(`Auto-sync tick error: ${err.message}`, err.stack);
    }
  }

  // ── Result API sync ───────────────────────────────────────────

  private async syncResultsIfDue() {
    const config = await this.apiService.getConfig('result');

    if (
      !this.shouldRun(
        'result',
        config.schedule?.enabled,
        config.schedule?.intervalMinutes,
      )
    ) {
      return;
    }

    this.logger.log('Auto-sync: checking for dispatched results…');
    const lastRun = this.lastRunAt.get('result') || 0;

    try {
      // Find bill items that transitioned to DISPATCHED after the last run
      const historyEntries = await this.prisma.resultStatusHistory.findMany({
        where: {
          toStatus: 'DISPATCHED',
          createdAt: { gt: new Date(lastRun) },
        },
        select: { billItemId: true },
        distinct: ['billItemId'],
      });

      const billItemIds = [...new Set(historyEntries.map((h) => h.billItemId))];
      if (billItemIds.length === 0) {
        this.logger.log('Auto-sync (results): no new dispatched items found');
        this.lastRunAt.set('result', Date.now());
        return;
      }

      this.logger.log(
        `Auto-sync (results): sending ${billItemIds.length} dispatched item(s)`,
      );
      const result = await this.apiService.sendResults(billItemIds);
      this.logger.log(`Auto-sync (results): done — ${JSON.stringify(result)}`);
    } catch (err: any) {
      this.logger.error(`Auto-sync (results) failed: ${err.message}`);
    }

    this.lastRunAt.set('result', Date.now());
  }

  // ── Work Order API sync ───────────────────────────────────────

  private async syncWorkOrdersIfDue() {
    const config = await this.apiService.getConfig('workOrder');

    if (
      !this.shouldRun(
        'workOrder',
        config.schedule?.enabled,
        config.schedule?.intervalMinutes,
      )
    ) {
      return;
    }

    const analyzers = config.analyzers || [];
    if (analyzers.length === 0) {
      this.logger.warn(
        'Auto-sync (work orders): scheduled but no analyzers configured',
      );
      this.lastRunAt.set('workOrder', Date.now());
      return;
    }

    this.logger.log(
      `Auto-sync (work orders): polling ${analyzers.length} analyzer(s)…`,
    );

    for (const analyzerId of analyzers) {
      try {
        const result = await this.apiService.fetchWorkOrders(analyzerId);
        this.logger.log(
          `Auto-sync (work orders) [${analyzerId}]: ${JSON.stringify(result)}`,
        );
      } catch (err: any) {
        this.logger.error(
          `Auto-sync (work orders) [${analyzerId}] failed: ${err.message}`,
        );
      }
    }

    this.lastRunAt.set('workOrder', Date.now());
  }

  // ── Helpers ───────────────────────────────────────────────────

  private shouldRun(
    key: string,
    enabled: boolean | undefined,
    intervalMinutes: number | undefined,
  ): boolean {
    if (!enabled || !intervalMinutes || intervalMinutes <= 0) return false;

    const lastRun = this.lastRunAt.get(key) || 0;
    const elapsedMs = Date.now() - lastRun;
    const intervalMs = intervalMinutes * 60 * 1000;

    return elapsedMs >= intervalMs;
  }
}
