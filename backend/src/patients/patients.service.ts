import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import dayjs from 'dayjs';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreatePatientDto } from './dto/create-patient.dto';

type PatientInputData = CreatePatientDto &
  Partial<{
    _userId: string;
    _ip: string;
    id: number;
    version: number;
    refDoctorId: string;
  }>;

@Injectable()
export class PatientsService {
  constructor(
    private prisma: PrismaService,
    private auditLog: AuditLogsService,
  ) {}
  /**
   * Atomically reserve the next patient ID ('YY' + 6 digits).
   *
   * Uses a single INSERT ... ON CONFLICT DO UPDATE on the counters table, so
   * concurrent registrations always get distinct numbers (row-level lock on
   * the counter row). On first use in a year the counter is seeded from the
   * highest existing ID for that year, so it continues the old MAX+1 series.
   */
  async generateNextPatientId(
    client: Pick<Prisma.TransactionClient, '$queryRaw'> = this.prisma,
  ): Promise<string> {
    const yearPrefix = new Date().getFullYear().toString().slice(-2);
    const counterId = `patient_${yearPrefix}`;
    const pattern = `^${yearPrefix}[0-9]{6}$`;
    const rows = await client.$queryRaw<{ value: number }[]>`
      INSERT INTO "counters" ("id", "value")
      VALUES (
        ${counterId},
        COALESCE(
          (SELECT MAX(substring("patientId" FROM 3)::int)
             FROM "patients" WHERE "patientId" ~ ${pattern}),
          100000
        ) + 1
      )
      ON CONFLICT ("id") DO UPDATE SET "value" = "counters"."value" + 1
      RETURNING "value"`;
    const next = Number(rows[0].value);
    return `${yearPrefix}${next.toString().padStart(6, '0')}`;
  }

  async create(data: PatientInputData) {
    // Convert legacy refDoctor string to refDoctorId FK
    const {
      refDoctor,
      _userId,
      _ip,
      // Never trust client-controlled identity / bookkeeping fields on create.
      id: _ignoredId,
      version: _ignoredVersion,
      refDoctorId: initialRefDoctorId,
      ...restData
    } = data;
    void _ignoredId;
    void _ignoredVersion;
    const unsafe = restData as Record<string, unknown>;
    delete unsafe.createdAt;
    delete unsafe.updatedAt;

    let refDoctorId = initialRefDoctorId || undefined;
    if (refDoctor && !refDoctorId) {
      const doctor = await this.prisma.doctor.findFirst({
        where: { name: { contains: refDoctor, mode: 'insensitive' } },
      });
      if (doctor) refDoctorId = doctor.id;
    }

    // Ensure dobBS is stored if provided
    if (restData.dobBS === '') {
      delete restData.dobBS;
    }

    const requestedPatientId = restData.patientId || undefined;
    // Always INSERT (never upsert): an upsert on a colliding ID would silently
    // overwrite another patient's demographics. Updates go through PATCH.
    // A generated ID can only collide if someone created that exact ID by
    // hand, so a couple of retries with a fresh counter value is enough.
    for (let attempt = 1; attempt <= 5; attempt++) {
      const patientId =
        requestedPatientId ?? (await this.generateNextPatientId());
      try {
        const patient = await this.prisma.patient.create({
          data: {
            ...restData,
            patientId,
            refDoctorId,
          } as Prisma.PatientUncheckedCreateInput,
        });
        await this.auditLog
          .log(
            _userId || 'system',
            'PATIENT_CREATED',
            'patient',
            patient.id,
            {
              patientId: patient.patientId,
              name: `${patient.firstName} ${patient.lastName}`,
            },
            _ip,
          )
          .catch(() => {});
        return patient;
      } catch (err: unknown) {
        const isUniqueViolation =
          typeof err === 'object' &&
          err !== null &&
          (err as { code?: string }).code === 'P2002';
        if (!isUniqueViolation) throw err;
        if (requestedPatientId) {
          throw new ConflictException(
            `Patient ID ${requestedPatientId} already exists`,
          );
        }
        // generated ID taken by a manually-entered one: draw the next number
      }
    }
    throw new ConflictException(
      'Could not allocate a unique patient ID, please retry',
    );
  }

