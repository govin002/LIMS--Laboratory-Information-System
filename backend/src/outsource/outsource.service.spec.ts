import { Test, TestingModule } from '@nestjs/testing';
import { OutsourceService } from './outsource.service';
import { PrismaService } from '../prisma/prisma.service';

const mockPrismaService = {
  outsourceLab: {
    findMany: jest.fn(() => Promise.resolve([])),
    findUnique: jest.fn(() => Promise.resolve(null)),
    create: jest.fn((dto) => Promise.resolve({ id: 'lab-id', ...dto.data })),
    update: jest.fn((dto) =>
      Promise.resolve({ id: dto.where.id, ...dto.data }),
    ),
    delete: jest.fn((dto) => Promise.resolve({ id: dto.where.id })),
  },
  outsourceSample: {
    findMany: jest.fn(() => Promise.resolve([])),
    findUnique: jest.fn(() => Promise.resolve(null)),
    create: jest.fn((dto) => Promise.resolve({ id: 'sample-id', ...dto.data })),
    update: jest.fn((dto) =>
      Promise.resolve({ id: dto.where.id, ...dto.data }),
    ),
    delete: jest.fn((dto) => Promise.resolve({ id: dto.where.id })),
  },
};

describe('OutsourceService — sample list filters', () => {
  let service: OutsourceService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OutsourceService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<OutsourceService>(OutsourceService);
  });

  it('lists all samples when no filters are given', async () => {
    await service.findAllSamples();

    expect(mockPrismaService.outsourceSample.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: {} }),
    );
  });

  it('filters by status', async () => {
    await service.findAllSamples('SENT');

    expect(mockPrismaService.outsourceSample.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: 'SENT' } }),
    );
  });

  it('filters by client via the bill client or the patient client', async () => {
    await service.findAllSamples(undefined, 'client-1');

    expect(mockPrismaService.outsourceSample.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          billItem: {
            bill: {
              OR: [
                { clientId: 'client-1' },
                { patient: { clientId: 'client-1' } },
              ],
            },
          },
        },
      }),
    );
  });

  it('combines status and client filters', async () => {
    await service.findAllSamples('COMPLETED', 'client-1');

    expect(mockPrismaService.outsourceSample.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'COMPLETED',
          billItem: {
            bill: {
              OR: [
                { clientId: 'client-1' },
                { patient: { clientId: 'client-1' } },
              ],
            },
          },
        },
      }),
    );
  });
});
