import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAnalyteMappingDto } from './dto/create-analyte-mapping.dto';
import { UpdateAnalyteMappingDto } from './dto/update-analyte-mapping.dto';

@Injectable()
export class AnalyteMappingsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.analyteMapping.findMany({
      orderBy: [{ analyzer: { name: 'asc' } }, { analyteCode: 'asc' }],
      include: {
        analyzer: {
          select: {
            id: true,
            code: true,
            name: true,
            department: { select: { name: true } },
          },
        },
        analyteCodeRef: {
          include: { department: { select: { id: true, name: true } } },
        },
      },
    });
  }

  async findByAnalyzer(analyzerId: string) {
    return this.prisma.analyteMapping.findMany({
      where: { analyzerId },
      orderBy: { analyteCode: 'asc' },
      include: {
        analyteCodeRef: {
          include: { department: { select: { id: true, name: true } } },
        },
      },
    });
  }

  async create(dto: CreateAnalyteMappingDto) {
    // Verify analyzer exists
    const analyzer = await this.prisma.analyzer.findUnique({
      where: { id: dto.analyzerId },
    });
    if (!analyzer) throw new NotFoundException('Analyzer not found');

    // Verify analyte code exists
    const analyteCode = await this.prisma.analyteCode.findUnique({
      where: { id: dto.analyteCodeId },
    });
    if (!analyteCode) throw new NotFoundException('Analyte code not found');

    // Check for duplicate
    const existing = await this.prisma.analyteMapping.findUnique({
      where: {
        analyzerId_analyteCode: {
          analyzerId: dto.analyzerId,
          analyteCode: dto.analyteCode,
        },
      },
    });
    if (existing)
      throw new ConflictException(
        'Mapping for this analyzer+code already exists',
      );

    return this.prisma.analyteMapping.create({
      data: {
        analyzerId: dto.analyzerId,
        analyteCode: dto.analyteCode,
        analyteCodeId: dto.analyteCodeId,
        isActive: dto.isActive ?? true,
      },
      include: {
        analyzer: { select: { id: true, code: true, name: true } },
        analyteCodeRef: {
          include: { department: { select: { id: true, name: true } } },
        },
      },
    });
  }

  async update(id: string, dto: UpdateAnalyteMappingDto) {
    const mapping = await this.prisma.analyteMapping.findUnique({
      where: { id },
    });
    if (!mapping) throw new NotFoundException('Analyte mapping not found');
    return this.prisma.analyteMapping.update({
      where: { id },
      data: dto,
      include: {
        analyzer: { select: { id: true, code: true, name: true } },
        analyteCodeRef: {
          include: { department: { select: { id: true, name: true } } },
        },
      },
    });
  }

  async remove(id: string) {
    const mapping = await this.prisma.analyteMapping.findUnique({
      where: { id },
    });
    if (!mapping) throw new NotFoundException('Analyte mapping not found');
    return this.prisma.analyteMapping.delete({ where: { id } });
  }

  /** Resolve an external analyzer+code to an internal analyte code */
  async resolve(analyzerId: string, analyteCode: string) {
    const mapping = await this.prisma.analyteMapping.findUnique({
      where: { analyzerId_analyteCode: { analyzerId, analyteCode } },
      include: { analyteCodeRef: true },
    });
    return mapping?.analyteCodeRef || null;
  }
}
