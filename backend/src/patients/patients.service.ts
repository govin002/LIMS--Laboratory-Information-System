import { Injectable, NotFoundException } from '@nestjs/common';
import dayjs from 'dayjs';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class PatientsService {
  constructor(private prisma: PrismaService) {}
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
    const nextId = (isNaN(latestId) ? 100000 : latestId + 1).toString().padStart(6, '0');
    return `${yearPrefix}${nextId}`;
  }

  async create(data: any) {
    // Convert legacy refDoctor string to refDoctorId FK
    const { refDoctor, ...patientData } = data;
    let refDoctorId = patientData.refDoctorId || undefined;
    if (refDoctor && !refDoctorId) {
      const doctor = await this.prisma.doctor.findFirst({
        where: { name: { contains: refDoctor, mode: 'insensitive' } },
      });
      if (doctor) refDoctorId = doctor.id;
    }

    let retries = 3;
    while (retries > 0) {
      try {
        if (!patientData.patientId) {
          patientData.patientId = await this.generateNextPatientId();
        }
        return await this.prisma.patient.upsert({
          where: { patientId: patientData.patientId },
          update: { ...patientData, refDoctorId },
          create: { ...patientData, refDoctorId },
        });
      } catch (err: any) {
        // P2002 is Prisma error for unique constraint violation
        if (err.code === 'P2002' && !patientData.id && retries > 1) {
          console.warn(`Patient ID collision for ${patientData.patientId}, retrying...`);
          patientData.patientId = undefined as any; // Force regeneration
          retries--;
          continue;
        }
        console.error('Prisma Create/Upsert Error:', err);
        throw err;
      }
    }
    throw new Error('Failed to create patient after multiple retries (patient ID collision)');
  }

  async findAll(page = 1, limit = 100) {
    const skip = (page - 1) * limit;
    return this.prisma.patient.findMany({
      skip,
      take: limit,
      orderBy: { updatedAt: 'desc' },
    });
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

  async search(query: string, startDate?: string, endDate?: string) {
    const where: Prisma.PatientWhereInput = {};
    
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(dayjs(endDate).endOf('day').toISOString());
    }

    if (query) {
      where.OR = [
        { firstName: { contains: query, mode: 'insensitive' } },
        { lastName: { contains: query, mode: 'insensitive' } },
        { mobile: { contains: query } },
        { patientId: { contains: query } },
      ];
    }

    return this.prisma.patient.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  async update(id: string, data: any) {
    // Convert legacy refDoctor string to refDoctorId FK
    const { refDoctor, ...patientData } = data;
    let refDoctorId = patientData.refDoctorId || undefined;
    if (refDoctor && !refDoctorId) {
      const doctor = await this.prisma.doctor.findFirst({
        where: { name: { contains: refDoctor, mode: 'insensitive' } },
      });
      if (doctor) refDoctorId = doctor.id;
    }

    return this.prisma.patient.update({
      where: { id },
      data: { ...patientData, refDoctorId },
    });
  }
}
