import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ClientsService } from './clients.service';

const MOCK_CLIENT = {
  id: 'client-1',
  code: 'CLT-001',
  name: 'Test Lab Pvt Ltd',
  platform: 'self_hosted',
  isCloud: false,
  activeClients: 5,
  activeBills: 3,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('ClientsService', () => {
  let service: ClientsService;
  let prisma: Partial<PrismaService>;

  beforeEach(async () => {
    prisma = {
      client: {
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [ClientsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<ClientsService>(ClientsService);
  });

  it('getSuperadminSummary returns counts + active clients list', async () => {
    // Count calls arrive in this order: total, isActive=true, isCloud=true, isCloud=false.
    (prisma.client.count as jest.Mock)
      .mockResolvedValueOnce(2) // total
      .mockResolvedValueOnce(2) // active (isActive=true)
      .mockResolvedValueOnce(1) // cloud (isCloud=true)
      .mockResolvedValueOnce(1); // self-hosted (isCloud=false)
    (prisma.client.findMany as jest.Mock).mockResolvedValue([MOCK_CLIENT]);

    const summary = await service.getSuperadminSummary();

    expect(summary.totalClients).toBe(2);
    expect(summary.activeClients).toBe(2);
    expect(summary.cloudClients).toBe(1);
    expect(summary.selfHostedClients).toBe(1);
    expect(summary.clients).toEqual([MOCK_CLIENT]);
  });

  it('create throws ConflictException when a client with the same code exists', async () => {
    (prisma.client.findUnique as jest.Mock).mockResolvedValue(MOCK_CLIENT);
    await expect(
      service.create({ code: MOCK_CLIENT.code, name: 'X' } as any),
    ).rejects.toThrow(ConflictException);
  });

  it('create inserts a new client when code is unique', async () => {
    (prisma.client.findUnique as jest.Mock).mockResolvedValue(null);
    const created = { id: 'c-new', ...MOCK_CLIENT, code: 'CLT-NEW' } as any;
    (prisma.client.create as jest.Mock).mockResolvedValue(created);

    const result = await service.create({ code: 'CLT-NEW', name: 'New Lab', isActive: true } as any);
    expect(result.code).toBe('CLT-NEW');
    expect(prisma.client.create).toHaveBeenCalledWith({
      data: { code: 'CLT-NEW', name: 'New Lab', isActive: true },
    });
  });
});
