import { Injectable, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import type { Prisma } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    // Append pool config to DATABASE_URL: start with 1 connection, grow up to 100 on demand.
    // This prevents opening all default pool connections (~9-13) at once on startup.
    const dbUrl = process.env.DATABASE_URL || '';
    const poolUrl = dbUrl.includes('connection_limit')
      ? dbUrl
      : `${dbUrl}${dbUrl.includes('?') ? '&' : '?'}connection_limit=100`;

    super({
      datasources: { db: { url: poolUrl } },
      log:
        process.env.NODE_ENV === 'production'
          ? ['error', 'warn']
          : ['query', 'info', 'warn', 'error'],
    });

    // ── Slow query logging middleware ───────────────────────────
    // Logs any query that takes longer than SLOW_QUERY_MS (default 500ms)
    // to help identify performance bottlenecks in development.
    const slowQueryThresholdMs = parseInt(process.env.SLOW_QUERY_MS || '500', 10);

    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
    (this as any).$on('query', (event: Prisma.QueryEvent) => {
      if (event.duration >= slowQueryThresholdMs) {
        this.logger.warn(
          `⏱  SLOW QUERY (${event.duration}ms): ${event.query.substring(0, 200)}` +
          (event.params ? ` | Params: ${event.params}` : '')
        );
      }
    });
  }

  /**
   * Run EXPLAIN (ANALYZE, BUFFERS) on a raw SQL query.
   * Only available in non-production environments.
   * Returns the query execution plan as an array of text lines.
   */
  async explainAnalyze(query: string, params?: any[]): Promise<string[]> {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('EXPLAIN ANALYZE is disabled in production');
    }

    // Sanitize: only allow SELECT queries for safety
    const trimmed = query.trim().toUpperCase();
    if (!trimmed.startsWith('SELECT')) {
      throw new Error('Only SELECT queries are allowed for EXPLAIN ANALYZE');
    }

    // Use (ANALYZE, BUFFERS) to get buffer hit/miss info for index diagnostics
    const result: any[] = params && params.length > 0
      ? await this.$queryRawUnsafe(`EXPLAIN (ANALYZE, BUFFERS) ${query}`, ...params)
      : await this.$queryRawUnsafe(`EXPLAIN (ANALYZE, BUFFERS) ${query}`);

    return result.map((row: any) => Object.values(row).join(' | '));
  }
}