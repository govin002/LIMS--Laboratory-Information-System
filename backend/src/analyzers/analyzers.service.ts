import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAnalyzerDto } from './dto/create-analyzer.dto';
import { UpdateAnalyzerDto } from './dto/update-analyzer.dto';

@Injectable()
export class AnalyzersService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Analyzer CRUD ───────────────────────────────────────────

  async findAll() {
    return this.prisma.analyzer.findMany({
      orderBy: { name: 'asc' },
      include: {
        department: true,
        _count: { select: { analyteMappings: true } },
      },
    });
  }

  async findOne(id: string) {
    const analyzer = await this.prisma.analyzer.findUnique({
      where: { id },
      include: {
        department: true,
        analyteMappings: {
          include: {
            analyteCodeRef: {
              include: { department: { select: { id: true, name: true } } },
            },
          },
          orderBy: { analyteCode: 'asc' },
        },
      },
    });
    if (!analyzer) throw new NotFoundException('Analyzer not found');
    return analyzer;
  }

  async create(dto: CreateAnalyzerDto) {
    const existing = await this.prisma.analyzer.findUnique({
      where: { code: dto.code },
    });
    if (existing) throw new ConflictException('Analyzer code already exists');
    return this.prisma.analyzer.create({ data: dto });
  }

  async update(id: string, dto: UpdateAnalyzerDto) {
    await this.findOne(id);
    return this.prisma.analyzer.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.analyzer.delete({ where: { id } });
  }

  // ── Analyte Mapping Management (moved to dedicated module) ----

  // ── Analyte Mapping Management (moved to dedicated module) ----
}
