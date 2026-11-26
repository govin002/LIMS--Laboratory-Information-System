import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ResultsExportService implements OnModuleInit {
  private readonly logger = new Logger(ResultsExportService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.ensureViewExists();
  }

  /**
   * Create or replace the lab_result_export PostgreSQL view on startup.
   * This avoids the need for a manual migration file for database views.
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
          IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'lab_result_export' AND relkind = 'v') THEN
            DROP VIEW lab_result_export;
          ELSIF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'lab_result_export' AND relkind IN ('r','p')) THEN
            DROP TABLE lab_result_export;
          END IF;
        END $$`);
        await tx.$executeRawUnsafe(`
          CREATE OR REPLACE VIEW lab_result_export AS
          SELECT
            p.id AS patient_id,
            p."patientId" AS patient_code,
            CONCAT_WS(' ', p.title, p."firstName", p."middleName", p."lastName") AS patient_name,
            p.age, p."ageUnit" AS age_unit, p.sex,
            p.mobile AS patient_mobile, p.address AS patient_address,
            b.id AS bill_id, b."billNo" AS bill_no, b."labNo" AS lab_no, b."billedAt" AS billed_at,
            bi.id AS bill_item_id, lt.code AS test_code, lt.name AS test_name,
            d.name AS department_name,
            s.id AS specimen_id, s.barcode AS specimen_barcode,
            s."specimenType" AS specimen_type, s."collectedAt" AS collected_at,
            s."receivedAt" AS received_at,
            tr.id AS test_result_id, tr.status AS result_status,
            tr."performedBy" AS performed_by, tr."verifiedBy" AS verified_by,
            tr."verifiedAt" AS verified_at, tr."authorizedBy" AS authorized_by,
            tr."authorizedAt" AS authorized_at, tr."dispatchedBy" AS dispatched_by,
            tr."dispatchedAt" AS dispatched_at, tr.remarks AS result_remarks,
            tr."isRetest" AS is_retest, tr."parentResultId" AS parent_result_id,
            tr."createdAt" AS result_created_at,
            tpr.id AS parameter_result_id, tp.name AS parameter_name,
            tp.code AS analyte_code, tpr.value AS parameter_value,
            tpr."isAbnormal" AS is_abnormal, tpr.remarks AS parameter_remarks,
            tp."referenceRange" AS reference_range, tu.name AS unit_name
          FROM test_results tr
          JOIN specimens s ON s.id = tr."specimenId"
          JOIN bill_items bi ON bi.id = s."billItemId"
          JOIN bills b ON b.id = bi."billId"
          JOIN patients p ON p.id = b."patientId"
          JOIN laboratory_tests lt ON lt.id = bi."testId"
          LEFT JOIN departments d ON d.id = lt."departmentId"
          LEFT JOIN test_parameter_results tpr ON tpr."testResultId" = tr.id
          LEFT JOIN test_parameters tp ON tp.id = tpr."parameterId"
          LEFT JOIN test_units tu ON tu.id = tp."unitId"
          -- Statuses are stored lower-case. Export only the CURRENT result per
          -- specimen (the newest row, i.e. the retest when one exists), and
          -- never rows of soft-deleted bills.
          WHERE lower(tr.status) = 'dispatched'
            AND b."deletedAt" IS NULL
            AND NOT EXISTS (
              SELECT 1 FROM test_results newer
              WHERE newer."specimenId" = tr."specimenId"
                AND newer."createdAt" > tr."createdAt"
            )
        `);
      });
      this.logger.log('lab_result_export view ready');
    } catch (err: any) {
      this.logger.warn(
        `Could not create lab_result_export view: ${err.message}`,
      );
    }
  }

  /**
   * Query the lab_result_export view for all dispatched results.
   * Supports optional date range filtering.
   */
  async findAll(startDate?: string, endDate?: string) {
    // Prisma @@ignore model — use raw query against the view
    let sql = 'SELECT * FROM lab_result_export WHERE 1=1';
    const params: any[] = [];

    if (startDate) {
      sql += ' AND dispatched_at >= $1';
      params.push(new Date(startDate));
    }
    if (endDate) {
      sql +=
        params.length > 0
          ? ` AND dispatched_at <= $${params.length + 1}`
          : ' AND dispatched_at <= $1';
      params.push(new Date(endDate));
    }

    sql += ' ORDER BY dispatched_at DESC, patient_name ASC';

    return this.prisma.$queryRawUnsafe(sql, ...params);
  }

  /**
   * Get export as a flat CSV string
   */
  async exportCsv(startDate?: string, endDate?: string): Promise<string> {
    const rows = (await this.findAll(startDate, endDate)) as Record<
      string,
      any
    >[];

    if (rows.length === 0) return 'No results found';

    const headers = Object.keys(rows[0]);
    const csvLines = [headers.join(',')];

    for (const row of rows) {
      const values = headers.map((h) => {
        const val = row[h];
        if (val === null || val === undefined) return '';
        const str = String(val);
        // Escape quotes and wrap in quotes if contains comma or newline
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
