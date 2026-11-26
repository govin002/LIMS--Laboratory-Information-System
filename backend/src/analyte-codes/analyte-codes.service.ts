import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAnalyteCodeDto } from './dto/create-analyte-code.dto';
import { UpdateAnalyteCodeDto } from './dto/update-analyte-code.dto';

@Injectable()
export class AnalyteCodesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.analyteCode.findMany({
      orderBy: { code: 'asc' },
      include: { department: { select: { id: true, name: true } } },
    });
  }

  async findOne(id: string) {
    const code = await this.prisma.analyteCode.findUnique({
      where: { id },
      include: { department: { select: { id: true, name: true } } },
    });
    if (!code) throw new NotFoundException('Analyte code not found');
    return code;
  }

  async create(dto: CreateAnalyteCodeDto) {
    const existing = await this.prisma.analyteCode.findUnique({
      where: { code: dto.code },
    });
    if (existing) throw new ConflictException('Analyte code already exists');
    return this.prisma.analyteCode.create({
      data: dto,
      include: { department: { select: { id: true, name: true } } },
    });
  }

  async update(id: string, dto: UpdateAnalyteCodeDto) {
    await this.findOne(id);
    if (dto.code) {
      const existing = await this.prisma.analyteCode.findUnique({
        where: { code: dto.code },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException('Analyte code already exists');
      }
    }
    return this.prisma.analyteCode.update({
      where: { id },
      data: dto,
      include: { department: { select: { id: true, name: true } } },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.analyteCode.delete({ where: { id } });
  }
}
