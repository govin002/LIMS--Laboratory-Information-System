import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUnitDto } from './dto/create-unit.dto';
import { UpdateUnitDto } from './dto/update-unit.dto';

@Injectable()
export class TestUnitsService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.testUnit.findMany({ orderBy: { name: 'asc' } });
  }

  async create(dto: CreateUnitDto) {
    return this.prisma.testUnit.create({ data: dto });
  }

  async update(id: string, dto: UpdateUnitDto) {
    return this.prisma.testUnit.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    return this.prisma.testUnit.delete({ where: { id } });
  }
}
