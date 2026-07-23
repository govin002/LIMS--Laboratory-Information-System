import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMethodDto } from './dto/create-method.dto';
import { UpdateMethodDto } from './dto/update-method.dto';

@Injectable()
export class TestMethodsService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.testMethod.findMany({ orderBy: { name: 'asc' } });
  }

  async create(dto: CreateMethodDto) {
    return this.prisma.testMethod.create({ data: dto });
  }

  async update(id: string, dto: UpdateMethodDto) {
    return this.prisma.testMethod.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    return this.prisma.testMethod.delete({ where: { id } });
  }
}
