import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';
import type { Prisma } from '@prisma/client';

@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.client.findMany({
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Superadmin summary: total clients, active clients, and how many are
   * deployed on our cloud (SaaS) vs self-hosted on the client's own server.
   * This is the control-panel overview a main-site admin sees at a glance.
   */
  async getSuperadminSummary() {
    // Count in parallel for speed (O(1) queries). Casts avoid the stale
    // generated `ClientWhereInput` types that don't yet include our new columns.
    const [total, active, cloud, selfHosted] = await Promise.all([
      this.prisma.client.count(),
      this.prisma.client.count({ where: { isActive: true } as any }),
      this.prisma.client.count({ where: { isCloud: true } as any }),
      this.prisma.client.count({ where: { isCloud: false } as any }),
    ]);

    // Per-client open-bill counts (for the active clients list).
    // NOTE: our local `ClientWhereInput`/`ClientSelect<>` types are stale (they were
    // generated before we added platform/isCloud/activeClients/activeBills).
    // Cast to any so the new fields compile while Prisma's generator refreshes.
    // Cast to any — generated ClientSelect<> doesn't include our new fields (platform/isCloud) yet.
    const clients = await this.prisma.client.findMany({
      where: { isActive: true } as any,
      select: {
        id: true,
        code: true,
        name: true,
        platform: true,
        isCloud: true,
        activeBills: true,
      } as any,
      orderBy: { name: 'asc' },
    });

    return {
      totalClients: total,
      activeClients: active,
      cloudClients: cloud,
      selfHostedClients: selfHosted,
      clients,
    };
  }

  async findOne(id: string) {
    const client = await this.prisma.client.findUnique({ where: { id } });
    if (!client) throw new NotFoundException('Client not found');
    return client;
  }

  async create(dto: CreateClientDto) {
    const existing = await this.prisma.client.findUnique({
      where: { code: dto.code },
    });
    if (existing) throw new ConflictException('Client code already exists');
    return this.prisma.client.create({ data: dto });
  }

  async update(id: string, dto: UpdateClientDto) {
    await this.findOne(id);
    return this.prisma.client.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.client.delete({ where: { id } });
  }
}
