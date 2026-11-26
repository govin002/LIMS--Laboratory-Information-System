import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BillSummaryService implements OnModuleInit {
  private readonly logger = new Logger(BillSummaryService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.ensureViewExists();
  }

  /**
   * Create or replace the bill_summary PostgreSQL view on startup.
   * Follows the same pattern as lab_result_export view.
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
          IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'bill_summary' AND relkind = 'v') THEN
            DROP VIEW bill_summary;
          ELSIF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'bill_summary' AND relkind IN ('r','p')) THEN
            DROP TABLE bill_summary;
          END IF;
        END $$`);
        await tx.$executeRawUnsafe(`
          CREATE OR REPLACE VIEW bill_summary AS
          SELECT
            b.id AS bill_id,
            b."billNo" AS bill_no,
            b."labNo" AS lab_no,
            p.id AS patient_id,
            p."patientId" AS patient_code,
            CONCAT_WS(' ', p.title, p."firstName", p."middleName", p."lastName") AS patient_name,
            p.age, p.sex,
            p.mobile AS patient_mobile,
            p.address AS patient_address,
            b."billedAt" AS billed_at,
            b."subTotal" AS sub_total,
            b.discount AS bill_discount,
            b."totalAmount" AS total_amount,
            b.status AS payment_status,
            COALESCE(pay.total_paid, 0) AS total_paid,
            GREATEST(0, b."totalAmount" - COALESCE(pay.total_paid, 0)) AS balance_due,
            COALESCE(pay.payment_methods, '') AS payment_methods,
            COALESCE(pay.payment_count, 0)::int AS payment_count,
            pay.last_payment_at AS last_payment_at,
            COALESCE(itm.item_count, 0)::int AS item_count,
            COALESCE(itm.items_discount, 0) AS items_total_discount,
            COALESCE(itm.items_net, 0) AS items_total_net_amount,
            itm.status_summary AS item_status_summary,
            wf."currentStage" AS workflow_stage,
            wf."collectedAt" AS collected_at,
            wf."dispatchedAt" AS dispatched_at,
            b."updatedAt" AS updated_at
          FROM bills b
          JOIN patients p ON p.id = b."patientId"
          LEFT JOIN (
            SELECT
              "billId",
              COALESCE(SUM(amount), 0) AS total_paid,
              STRING_AGG(DISTINCT "paymentMode", ', ' ORDER BY "paymentMode") AS payment_methods,
              COUNT(*) AS payment_count,
              MAX("createdAt") AS last_payment_at
            FROM payments
            GROUP BY "billId"
          ) pay ON pay."billId" = b.id
          LEFT JOIN (
            SELECT
              "billId",
              COUNT(*) AS item_count,
              COALESCE(SUM(discount), 0) AS items_discount,
              COALESCE(SUM("netAmount"), 0) AS items_net,
              STRING_AGG(DISTINCT status, ', ' ORDER BY status) AS status_summary
            FROM bill_items
            GROUP BY "billId"
          ) itm ON itm."billId" = b.id
          LEFT JOIN bill_workflow wf ON wf."billId" = b.id
          WHERE b."deletedAt" IS NULL
        `);
      });
      this.logger.log('bill_summary view ready');
    } catch (err: any) {
      this.logger.warn(`Could not create bill_summary view: ${err.message}`);
    }
  }

  /**
   * Query the bill_summary view with optional date filtering.
   */
  async findAll(startDate?: string, endDate?: string, status?: string) {
    let sql = 'SELECT * FROM bill_summary WHERE 1=1';
    const params: any[] = [];

    if (startDate) {
      sql += ' AND billed_at >= $1';
      params.push(new Date(startDate));
    }
    if (endDate) {
      const idx = params.length + 1;
      sql += ` AND billed_at <= $${idx}`;
      params.push(new Date(endDate));
    }
    if (status) {
      const idx = params.length + 1;
      sql += ` AND payment_status = $${idx}`;
      params.push(status);
    }

    sql += ' ORDER BY billed_at DESC';

    return this.prisma.$queryRawUnsafe(sql, ...params);
  }

  /**
   * Get export as a flat CSV string.
   */
  async exportCsv(
    startDate?: string,
    endDate?: string,
    status?: string,
  ): Promise<string> {
    const rows = (await this.findAll(startDate, endDate, status)) as Record<
      string,
      any
    >[];

    if (rows.length === 0) return 'No billing records found';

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
