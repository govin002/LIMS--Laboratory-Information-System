import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrganismDto } from './dto/create-organism.dto';
import { UpdateOrganismDto } from './dto/update-organism.dto';

@Injectable()
export class TestOrganismsService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.testOrganism.findMany({ orderBy: { name: 'asc' } });
  }

  async create(dto: CreateOrganismDto) {
    return this.prisma.testOrganism.create({ data: dto });
  }

  async update(id: string, dto: UpdateOrganismDto) {
    return this.prisma.testOrganism.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    return this.prisma.testOrganism.delete({ where: { id } });
  }
}
