import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSignatureDto } from './dto/create-signature.dto';
import { UpdateSignatureDto } from './dto/update-signature.dto';

@Injectable()
export class SignaturesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Get all signatures grouped by department */
  async findAllGrouped() {
    const signatures = await this.prisma.departmentSignature.findMany({
      include: { dept: { select: { id: true, name: true } } },
      orderBy: [{ departmentId: 'asc' }, { sortOrder: 'asc' }],
    });

    // Group by department
    const grouped: Record<string, { department: { id: string; name: string }; signatures: typeof signatures }> = {};
    for (const sig of signatures) {
      const deptKey = sig.departmentId;
      if (!grouped[deptKey]) {
        grouped[deptKey] = {
          department: { id: sig.dept.id, name: sig.dept.name },
          signatures: [],
        };
      }
      grouped[deptKey].signatures.push(sig);
    }
    return Object.values(grouped);
  }

  /** Get signatures for a specific department */
  async findByDepartment(departmentId: string) {
    return this.prisma.departmentSignature.findMany({
      where: { departmentId, isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
  }

  /** Get all signatures (flat list) */
  async findAll() {
    return this.prisma.departmentSignature.findMany({
      include: { dept: { select: { id: true, name: true } } },
      orderBy: [{ departmentId: 'asc' }, { sortOrder: 'asc' }],
    });
  }

  async findOne(id: string) {
    return this.prisma.departmentSignature.findUnique({
      where: { id },
      include: { dept: { select: { id: true, name: true } } },
    });
  }

  async create(dto: CreateSignatureDto) {
    const { departmentId, ...data } = dto;
    return this.prisma.departmentSignature.create({
      data: {
        ...data,
        dept: { connect: { id: departmentId } },
      },
      include: { dept: { select: { id: true, name: true } } },
    });
  }

  async update(id: string, dto: UpdateSignatureDto) {
    const { departmentId, ...data } = dto;
    const updateData: any = { ...data };
    if (departmentId) {
      updateData.dept = { connect: { id: departmentId } };
    }
    return this.prisma.departmentSignature.update({
      where: { id },
      data: updateData,
      include: { dept: { select: { id: true, name: true } } },
    });
  }

  async remove(id: string) {
    return this.prisma.departmentSignature.delete({ where: { id } });
  }
}
