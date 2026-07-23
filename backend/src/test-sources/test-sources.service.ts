import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSourceDto } from './dto/create-source.dto';
import { UpdateSourceDto } from './dto/update-source.dto';

@Injectable()
export class TestSourcesService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.testSource.findMany({ orderBy: { name: 'asc' } });
  }

  async create(dto: CreateSourceDto) {
    return this.prisma.testSource.create({ data: dto });
  }

  async update(id: string, dto: UpdateSourceDto) {
    return this.prisma.testSource.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    return this.prisma.testSource.delete({ where: { id } });
  }
}