  async findAll(
    page = 1,
    limit = 100,
    startDate?: string,
    endDate?: string,
    clientId?: string,
  ) {
    const skip = (page - 1) * limit;
    const where: Prisma.PatientWhereInput = {};
    // Optional registration-date range filter (e.g. "only today's patients")
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate)
        where.createdAt.gte = dayjs(startDate).startOf('day').toDate();
      if (endDate) where.createdAt.lte = dayjs(endDate).endOf('day').toDate();
    }
    // Optional referring-client filter
    if (clientId) {
      where.clientId = clientId;
    }
    const [data, total] = await Promise.all([
      this.prisma.patient.findMany({
        where,
        skip,
        take: limit,
        orderBy: { updatedAt: 'desc' },
        include: {
          client: { select: { id: true, name: true, code: true } },
        },
      }),
      this.prisma.patient.count({ where }),
    ]);
    return { data, total };
  }

  async findOne(id: string) {
    const patient = await this.prisma.patient.findUnique({
      where: { id },
      include: {
        bills: {
          include: {
            items: {
              include: {
                test: true,
                specimen: {
                  include: {
                    testResults: {
                      include: {
                        parameterResults: {
                          include: { parameter: true },
                          orderBy: { parameter: { sortOrder: 'asc' } },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          orderBy: { billedAt: 'desc' },
        },
      },
    });
    if (!patient) {
      throw new NotFoundException(`Patient with ID ${id} not found`);
    }
    return patient;
  }

  async findByPatientId(patientId: string) {
    const patient = await this.prisma.patient.findUnique({
      where: { patientId },
    });
    if (!patient) {
      throw new NotFoundException(`Patient with Code ${patientId} not found`);
    }
    return patient;
  }

  async search(
    query: string,
    startDate?: string,
    endDate?: string,
    searchBy?: string,
    clientId?: string,
  ) {
    const where: Prisma.PatientWhereInput = {};

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate)
        where.createdAt.gte = dayjs(startDate).startOf('day').toDate();
      if (endDate) where.createdAt.lte = dayjs(endDate).endOf('day').toDate();
    }

    // Optional referring-client filter
    if (clientId) {
      where.clientId = clientId;
    }

    // No query → apply date filter only
    if (!query) {
      return this.prisma.patient.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: {
          client: { select: { id: true, name: true, code: true } },
        },
      });
    }

    switch (searchBy) {
      case 'pid':
        where.patientId = { contains: query, mode: 'insensitive' };
        break;

      case 'name':
        where.OR = [
          { firstName: { contains: query, mode: 'insensitive' } },
          { lastName: { contains: query, mode: 'insensitive' } },
        ];
        break;

      case 'billNo': {
        // Find bills matching the billNo and return their patients
        const bills = await this.prisma.bill.findMany({
          where: { billNo: { contains: query, mode: 'insensitive' } },
          select: { patientId: true },
          take: 20,
        });
        const patientIds = [...new Set(bills.map((b) => b.patientId))];
        if (patientIds.length === 0) return [];
        where.id = { in: patientIds };
        break;
      }

      case 'labNo': {
        // Find bills matching the labNo and return their patients
        const bills = await this.prisma.bill.findMany({
          where: { labNo: { contains: query, mode: 'insensitive' } },
          select: { patientId: true },
          take: 20,
        });
        const patientIds = [...new Set(bills.map((b) => b.patientId))];
        if (patientIds.length === 0) return [];
        where.id = { in: patientIds };
        break;
      }

      default:
        // Fallback: search name, mobile, patientId
        where.OR = [
          { firstName: { contains: query, mode: 'insensitive' } },
          { lastName: { contains: query, mode: 'insensitive' } },
          { mobile: { contains: query } },
          { patientId: { contains: query } },
        ];
        break;
    }

    return this.prisma.patient.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        client: { select: { id: true, name: true, code: true } },
      },
    });
  }

  async update(id: string, data: PatientInputData) {
    // Convert legacy refDoctor string to refDoctorId FK
    const {
      refDoctor,
      _userId,
      _ip,
      refDoctorId: initialRefDoctorId,
      version,
      ...restData
    } = data;
    // Identity / bookkeeping columns are never client-writable.
    const unsafe = restData as Record<string, unknown>;
    delete unsafe.id;
    delete unsafe.patientId;
    delete unsafe.createdAt;
    delete unsafe.updatedAt;
    // Ensure dobBS is stored if provided
    if (restData.dobBS === '') {
      delete restData.dobBS;
    }
    let refDoctorId = initialRefDoctorId || undefined;
    if (refDoctor && !refDoctorId) {
      const doctor = await this.prisma.doctor.findFirst({
        where: { name: { contains: refDoctor, mode: 'insensitive' } },
      });
      if (doctor) refDoctorId = doctor.id;
    }

    // ── Optimistic locking ─────────────────────────────────────────
    // The client sends back the `version` it read. The update only applies
    // when the DB row still has that version; otherwise someone else saved
    // in between and we surface a 409 instead of silently overwriting.
    // (Prisma 5 cannot filter non-unique fields in WhereUniqueInput, so we
    // use updateMany + count and re-read the row afterwards.)
    const expectedVersion: number | undefined =
      typeof version === 'number' ? version : undefined;

    const result = await this.prisma.patient.updateMany({
      where:
        expectedVersion !== undefined
          ? { id, version: expectedVersion }
          : { id },
      data: {
        ...restData,
        refDoctorId,
        version: { increment: 1 },
      } as Prisma.PatientUpdateManyMutationInput,
    });

    if (result.count === 0) {
      const exists = await this.prisma.patient.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!exists)
        throw new NotFoundException(`Patient with ID ${id} not found`);
      throw new ConflictException(
        'This patient was just modified by someone else. Reload the record and try again.',
      );
    }

    const patient = await this.prisma.patient.findUnique({ where: { id } });
    // Log activity
    await this.auditLog
      .log(
        _userId || 'system',
        'PATIENT_UPDATED',
        'patient',
        patient!.id,
        {
          patientId: patient!.patientId,
          name: `${patient!.firstName} ${patient!.lastName}`,
        },
        _ip,
      )
      .catch(() => {});
    return patient;
  }
}
