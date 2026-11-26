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
  async generateNextPatientId() {
    const yearPrefix = new Date().getFullYear().toString().slice(-2);
    const latestPatient = await this.prisma.patient.findFirst({
      where: {
        patientId: {
          startsWith: yearPrefix,
        },
      },
      orderBy: {
        patientId: 'desc',
      },
    });

    if (!latestPatient) {
      return `${yearPrefix}100001`;
    }

    const currentIdStr = latestPatient.patientId || '';
    const numericPart = currentIdStr.slice(yearPrefix.length) || '100000';
    const latestId = parseInt(numericPart, 10);
    const nextId = (isNaN(latestId) ? 100000 : latestId + 1)
      .toString()
      .padStart(6, '0');
    return `${yearPrefix}${nextId}`;
  }

  async create(data: PatientInputData) {
    // Convert legacy refDoctor string to refDoctorId FK
    const {
      refDoctor,
      _userId,
      _ip,
      id,
      refDoctorId: initialRefDoctorId,
      ...restData
    } = data;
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

    let retries = 3;
    let currentPatientId = restData.patientId;
    while (retries > 0) {
      try {
        if (!currentPatientId) {
          currentPatientId = await this.generateNextPatientId();
        }
        const patient = await this.prisma.patient.upsert({
          where: { patientId: currentPatientId },
          update: { ...restData, refDoctorId } as Prisma.PatientUpdateInput,
          create: {
            ...restData,
            patientId: currentPatientId,
            refDoctorId,
          } as Prisma.PatientCreateInput,
        });
        // Log activity
        await this.auditLog
          .log(
            _userId || 'system',
            id ? 'PATIENT_UPDATED' : 'PATIENT_CREATED',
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
        // P2002 is Prisma error for unique constraint violation
        if (
          typeof err === 'object' &&
          err !== null &&
          'code' in err &&
          (err as { code?: string }).code === 'P2002' &&
          !id
        ) {
          retries--;
          if (retries === 0) {
            throw new Error(
              'Failed to create patient after multiple retries (patient ID collision)',
            );
          }
          currentPatientId = undefined;
          continue;
        }
        throw new Error(String(err));
      }
    }
    throw new Error(
      'Failed to create patient after multiple retries (patient ID collision)',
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
