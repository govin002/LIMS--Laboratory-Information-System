import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';

@Injectable()
export class AppService {
  private readonly logger = new Logger(AppService.name);
  private readonly startedAt = new Date();

  constructor(private readonly prisma: PrismaService) {}

  getHello(): string {
    return 'Hello World!';
  }

  async getHealth() {
    const checks: Record<string, any> = {};
    let overallStatus = 'healthy';

    // ── Database check ─────────────────────────────────────────
    const dbStart = Date.now();
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      checks.database = {
        status: 'up',
        latencyMs: Date.now() - dbStart,
      };
    } catch (err: any) {
      checks.database = {
        status: 'down',
        latencyMs: Date.now() - dbStart,
        error: err.message || 'Unknown database error',
      };
      overallStatus = 'unhealthy';
    }

    // ── Memory check ───────────────────────────────────────────
    const mem = process.memoryUsage();
    checks.memory = {
      status: 'ok',
      heapUsedMB: Math.round(mem.heapUsed / 1024 / 1024),
      rssMB: Math.round(mem.rss / 1024 / 1024),
    };

    return {
      status: overallStatus,
      service: 'lis-backend',
      version: process.env.npm_package_version || '1.0.0',
      uptime: Math.round((Date.now() - this.startedAt.getTime()) / 1000),
      timestamp: new Date().toISOString(),
      checks,
    };
  }
}
