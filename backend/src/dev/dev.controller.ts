import { Controller, Post, Get, Query, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';

@ApiTags('Dev')
@Controller('dev')
export class DevController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private checkDev() {
    // Only allow in development mode or if explicitly enabled
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenException('This endpoint is disabled in production.');
    }
  }

  @Post('seed-master')
  @ApiOperation({
    summary: 'Seed master reference data',
    description: 'Populates departments, units, methods, sources, and sample tests. Disabled in production.',
  })
  async seedMaster() {
    this.checkDev();
    console.log('🌱 Seeding Master Data...');

    // 1. Departments
    const depts = [
      { code: 'HEM', name: 'Hematology', description: 'Blood related tests' },
      { code: 'BIO', name: 'Biochemistry', description: 'Chemical processes in living organisms' },
      { code: 'MIC', name: 'Microbiology', description: 'Study of microscopic organisms' },
    ];

    for (const d of depts) {
      await this.prisma.department.upsert({
        where: { name: d.name },
        update: {},
        create: { ...d },
      });
    }

    const hem = await this.prisma.department.findUnique({ where: { name: 'Hematology' } });
    const bio = await this.prisma.department.findUnique({ where: { name: 'Biochemistry' } });

    // 2. Units, Methods, Sources
    const units = ['mg/dL', 'g/dL', '%', 'cells/mcL'];
    const methods = ['ELISA', 'Automated Counter', 'Microscopy', 'Spectrophotometry'];
    const sources = ['In-house', 'Referral Lab A', 'Referral Lab B'];

    const unitRefs: Record<string, string> = {};
    for (const u of units) {
      const unit = await this.prisma.testUnit.upsert({ where: { name: u }, update: {}, create: { name: u } });
      unitRefs[unit.name] = unit.id;
    }
    const methodRefs: Record<string, string> = {};
    for (const m of methods) {
      const method = await this.prisma.testMethod.upsert({ where: { name: m }, update: {}, create: { name: m } });
      methodRefs[method.name] = method.id;
    }
    for (const s of sources) await this.prisma.testSource.upsert({ where: { name: s }, update: {}, create: { name: s } });

    // 3. Tests
    const tests = [
      {
        code: 'HEM001',
        name: 'Hemoglobin',
        department: 'Hematology',
        departmentId: hem?.id,
        price: 250,
        methodId: methodRefs['Automated Counter'],
        parameters: {
          create: [
            { name: 'Hb', unitId: unitRefs['g/dL'], inputType: 'numeric', referenceRange: '13.5 - 17.5', sortOrder: 1 }
          ]
        }
      },
      {
        code: 'BIO001',
        name: 'Blood Glucose (Fasting)',
        department: 'Biochemistry',
        departmentId: bio?.id,
        price: 150,
        methodId: methodRefs['Spectrophotometry'],
        parameters: {
          create: [
            { name: 'Glucose', unitId: unitRefs['mg/dL'], inputType: 'numeric', referenceRange: '70 - 100', sortOrder: 1 }
          ]
        }
      }
    ];

    for (const t of tests) {
      const { parameters, ...testData } = t;
      await this.prisma.laboratoryTest.upsert({
        where: { code: t.code },
        update: {},
        create: {
          ...testData,
          parameters: parameters
        }
      });
    }

    // 4. Department Signatures
    const deptSigData = [
      { dept: 'Biochemistry', label: 'Pathologist', name: 'Dr. Ram Thapa', designation: 'MD Pathologist', nmcNo: 'NMC-4521', qualification: 'MBBS, MD Pathology', sortOrder: 1 },
      { dept: 'Biochemistry', label: 'Lab Manager', name: 'Dr. Sita Rai', designation: 'PhD Biochemistry', nmcNo: 'NMC-3892', qualification: 'MSc, PhD Biochemistry', sortOrder: 2 },
      { dept: 'Hematology', label: 'Pathologist', name: 'Dr. Anil KC', designation: 'MD Hematology', nmcNo: 'NMC-5137', qualification: 'MBBS, MD Hematology', sortOrder: 1 },
      { dept: 'Hematology', label: 'Senior Tech', name: 'Mr. Prakash Sharma', designation: 'Senior Lab Technician', nmcNo: 'NMC-2218', qualification: 'BSc Medical Lab', sortOrder: 2 },
    ];
    for (const s of deptSigData) {
      const dept = await this.prisma.department.findUnique({ where: { name: s.dept } });
      if (!dept) continue;
      const existing = await this.prisma.departmentSignature.findFirst({
        where: { departmentId: dept.id, label: s.label },
      });
      if (!existing) {
        await this.prisma.departmentSignature.create({
          data: {
            departmentId: dept.id,
            label: s.label,
            name: s.name,
            designation: s.designation,
            nmcNo: s.nmcNo,
            qualification: s.qualification,
            sortOrder: s.sortOrder,
          },
        });
      }
    }

    return { message: 'Master data seeded successfully' };
  }

  @Post('seed-patients')
  @ApiOperation({
    summary: 'Seed sample patients',
    description: 'Populates the database with sample patients for development/testing. Disabled in production.',
  })
  async seedPatients() {
    this.checkDev();
    const patients = [
      {
        patientId: 'P-1001',
        firstName: 'John',
        lastName: 'Doe',
        age: 35,
        sex: 'Male',
        mobile: '9841234567',
        address: 'Kathmandu'
      },
      {
        patientId: 'P-1002',
        firstName: 'Jane',
        lastName: 'Smith',
        age: 28,
        sex: 'Female',
        mobile: '9847654321',
        address: 'Lalitpur'
      }
    ];

    for (const p of patients) {
      await this.prisma.patient.upsert({
        where: { patientId: p.patientId },
        update: {},
        create: p,
      });
    }

    return { message: 'Sample patients seeded successfully' };
  }

  @Post('reset-data')
  @ApiOperation({
    summary: 'Reset transactional data',
    description: 'Clears all test results, specimens, payments, bills, and patient records. Disabled in production.',
  })
  async resetData() {
    this.checkDev();
    // Delete in order to avoid FK violations (new schema order)
    await this.prisma.astResult.deleteMany({});
    await this.prisma.cultureFinding.deleteMany({});
    await this.prisma.testParameterResult.deleteMany({});
    await this.prisma.resultStatusHistory.deleteMany({});
    await this.prisma.testResult.deleteMany({});
    await this.prisma.specimen.deleteMany({});
    await this.prisma.payment.deleteMany({});
    await this.prisma.billItem.deleteMany({});
    await this.prisma.bill.deleteMany({});
    await this.prisma.patient.deleteMany({});
    
    return { message: 'All patient and transaction data cleared' };
  }

  @Get('explain/key-queries')
  @ApiOperation({
    summary: 'Run EXPLAIN ANALYZE on all key application queries',
    description: 'Runs all the critical application queries through EXPLAIN ANALYZE to verify index usage. Results show which indexes are being used and query execution times.',
  })
  async explainKeyQueries() {
    this.checkDev();

    const queries: { name: string; query: string }[] = [
      {
        name: 'Dashboard: Samples collected today',
        query: `SELECT COUNT(*) FROM "bill_items" WHERE "collectedAt" >= NOW() - INTERVAL '24 hours'`,
      },
      {
        name: 'Dashboard: Today revenue',
        query: `SELECT SUM("totalAmount") FROM "bills" WHERE "billedAt" >= NOW() - INTERVAL '24 hours'`,
      },
      {
        name: 'Dashboard: Pending reports',
        query: `SELECT COUNT(*) FROM "bill_items" WHERE "status" IN ('collected', 'result_entered')`,
      },
      {
        name: 'Patients: Recent registrations',
        query: `SELECT "id", "patientId", "firstName", "lastName" FROM "patients" ORDER BY "createdAt" DESC LIMIT 20`,
      },
      {
        name: 'Patients: Patient history bills',
        query: `SELECT "id", "billNo", "billedAt", "status" FROM "bills" WHERE "patientId" = '00000000-0000-0000-0000-000000000000' ORDER BY "billedAt" DESC`,
      },
      {
        name: 'Bills: Light mode list (paginated)',
        query: `SELECT "id", "billNo", "labNo", "patientId", "billedAt", "status" FROM "bills" ORDER BY "billedAt" DESC LIMIT 50 OFFSET 0`,
      },
      {
        name: 'Tests: Active catalog',
        query: `SELECT "id", "code", "name", "price" FROM "laboratory_tests" WHERE "isActive" = true ORDER BY "name" ASC`,
      },
      {
        name: 'Tests: Parameters for a test',
        query: `SELECT "id", "name", "referenceRange", "sortOrder" FROM "test_parameters" WHERE "testId" = '00000000-0000-0000-0000-000000000000' ORDER BY "sortOrder" ASC`,
      },
      {
        name: 'Staff: Active users',
        query: `SELECT "id", "name", "username" FROM "users" WHERE "isActive" = true ORDER BY "name" ASC`,
      },
      {
        name: 'Results: Status history for bill item',
        query: `SELECT "id", "fromStatus", "toStatus", "changedBy", "createdAt" FROM "result_status_history" WHERE "billItemId" = '00000000-0000-0000-0000-000000000000' ORDER BY "createdAt" ASC`,
      },
    ];

    const results: any[] = [];
    for (const { name, query } of queries) {
      try {
        const plan = await this.prisma.explainAnalyze(query);
        results.push({ name, query, plan, planText: plan.join('\n') });
      } catch (err: any) {
        results.push({ name, query, error: err.message });
      }
    }

    return { results };
  }

  @Get('index-stats')
  @ApiOperation({
    summary: 'Show index statistics',
    description: 'Returns index usage statistics from pg_stat_user_indexes to verify indexes are being used.',
  })
  async indexStats() {
    this.checkDev();
    const stats = await this.prisma.$queryRawUnsafe(`
      SELECT
        schemaname,
        tablename,
        indexname,
        idx_scan AS scans,
        idx_tup_read AS tuples_read,
        idx_tup_fetch AS tuples_fetched,
        pg_size_pretty(pg_relation_size(indexrelid)) AS size
      FROM pg_stat_user_indexes
      WHERE schemaname = 'public'
      ORDER BY idx_scan DESC
    `);
    return { stats };
  }

  @Get('explain')
  @ApiOperation({
    summary: 'Run EXPLAIN ANALYZE on a query',
    description: 'Runs EXPLAIN ANALYZE on a given SELECT query to verify index usage. Only available in development. Only SELECT queries are allowed for safety.',
  })
  @ApiQuery({ name: 'q', description: 'The SELECT query to analyze (without EXPLAIN ANALYZE prefix)', example: 'SELECT COUNT(*) FROM "bills" WHERE "billedAt" >= NOW() - INTERVAL \'24 hours\'', required: true })
  async runExplain(@Query('q') query: string) {
    this.checkDev();
    if (!query) {
      return { error: 'Query parameter "q" is required' };
    }
    const plan = await this.prisma.explainAnalyze(query);
    return {
      query,
      plan,
      planText: plan.join('\n'),
    };
  }
}
