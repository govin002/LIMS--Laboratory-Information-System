import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PatientTestDetailsService implements OnModuleInit {
  private readonly logger = new Logger(PatientTestDetailsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.ensureViewExists();
  }

  /**
   * Create or replace the patient_test_details PostgreSQL view on startup.
   * One row per ordered test (bill item) with patient, bill, specimen and
   * result/workflow status — the "patient test details" tracking report.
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
          IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'patient_test_details' AND relkind = 'v') THEN
            DROP VIEW patient_test_details;
          ELSIF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'patient_test_details' AND relkind IN ('r','p')) THEN
            DROP TABLE patient_test_details;
          END IF;
        END $$`);
        await tx.$executeRawUnsafe(`
          CREATE OR REPLACE VIEW patient_test_details AS
          SELECT
            bi.id AS bill_item_id,
            b.id AS bill_id,
            b."billNo" AS bill_no,
            b."labNo" AS lab_no,
            b."billedAt" AS billed_at,
            p.id AS patient_id,
            p."patientId" AS patient_code,
            concat_ws(' ', p.title, p."firstName", p."middleName", p."lastName") AS patient_name,
            p.age,
            p."ageUnit" AS age_unit,
            p.sex,
            p.mobile AS patient_mobile,
            doc.name AS ref_doctor_name,
            lt.id AS test_id,
            lt.code AS test_code,
            lt.name AS test_name,
            d.name AS department_name,
            bi.status AS item_status,
            s.id AS specimen_id,
            s.barcode AS specimen_barcode,
            s."specimenType" AS specimen_type,
            s.status::text AS specimen_status,
            s."collectedAt" AS collected_at,
            s."receivedAt" AS received_at,
            tr.id AS test_result_id,
            tr.status AS result_status,
            tr."performedBy" AS performed_by,
            tr."verifiedBy" AS verified_by,
            tr."verifiedAt" AS verified_at,
            tr."authorizedBy" AS authorized_by,
            tr."authorizedAt" AS authorized_at,
            tr."dispatchedBy" AS dispatched_by,
            tr."dispatchedAt" AS dispatched_at,
            tr."isRetest" AS is_retest,
            wf."currentStage" AS workflow_stage,
            (os.id IS NOT NULL) AS is_outsourced,
            ol.name AS outsource_lab_name,
            os.status::text AS outsource_status,
            d.id AS department_id
          FROM bill_items bi
          JOIN bills b ON b.id = bi."billId" AND b."deletedAt" IS NULL
          JOIN patients p ON p.id = b."patientId"
          JOIN laboratory_tests lt ON lt.id = bi."testId"
          LEFT JOIN departments d ON d.id = lt."departmentId"
          LEFT JOIN doctors doc ON doc.id = p."refDoctorId"
          LEFT JOIN specimens s ON s."billItemId" = bi.id
          -- current result per specimen (newest row, i.e. the retest if any)
          LEFT JOIN LATERAL (
            SELECT * FROM test_results t
            WHERE t."specimenId" = s.id
            ORDER BY t."createdAt" DESC
            LIMIT 1
          ) tr ON true
          LEFT JOIN bill_workflow wf ON wf."billId" = b.id
          -- latest outsource record only, so one row per bill item
          LEFT JOIN LATERAL (
            SELECT * FROM outsource_samples o
            WHERE o."billItemId" = bi.id
            ORDER BY o."sentAt" DESC NULLS LAST
            LIMIT 1
          ) os ON true
          LEFT JOIN outsource_labs ol ON ol.id = os."outsourceLabId"
        `);
      });
      this.logger.log('patient_test_details view ready');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `Could not create patient_test_details view: ${message}`,
      );
    }
  }

  /**
   * Query the patient_test_details view with optional filters.
   */
  async findAll(filters: {
    startDate?: string;
    endDate?: string;
    departmentId?: string;
    status?: string;
    patientId?: string;
    billId?: string;
    search?: string;
  }) {
    let sql = 'SELECT * FROM patient_test_details WHERE 1=1';
    const params: any[] = [];
    let paramIdx = 0;

    if (filters.startDate) {
      paramIdx++;
      sql += ` AND billed_at >= $${paramIdx}`;
      params.push(new Date(filters.startDate));
    }
    if (filters.endDate) {
      paramIdx++;
      sql += ` AND billed_at <= $${paramIdx}`;
      params.push(new Date(filters.endDate));
    }
    if (filters.departmentId) {
      paramIdx++;
      sql += ` AND department_id = $${paramIdx}`;
      params.push(filters.departmentId);
    }
    if (filters.status) {
      paramIdx++;
      sql += ` AND item_status = $${paramIdx}`;
      params.push(filters.status);
    }
    if (filters.patientId) {
      paramIdx++;
      sql += ` AND patient_id = $${paramIdx}`;
      params.push(filters.patientId);
    }
    if (filters.billId) {
      paramIdx++;
      sql += ` AND bill_id = $${paramIdx}`;
      params.push(filters.billId);
    }
    if (filters.search) {
      paramIdx++;
      sql += ` AND (patient_name ILIKE $${paramIdx} OR patient_code ILIKE $${paramIdx} OR bill_no ILIKE $${paramIdx} OR lab_no ILIKE $${paramIdx})`;
      params.push(`%${filters.search}%`);
    }

    sql += ' ORDER BY billed_at DESC, bill_no DESC';

    return this.prisma.$queryRawUnsafe(sql, ...(params as unknown[]));
  }

  /**
   * Flat CSV export of the filtered rows.
   */
  async exportCsv(filters: {
    startDate?: string;
    endDate?: string;
    departmentId?: string;
    status?: string;
    patientId?: string;
    billId?: string;
    search?: string;
  }): Promise<string> {
    const rows = (await this.findAll(filters)) as Array<
      Record<string, unknown>
    >;

    if (rows.length === 0) return 'No patient test details found';

    const headers = Object.keys(rows[0]);
    const csvLines = [headers.join(',')];

    for (const row of rows) {
      const values = headers.map((h) => {
        const val = row[h];
        if (val === null || val === undefined) return '';
        const str =
          typeof val === 'object'
            ? JSON.stringify(val)
            : String(val as string | number | boolean | Date);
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
