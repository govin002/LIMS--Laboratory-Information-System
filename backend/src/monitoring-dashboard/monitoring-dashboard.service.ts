import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MonitoringDashboardService implements OnModuleInit {
  private readonly logger = new Logger(MonitoringDashboardService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.ensureViewExists();
  }

  /**
   * Create or replace the monitoring_dashboard PostgreSQL view on startup.
   * One row per department per day — daily test counts, completion rates, and revenue.
   */
  private async ensureViewExists() {
    try {
      // Drop any pre-existing object (table or view) with this name
      // DROP + CREATE run in ONE transaction under a cluster-wide advisory
      // lock: concurrent readers never see the view missing, and several
      // app instances booting at once do not race each other.
      await this.prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(
          `DO $$ BEGIN PERFORM pg_advisory_xact_lock(hashtext('lims_view_ddl')); END $$`,
        );
        await tx.$executeRawUnsafe(`DO $$ BEGIN
          IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'monitoring_dashboard' AND relkind = 'v') THEN
            DROP VIEW monitoring_dashboard;
          ELSIF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'monitoring_dashboard' AND relkind IN ('r','p')) THEN
            DROP TABLE monitoring_dashboard;
          END IF;
        END $$`);
        await tx.$executeRawUnsafe(`
          CREATE OR REPLACE VIEW monitoring_dashboard AS
          SELECT
            d.id AS department_id,
            d.name AS department_name,
            DATE(b."billedAt") AS date,
            COUNT(DISTINCT bi.id)::int AS test_count,
            COUNT(DISTINCT tr.id) FILTER (WHERE lower(tr.status) = 'dispatched')::int AS completed_count,
            COUNT(DISTINCT bi.id)::int - COUNT(DISTINCT tr.id) FILTER (WHERE lower(tr.status) = 'dispatched')::int AS pending_count,
            COALESCE(SUM(bi."netAmount") FILTER (WHERE lower(tr.status) = 'dispatched'), 0) AS revenue
          FROM departments d
          LEFT JOIN laboratory_tests lt ON lt."departmentId" = d.id
          LEFT JOIN bill_items bi ON bi."testId" = lt.id AND bi.status != 'cancelled'
          LEFT JOIN bills b ON b.id = bi."billId"
          LEFT JOIN specimens s ON s."billItemId" = bi.id
          -- current (latest, incl. retest) result per specimen only
          LEFT JOIN test_results tr ON tr."specimenId" = s.id
            AND NOT EXISTS (
              SELECT 1 FROM test_results newer
              WHERE newer."specimenId" = tr."specimenId"
                AND newer."createdAt" > tr."createdAt"
            )
          -- soft-deleted bills are excluded here (in the JOIN ... ON they were
          -- still counted, under date = NULL)
          WHERE bi.id IS NULL OR b."deletedAt" IS NULL
          GROUP BY d.id, d.name, DATE(b."billedAt")
          HAVING COUNT(bi.id) > 0
          ORDER BY date DESC NULLS LAST, d.name ASC
        `);
      });
      this.logger.log('monitoring_dashboard view ready');
    } catch (err: any) {
      this.logger.warn(
        `Could not create monitoring_dashboard view: ${err.message}`,
      );
    }
  }

  /**
   * Query the monitoring_dashboard view with optional date filtering.
   */
  async findAll(startDate?: string, endDate?: string, departmentId?: string) {
    let sql = 'SELECT * FROM monitoring_dashboard WHERE 1=1';
    const params: any[] = [];

    if (startDate) {
      sql += ' AND date >= $1';
      params.push(new Date(startDate));
    }
    if (endDate) {
      const idx = params.length + 1;
      sql += ` AND date <= $${idx}`;
      params.push(new Date(endDate));
    }
    if (departmentId) {
      const idx = params.length + 1;
      sql += ` AND department_id = $${idx}`;
      params.push(departmentId);
    }

    sql += ' ORDER BY date DESC, department_name ASC';

    return this.prisma.$queryRawUnsafe(sql, ...params);
  }

  /**
   * Get summary rollup: totals across all departments.
   */
  async getSummary(startDate?: string, endDate?: string) {
    let sql = `
      SELECT
        COALESCE(SUM(test_count), 0)::int AS total_tests,
        COALESCE(SUM(completed_count), 0)::int AS total_completed,
        COALESCE(SUM(pending_count), 0)::int AS total_pending,
        COALESCE(SUM(revenue), 0) AS total_revenue,
        COUNT(DISTINCT department_id)::int AS department_count,
        COUNT(DISTINCT date)::int AS day_count
      FROM monitoring_dashboard WHERE 1=1`;
    const params: any[] = [];

    if (startDate) {
      sql += ' AND date >= $1';
      params.push(new Date(startDate));
    }
    if (endDate) {
      const idx = params.length + 1;
      sql += ` AND date <= $${idx}`;
      params.push(new Date(endDate));
    }

    return this.prisma.$queryRawUnsafe(sql, ...params);
  }

  /**
   * Get department rollup: totals per department across all dates.
   */
  async getDepartmentSummary(startDate?: string, endDate?: string) {
    let sql = `
      SELECT
        department_id,
        department_name,
        COALESCE(SUM(test_count), 0)::int AS total_tests,
        COALESCE(SUM(completed_count), 0)::int AS total_completed,
        COALESCE(SUM(pending_count), 0)::int AS total_pending,
        COALESCE(SUM(revenue), 0) AS total_revenue
      FROM monitoring_dashboard WHERE 1=1`;
    const params: any[] = [];

    if (startDate) {
      sql += ' AND date >= $1';
      params.push(new Date(startDate));
    }
    if (endDate) {
      const idx = params.length + 1;
      sql += ` AND date <= $${idx}`;
      params.push(new Date(endDate));
    }

    sql += ' GROUP BY department_id, department_name ORDER BY total_tests DESC';

    return this.prisma.$queryRawUnsafe(sql, ...params);
  }

  /**
   * Get test-name-level counts grouped by department.
   * Returns per-department, per-test-name counts across the date range.
   */
  async getTestDetails(
    startDate?: string,
    endDate?: string,
    departmentId?: string,
  ) {
    let sql = `
      SELECT
        d.id AS department_id,
        d.name AS department_name,
        lt.id AS test_id,
        lt.name AS test_name,
        lt.code AS test_code,
        COUNT(DISTINCT bi.id)::int AS total_count,
        COUNT(DISTINCT tr.id) FILTER (WHERE lower(tr.status) = 'dispatched')::int AS completed_count,
        COALESCE(SUM(bi."netAmount") FILTER (WHERE lower(tr.status) = 'dispatched'), 0) AS revenue
      FROM departments d
      LEFT JOIN laboratory_tests lt ON lt."departmentId" = d.id
      LEFT JOIN bill_items bi ON bi."testId" = lt.id AND bi.status != 'cancelled'
      LEFT JOIN bills b ON b.id = bi."billId"
      LEFT JOIN specimens s ON s."billItemId" = bi.id
      LEFT JOIN test_results tr ON tr."specimenId" = s.id
        AND NOT EXISTS (
          SELECT 1 FROM test_results newer
          WHERE newer."specimenId" = tr."specimenId"
            AND newer."createdAt" > tr."createdAt"
        )
      WHERE (bi.id IS NULL OR b."deletedAt" IS NULL)`;
    const params: any[] = [];
    let paramIdx = 0;

    if (startDate) {
      paramIdx++;
      sql += ` AND b."billedAt" >= $${paramIdx}`;
      params.push(new Date(startDate));
    }
    if (endDate) {
      paramIdx++;
      sql += ` AND b."billedAt" <= $${paramIdx}`;
      params.push(new Date(endDate));
    }
    if (departmentId) {
      paramIdx++;
      sql += ` AND d.id = $${paramIdx}`;
      params.push(departmentId);
    }

    sql += ` GROUP BY d.id, d.name, lt.id, lt.name, lt.code HAVING COUNT(DISTINCT bi.id) > 0 ORDER BY d.name ASC, lt.name ASC`;

    const rows = (await this.prisma.$queryRawUnsafe(sql, ...params)) as Array<{
      department_id: string;
      department_name: string;
      total_count: number | string;
      completed_count: number | string;
      revenue: number | string;
      test_id: string;
      test_name: string;
      test_code: string;
    }>;

    // Group by department with nested test details
    const grouped: Record<
      string,
      {
        departmentId: string;
        departmentName: string;
        totalTests: number;
        totalCompleted: number;
        totalRevenue: number;
        tests: Array<{
          testId: string;
          testName: string;
          testCode: string;
          count: number;
          completed: number;
          revenue: number;
        }>;
      }
    > = {};

    for (const row of rows) {
      const deptId = row.department_id;
      if (!grouped[deptId]) {
        grouped[deptId] = {
          departmentId: deptId,
          departmentName: row.department_name,
          totalTests: 0,
          totalCompleted: 0,
          totalRevenue: 0,
          tests: [],
        };
      }
      grouped[deptId].totalTests += Number(row.total_count) || 0;
      grouped[deptId].totalCompleted += Number(row.completed_count) || 0;
      grouped[deptId].totalRevenue += Number(row.revenue) || 0;
      grouped[deptId].tests.push({
        testId: row.test_id,
        testName: row.test_name,
        testCode: row.test_code,
        count: Number(row.total_count) || 0,
        completed: Number(row.completed_count) || 0,
        revenue: Number(row.revenue) || 0,
      });
    }

    return Object.values(grouped).sort((a, b) => b.totalTests - a.totalTests);
  }

  /**
   * Get export as a flat CSV string.
   */
  async exportCsv(
    startDate?: string,
    endDate?: string,
    departmentId?: string,
  ): Promise<string> {
    const rows = (await this.findAll(
      startDate,
      endDate,
      departmentId,
    )) as Record<string, any>[];

    if (rows.length === 0) return 'No monitoring data found';

    const headers = Object.keys(rows[0]);
    const csvLines = [headers.join(',')];

    for (const row of rows) {
      const values = headers.map((h) => {
        const val = row[h];
        if (val === null || val === undefined) return '';
        const str = String(val);
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return '"' + str.replace(/"/g, '""') + '"';
        }
        return str;
      });
      csvLines.push(values.join(','));
    }

    return csvLines.join('\n');
  }
}
