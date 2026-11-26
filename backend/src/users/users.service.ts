import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.user.findMany({
      include: {
        userRoles: {
          include: { role: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        userRoles: {
          include: { role: true },
        },
      },
    });
    if (!user) throw new NotFoundException(`User with ID ${id} not found`);
    return user;
  }

  async create(dto: CreateUserDto) {
    const { password, roleIds, ...rest } = dto;

    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: rest.email }, { username: rest.username }] },
    });
    if (existing)
      throw new BadRequestException('Username or Email already in use');

    const hashedPassword = await bcrypt.hash(password || 'Staff@123', 10);

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          ...rest,
          password: hashedPassword,
        },
      });

      if (roleIds && roleIds.length > 0) {
        await tx.userRole.createMany({
          data: roleIds.map((roleId: string) => ({
            userId: user.id,
            roleId,
          })),
        });
      }

      return user;
    });
  }

  async update(id: string, dto: UpdateUserDto) {
    const { password, roleIds, ...rest } = dto;

    const updateData: any = { ...rest };
    if (password) {
      updateData.password = await bcrypt.hash(password, 10);
    }

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: updateData,
      });

      if (roleIds) {
        await tx.userRole.deleteMany({ where: { userId: id } });
        if (roleIds.length > 0) {
          await tx.userRole.createMany({
            data: roleIds.map((roleId: string) => ({
              userId: id,
              roleId,
            })),
          });
        }
      }

      return user;
    });
  }

  // ── Profile fields (designation, nmcNo, qualification, signatureImage) ──

  async updateProfile(
    id: string,
    dto: {
      designation?: string;
      nmcNo?: string;
      qualification?: string;
      signatureImage?: string;
    },
  ) {
    const user = await this.findOne(id);
    return this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.designation !== undefined
          ? { designation: dto.designation }
          : {}),
        ...(dto.nmcNo !== undefined ? { nmcNo: dto.nmcNo } : {}),
        ...(dto.qualification !== undefined
          ? { qualification: dto.qualification }
          : {}),
        ...(dto.signatureImage !== undefined
          ? { signatureImage: dto.signatureImage }
          : {}),
      },
    });
  }

  async remove(id: string) {
    // Check if it's the last admin or something? For now, just delete
    return this.prisma.user.delete({ where: { id } });
  }
}
