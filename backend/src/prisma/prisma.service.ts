import { Injectable, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import type { Prisma } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    // Pool size must leave headroom below PostgreSQL's max_connections (100 by
    // default) for other app instances, migrations, the bootstrap client and
    // psql sessions. Explicit settings in DATABASE_URL always win; otherwise
    // use DB_POOL_SIZE (default 20) and wait at most 10 s for a free slot
    // under load instead of failing immediately.
    const dbUrl = process.env.DATABASE_URL || '';
    const poolSize = Math.max(
      1,
      parseInt(process.env.DB_POOL_SIZE || '20', 10) || 20,
    );
    const extra: string[] = [];
    if (!dbUrl.includes('connection_limit'))
      extra.push(`connection_limit=${poolSize}`);
    if (!dbUrl.includes('pool_timeout')) extra.push('pool_timeout=10');
    const poolUrl = extra.length
      ? `${dbUrl}${dbUrl.includes('?') ? '&' : '?'}${extra.join('&')}`
      : dbUrl;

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
    const slowQueryThresholdMs = parseInt(
      process.env.SLOW_QUERY_MS || '500',
      10,
    );

    (this as any).$on('query', (event: Prisma.QueryEvent) => {
      if (event.duration >= slowQueryThresholdMs) {
        this.logger.warn(
          `⏱  SLOW QUERY (${event.duration}ms): ${event.query.substring(0, 200)}` +
            (event.params ? ` | Params: ${event.params}` : ''),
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
    const result: any[] =
      params && params.length > 0
        ? await this.$queryRawUnsafe(
            `EXPLAIN (ANALYZE, BUFFERS) ${query}`,
            ...params,
          )
        : await this.$queryRawUnsafe(`EXPLAIN (ANALYZE, BUFFERS) ${query}`);

    return result.map((row: any) => Object.values(row).join(' | '));
  }
}
