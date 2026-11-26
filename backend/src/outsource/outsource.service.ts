import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OutsourceStatus } from '@prisma/client';
import { CreateOutsourceSampleDto } from './dto/create-outsource-sample.dto';
import { UpdateOutsourceSampleDto } from './dto/update-outsource-sample.dto';
import { CreateOutsourceLabDto } from './dto/create-outsource-lab.dto';
import { UpdateOutsourceLabDto } from './dto/update-outsource-lab.dto';

@Injectable()
export class OutsourceService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Labs ───────────────────────────────────────────────

  async findAllLabs() {
    return this.prisma.outsourceLab.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async createLab(dto: CreateOutsourceLabDto) {
    return this.prisma.outsourceLab.create({ data: dto });
  }

  async updateLab(id: string, dto: UpdateOutsourceLabDto) {
    await this.findLabOrThrow(id);
    return this.prisma.outsourceLab.update({ where: { id }, data: dto });
  }

  async removeLab(id: string) {
    await this.findLabOrThrow(id);
    return this.prisma.outsourceLab.delete({ where: { id } });
  }

  private async findLabOrThrow(id: string) {
    const lab = await this.prisma.outsourceLab.findUnique({ where: { id } });
    if (!lab) throw new NotFoundException('Outsource lab not found');
    return lab;
  }

  // ─── Samples ────────────────────────────────────────────

  async findAllSamples(status?: string) {
    const where: any = {};
    if (status) where.status = status;
    return this.prisma.outsourceSample.findMany({
      where,
      include: {
        outsourceLab: { select: { id: true, name: true, code: true } },
        billItem: {
          include: {
            test: { select: { id: true, name: true, code: true } },
            bill: { select: { billNo: true, patientId: true } },
          },
        },
      },
      orderBy: { sentAt: 'desc' },
    });
  }

  async findOneSample(id: string) {
    const sample = await this.prisma.outsourceSample.findUnique({
      where: { id },
      include: {
        outsourceLab: { select: { id: true, name: true, code: true } },
        billItem: {
          include: {
            test: { select: { id: true, name: true, code: true } },
            bill: {
              include: {
                patient: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    patientId: true,
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!sample) throw new NotFoundException('Outsource sample not found');
    return sample;
  }

  async createSample(dto: CreateOutsourceSampleDto) {
    const { billItemId, outsourceLabId, ...data } = dto;
    return this.prisma.outsourceSample.create({
      data: {
        ...data,
        status: data.status as OutsourceStatus,
        billItem: { connect: { id: billItemId } },
        outsourceLab: { connect: { id: outsourceLabId } },
      },
      include: {
        outsourceLab: { select: { id: true, name: true } },
      },
    });
  }

  async updateSample(id: string, dto: UpdateOutsourceSampleDto) {
    const existing = await this.prisma.outsourceSample.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Outsource sample not found');

    const { billItemId, outsourceLabId, ...data } = dto;
    const updateData: any = { ...data };
    if (billItemId) updateData.billItem = { connect: { id: billItemId } };
    if (outsourceLabId)
      updateData.outsourceLab = { connect: { id: outsourceLabId } };

    return this.prisma.outsourceSample.update({
      where: { id },
      data: updateData,
      include: { outsourceLab: { select: { id: true, name: true } } },
    });
  }

  async removeSample(id: string) {
    const existing = await this.prisma.outsourceSample.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Outsource sample not found');
    return this.prisma.outsourceSample.delete({ where: { id } });
  }
}
