import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAntibioticDto } from './dto/create-antibiotic.dto';
import { UpdateAntibioticDto } from './dto/update-antibiotic.dto';

@Injectable()
export class TestAntibioticsService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.testAntibiotic.findMany({ orderBy: { name: 'asc' } });
  }

  async create(dto: CreateAntibioticDto) {
    return this.prisma.testAntibiotic.create({ data: dto });
  }

  async update(id: string, dto: UpdateAntibioticDto) {
    return this.prisma.testAntibiotic.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    return this.prisma.testAntibiotic.delete({ where: { id } });
  }
}
