import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTestCommentDto } from './dto/create-test-comment.dto';
import { UpdateTestCommentDto } from './dto/update-test-comment.dto';

@Injectable()
export class TestCommentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.testComment.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const comment = await this.prisma.testComment.findUnique({ where: { id } });
    if (!comment) throw new NotFoundException('Test comment not found');
    return comment;
  }

  async create(dto: CreateTestCommentDto) {
    return this.prisma.testComment.create({
      data: dto,
    });
  }

  async update(id: string, dto: UpdateTestCommentDto) {
    await this.findOne(id);
    return this.prisma.testComment.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.testComment.delete({ where: { id } });
  }
}
