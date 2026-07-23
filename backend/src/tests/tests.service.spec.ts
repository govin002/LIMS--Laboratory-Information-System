import { Test, TestingModule } from '@nestjs/testing';
import { TestsService } from './tests.service';
import { PrismaService } from '../prisma/prisma.service';

const mockPrismaService = {
  laboratoryTest: {
    count: jest.fn(() => Promise.resolve(5)),
    findMany: jest.fn(() => Promise.resolve([])),
    findUnique: jest.fn(() => Promise.resolve(null)),
    create: jest.fn((dto) => Promise.resolve({ id: 'test-id', ...dto.data })),
    update: jest.fn((dto) => Promise.resolve({ id: dto.where.id })),
    delete: jest.fn((dto) => Promise.resolve({ id: dto.where.id })),
    upsert: jest.fn((dto) => Promise.resolve({ id: 'upserted-id', ...dto.create })),
  },
  department: {
    upsert: jest.fn((dto) => Promise.resolve({ id: 'dept-id', ...dto.create })),
  },
  testUnit: {
    upsert: jest.fn((dto) => Promise.resolve({ id: 'unit-id', ...dto.create })),
  },
  testMethod: {
    upsert: jest.fn((dto) => Promise.resolve({ id: 'method-id', ...dto.create })),
  },
  testSource: {
    upsert: jest.fn((dto) => Promise.resolve({ id: 'source-id', ...dto.create })),
  },
  testOrganism: {
    upsert: jest.fn((dto) => Promise.resolve({ id: 'organism-id', ...dto.create })),
  },
  testAntibiotic: {
    upsert: jest.fn((dto) => Promise.resolve({ id: 'antibiotic-id', ...dto.create })),
  },
  testParameter: {
    findMany: jest.fn(() => Promise.resolve([])),
    create: jest.fn((dto) => Promise.resolve({ id: 'param-id', ...dto.data })),
    update: jest.fn((dto) => Promise.resolve({ id: dto.where.id })),
    delete: jest.fn((dto) => Promise.resolve({ id: dto.where.id })),
  },
};

describe('TestsService', () => {
  let service: TestsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TestsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<TestsService>(TestsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('findAll should return an array', async () => {
    expect(await service.findAll()).toEqual([]);
    expect(mockPrismaService.laboratoryTest.findMany).toHaveBeenCalled();
  });

  it('findActive should filter by isActive', async () => {
    await service.findActive();
    expect(mockPrismaService.laboratoryTest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isActive: true },
      }),
    );
  });

  it('create should delegate to prisma (strips department field — resolved later via FK)', async () => {
    const dto = { code: 'TEST001', name: 'Test', department: 'Bio', price: 100 };
    const result = await service.create(dto);
    expect(result.id).toBe('test-id');
    // The service strips `department` (text field) because the Prisma schema
    // uses `departmentId` (FK). The `department` text is resolved to a FK
    // elsewhere (e.g., in the create flow via upsert).
    expect(mockPrismaService.laboratoryTest.create).toHaveBeenCalledWith({
      data: { code: 'TEST001', name: 'Test', price: 100 },
    });
  });
});
