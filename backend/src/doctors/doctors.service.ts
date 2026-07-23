import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDoctorDto } from './dto/create-doctor.dto';
import { UpdateDoctorDto } from './dto/update-doctor.dto';

@Injectable()
export class DoctorsService implements OnModuleInit {
  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    // Seed initial doctors only in development
    if (process.env.NODE_ENV === 'production') return;
    const count = await this.prisma.doctor.count();
    if (count === 0) {
      console.log('🌱 Seeding initial doctors...');
      await this.seedDoctors();
    }
  }

  async findAll() {
    return this.prisma.doctor.findMany({
      orderBy: { name: 'asc' },
      include: { reportTemplate: true },
    });
  }

  async findOne(id: string) {
    return this.prisma.doctor.findUnique({
      where: { id },
      include: { reportTemplate: true },
    });
  }

  async create(dto: CreateDoctorDto) {
    const { reportTemplateId, ...data } = dto;
    return this.prisma.doctor.create({
      data: {
        ...data,
        ...(reportTemplateId ? { reportTemplate: { connect: { id: reportTemplateId } } } : {}),
      },
      include: { reportTemplate: true },
    });
  }

  async update(id: string, dto: UpdateDoctorDto) {
    const { reportTemplateId, ...data } = dto;
    return this.prisma.doctor.update({
      where: { id },
      data: {
        ...data,
        ...(reportTemplateId !== undefined
          ? (reportTemplateId ? { reportTemplate: { connect: { id: reportTemplateId } } } : { reportTemplate: { disconnect: true } })
          : {}),
      },
      include: { reportTemplate: true },
    });
  }

  async remove(id: string) {
    return this.prisma.doctor.delete({ where: { id } });
  }

  async seedDoctors() {
    const initialDoctors = [
      { name: 'Dr. Rajesh Sharma', specialization: 'Pathologist' },
      { name: 'Dr. Anita Gurung', specialization: 'Radiologist' },
      { name: 'Dr. Bikash Thapa', specialization: 'Cardiologist' },
      { name: 'Dr. Sunita Rai', specialization: 'Endocrinologist' },
      { name: 'Dr. Prakash KC', specialization: 'General Physician' },
    ];

    for (const doc of initialDoctors) {
      await this.prisma.doctor.create({ data: doc });
    }
  }
}
