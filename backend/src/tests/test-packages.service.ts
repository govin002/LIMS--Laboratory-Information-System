import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTestPackageDto } from './dto/create-test-package.dto';
import { UpdateTestPackageDto } from './dto/update-test-package.dto';

@Injectable()
export class TestPackagesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.testPackage.findMany({
      include: {
        tests: {
          include: {
            test: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async create(dto: CreateTestPackageDto) {
    const { testIds = [], ...packageData } = dto;
    return this.prisma.testPackage.create({
      data: {
        ...packageData,
        tests: {
          create: testIds.map((testId: string) => ({
            testId,
          })),
        },
      },
    });
  }

  async update(id: string, dto: UpdateTestPackageDto) {
    const { testIds, ...packageData } = dto;
    
    // If testIds are provided, handle updating them
    if (testIds) {
      // First delete existing items
      await this.prisma.testPackageItem.deleteMany({
        where: { packageId: id },
      });
      
      return this.prisma.testPackage.update({
        where: { id },
        data: {
          ...packageData,
          tests: {
            create: testIds.map((testId: string) => ({
              testId,
            })),
          },
        },
      });
    }

    return this.prisma.testPackage.update({
      where: { id },
      data: packageData,
    });
  }

  async remove(id: string) {
    return this.prisma.testPackage.delete({ where: { id } });
  }
}
