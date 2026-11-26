import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { ApiIntegrationService } from './api-integration.service';
import { PrismaService } from '../prisma/prisma.service';
import { TestResultStatus } from '../results/workflow-state-machine';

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

  /**
   * Watermark for the result sync. Starts at process start, NOT epoch 0:
   * otherwise the first tick after every restart (and the first one after the
   * status-casing fix) would re-send every result ever dispatched.
   */
  private resultWatermark = new Date();

  /** Keys whose sync is currently running — prevents overlapping ticks. */
  private inFlight = new Set<string>();

  constructor(
    private readonly apiService: ApiIntegrationService,
    private readonly prisma: PrismaService,
  ) {}

  // ── Tick every 30 seconds ─────────────────────────────────────

  @Interval(30_000)
  async autoSyncTick() {
    try {
      await Promise.all([
        this.runExclusive('result', () => this.syncResultsIfDue()),
        this.runExclusive('workOrder', () => this.syncWorkOrdersIfDue()),
      ]);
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
    const since = this.resultWatermark;
    // Taken BEFORE the query, so rows written while we query/send are picked
    // up by the next run instead of falling between two watermarks.
    const runStartedAt = new Date();

    try {
      // Find bill items that transitioned to dispatched after the last run.
      // Statuses are stored lower-case ('dispatched'); accept legacy casing.
      const historyEntries = await this.prisma.resultStatusHistory.findMany({
        where: {
          toStatus: { in: [TestResultStatus.DISPATCHED, 'DISPATCHED'] },
          createdAt: { gt: since },
        },
        select: { billItemId: true },
        distinct: ['billItemId'],
      });

      const billItemIds = [...new Set(historyEntries.map((h) => h.billItemId))];
      if (billItemIds.length === 0) {
        this.logger.log('Auto-sync (results): no new dispatched items found');
        this.resultWatermark = runStartedAt;
        this.lastRunAt.set('result', Date.now());
        return;
      }

      this.logger.log(
        `Auto-sync (results): sending ${billItemIds.length} dispatched item(s)`,
      );
      const result = await this.apiService.sendResults(billItemIds);
      // Advance only after a successful send; a failed run is retried.
      this.resultWatermark = runStartedAt;
      this.logger.log(`Auto-sync (results): done — ${JSON.stringify(result)}`);
    } catch (err: any) {
      this.logger.error(`Auto-sync (results) failed: ${err.message}`);
    }

    this.lastRunAt.set('result', Date.now());
  }

  /** Skip a tick if the previous run of the same key is still going. */
  private async runExclusive(key: string, fn: () => Promise<void>) {
    if (this.inFlight.has(key)) {
      this.logger.debug(
        `Auto-sync (${key}): previous run still in progress, skipping`,
      );
      return;
    }
    this.inFlight.add(key);
    try {
      await fn();
    } finally {
      this.inFlight.delete(key);
    }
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
