import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { OutsourceService } from './outsource.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OutsourceService', () => {
  let service: OutsourceService;

  const lab = { id: 'lab-1', code: 'EXT01', name: 'City Reference Lab' };

  const sample = {
    id: 'sample-1',
    billItemId: 'item-1',
    outsourceLabId: 'lab-1',
    testName: 'Vitamin D',
    sentBy: 'Tech A',
    status: 'SENT',
    sentAt: new Date('2026-09-27T10:00:00Z'),
    outsourceLab: { id: 'lab-1', name: 'City Reference Lab' },
  };

  const prisma = {
    outsourceLab: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    outsourceSample: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OutsourceService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<OutsourceService>(OutsourceService);
    jest.clearAllMocks();
  });

  // ─── Labs ───────────────────────────────────────────────

  describe('findAllLabs', () => {
    it('returns labs ordered by name', async () => {
      prisma.outsourceLab.findMany.mockResolvedValue([lab]);
      const out = await service.findAllLabs();
      expect(out).toEqual([lab]);
      expect(prisma.outsourceLab.findMany).toHaveBeenCalledWith({
        orderBy: { name: 'asc' },
      });
    });
  });

  describe('createLab', () => {
    it('creates a lab with the dto payload', async () => {
      const dto = { code: 'EXT01', name: 'City Reference Lab' };
      prisma.outsourceLab.create.mockResolvedValue(lab);
      const out = await service.createLab(dto as any);
      expect(out).toEqual(lab);
      expect(prisma.outsourceLab.create).toHaveBeenCalledWith({ data: dto });
    });
  });

  describe('updateLab', () => {
    it('updates when the lab exists', async () => {
      prisma.outsourceLab.findUnique.mockResolvedValue(lab);
      prisma.outsourceLab.update.mockResolvedValue({
        ...lab,
        name: 'Renamed Lab',
      });
      const out = await service.updateLab('lab-1', {
        name: 'Renamed Lab',
      } as any);
      expect(out.name).toBe('Renamed Lab');
      expect(prisma.outsourceLab.update).toHaveBeenCalledWith({
        where: { id: 'lab-1' },
        data: { name: 'Renamed Lab' },
      });
    });

    it('throws NotFound when the lab does not exist', async () => {
      prisma.outsourceLab.findUnique.mockResolvedValue(null);
      await expect(
        service.updateLab('missing', { name: 'x' } as any),
      ).rejects.toThrow(new NotFoundException('Outsource lab not found'));
      expect(prisma.outsourceLab.update).not.toHaveBeenCalled();
    });
  });

  describe('removeLab', () => {
    it('deletes when the lab exists', async () => {
      prisma.outsourceLab.findUnique.mockResolvedValue(lab);
      prisma.outsourceLab.delete.mockResolvedValue(lab);
      const out = await service.removeLab('lab-1');
      expect(out).toEqual(lab);
      expect(prisma.outsourceLab.delete).toHaveBeenCalledWith({
        where: { id: 'lab-1' },
      });
    });

    it('throws NotFound when the lab does not exist', async () => {
      prisma.outsourceLab.findUnique.mockResolvedValue(null);
      await expect(service.removeLab('missing')).rejects.toThrow(
        new NotFoundException('Outsource lab not found'),
      );
      expect(prisma.outsourceLab.delete).not.toHaveBeenCalled();
    });
  });

  // ─── Samples ────────────────────────────────────────────

  describe('findAllSamples', () => {
    it('lists samples with lab + billItem includes, newest first', async () => {
      prisma.outsourceSample.findMany.mockResolvedValue([sample]);
      const out = await service.findAllSamples();
      expect(out).toEqual([sample]);
      expect(prisma.outsourceSample.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {},
          orderBy: { sentAt: 'desc' },
        }),
      );
      const arg = prisma.outsourceSample.findMany.mock.calls[0][0];
      expect(arg.include.outsourceLab.select).toBeDefined();
      expect(arg.include.billItem.include).toBeDefined();
    });

    it('filters by status when provided', async () => {
      prisma.outsourceSample.findMany.mockResolvedValue([sample]);
      await service.findAllSamples('SENT');
      expect(prisma.outsourceSample.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: 'SENT' } }),
      );
    });
  });

  describe('findOneSample', () => {
    it('returns the sample with patient info included', async () => {
      prisma.outsourceSample.findUnique.mockResolvedValue(sample);
      const out = await service.findOneSample('sample-1');
      expect(out).toEqual(sample);
      const arg = prisma.outsourceSample.findUnique.mock.calls[0][0];
      expect(arg.where).toEqual({ id: 'sample-1' });
      // include shape: billItem → bill → patient
      expect(
        arg.include.billItem.include.bill.include.patient.select,
      ).toBeDefined();
      expect(arg.include.outsourceLab.select).toBeDefined();
    });

    it('throws NotFound when missing', async () => {
      prisma.outsourceSample.findUnique.mockResolvedValue(null);
      await expect(service.findOneSample('missing')).rejects.toThrow(
        new NotFoundException('Outsource sample not found'),
      );
    });
  });

  describe('createSample', () => {
    it('connects billItem and outsourceLab relations from the dto', async () => {
      const dto = {
        billItemId: 'item-1',
        outsourceLabId: 'lab-1',
        testName: 'Vitamin D',
        sentBy: 'Tech A',
      };
      prisma.outsourceSample.create.mockResolvedValue(sample);
      const out = await service.createSample(dto as any);
      expect(out).toEqual(sample);
      expect(prisma.outsourceSample.create).toHaveBeenCalledWith({
        data: {
          testName: 'Vitamin D',
          sentBy: 'Tech A',
          status: undefined,
          billItem: { connect: { id: 'item-1' } },
          outsourceLab: { connect: { id: 'lab-1' } },
        },
        include: { outsourceLab: { select: { id: true, name: true } } },
      });
    });
  });

  describe('updateSample', () => {
    it('reconnects relations only when new ids are provided', async () => {
      prisma.outsourceSample.findUnique.mockResolvedValue(sample);
      prisma.outsourceSample.update.mockResolvedValue(sample);
      await service.updateSample('sample-1', { resultValue: 'Low' } as any);
      expect(prisma.outsourceSample.update).toHaveBeenCalledWith({
        where: { id: 'sample-1' },
        data: { resultValue: 'Low' },
        include: { outsourceLab: { select: { id: true, name: true } } },
      });
    });

    it('includes relation connect when outsourceLabId is provided', async () => {
      prisma.outsourceSample.findUnique.mockResolvedValue(sample);
      prisma.outsourceSample.update.mockResolvedValue(sample);
      await service.updateSample('sample-1', {
        outsourceLabId: 'lab-2',
      } as any);
      expect(prisma.outsourceSample.update).toHaveBeenCalledWith({
        where: { id: 'sample-1' },
        data: { outsourceLab: { connect: { id: 'lab-2' } } },
        include: { outsourceLab: { select: { id: true, name: true } } },
      });
    });

    it('throws NotFound when missing', async () => {
      prisma.outsourceSample.findUnique.mockResolvedValue(null);
      await expect(service.updateSample('missing', {} as any)).rejects.toThrow(
        new NotFoundException('Outsource sample not found'),
      );
      expect(prisma.outsourceSample.update).not.toHaveBeenCalled();
    });
  });

  describe('removeSample', () => {
    it('deletes when the sample exists', async () => {
      prisma.outsourceSample.findUnique.mockResolvedValue(sample);
      prisma.outsourceSample.delete.mockResolvedValue(sample);
      const out = await service.removeSample('sample-1');
      expect(out).toEqual(sample);
      expect(prisma.outsourceSample.delete).toHaveBeenCalledWith({
        where: { id: 'sample-1' },
      });
    });

    it('throws NotFound when missing', async () => {
      prisma.outsourceSample.findUnique.mockResolvedValue(null);
      await expect(service.removeSample('missing')).rejects.toThrow(
        new NotFoundException('Outsource sample not found'),
      );
      expect(prisma.outsourceSample.delete).not.toHaveBeenCalled();
    });
  });
});
