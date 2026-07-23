import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ResultsService } from './results.service';
import { PrismaService } from '../prisma/prisma.service';

// ═══════════════════════════════════════════════════════════════════
// ResultsService — Integration Tests (mocked Prisma)
//
// Tests the upsert() method against the normalized schema:
//   - Auto-creates specimen from billItemId
//   - Creates test_result as master record (no values JSON)
//   - Creates test_parameter_results from data.results array
//   - State machine, tracking fields, and bill_item sync
// ═══════════════════════════════════════════════════════════════════

describe('ResultsService — upsert (integration, normalized schema)', () => {
  let service: ResultsService;
  let prisma: any;

  let mockTx: any;
  const mockPrismaService = {
    $transaction: jest.fn((callback: (tx: any) => any) => callback(mockTx)),
  };

  /** Helper to cast mock data to `any` */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function mockResult(data: Record<string, any>): any {
    return data as any;
  }
  function r(result: any, field: string): any {
    return (result as any)[field];
  }

  beforeEach(async () => {
    jest.clearAllMocks();
    mockTx = {
      specimen: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
      billItem: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      bill: {
        update: jest.fn(),
      },
      testResult: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        upsert: jest.fn(),
      },
      testParameterResult: {
        deleteMany: jest.fn(),
        create: jest.fn(),
      },
      cultureFinding: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
        deleteMany: jest.fn(),
      },
      astResult: {
        create: jest.fn(),
        deleteMany: jest.fn(),
      },
      resultStatusHistory: {
        create: jest.fn(),
      },
    };

    // Default findUniqueOrThrow mock — returns bare result with empty includes
    // Tests that need populated parameterResults/cultureFindings override this
    mockTx.testResult.findUniqueOrThrow.mockResolvedValue(mockResult({
      id: 'result-id',
      specimenId: SPECIMEN_ID,
      status: 'unknown',
      performedBy: null,
      parameterResults: [],
      cultureFindings: [],
    }));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ResultsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<ResultsService>(ResultsService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  function expectBillItemUpdatedWith(expectedStatus: string) {
    expect(mockTx.billItem.update).toHaveBeenCalledWith({
      where: { id: 'bill-item-uuid' },
      data: { status: expectedStatus },
    });
  }

  const BILL_ITEM_ID = 'bill-item-uuid';
  const SPECIMEN_ID = 'specimen-uuid';
  const PERFORMED_BY = 'Lab Technician';
  const VERIFIED_BY = 'Senior Tech';
  const AUTHORIZED_BY = 'Dr. Pathologist';
  const DISPATCHED_BY = 'Receptionist';

  // Shared: specimen lookup returns a valid specimen
  function mockExistingSpecimen() {
    mockTx.specimen.findFirst.mockResolvedValue({
      id: SPECIMEN_ID,
      billItemId: BILL_ITEM_ID,
    });
  }

  // ── Tests ───────────────────────────────────────────────────

  describe('creating a new result', () => {
    it('should create a new result with specimen auto-creation', async () => {
      // No specimen exists yet — will auto-create
      mockTx.specimen.findFirst.mockResolvedValue(null);
      mockTx.billItem.findUnique.mockResolvedValue({
        id: BILL_ITEM_ID,
        billId: 'bill-uuid',
        bill: { labNo: 'LAB001' },
      });
      mockTx.specimen.create.mockResolvedValue({
        id: SPECIMEN_ID,
        billItemId: BILL_ITEM_ID,
      });
      mockTx.testResult.findFirst.mockResolvedValue(null);
      mockTx.testResult.create.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: PERFORMED_BY,
      }));
      mockTx.testResult.findUniqueOrThrow.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: PERFORMED_BY,
        parameterResults: [
          { id: 'pr-1', testResultId: 'result-1', parameterId: 'p1', value: '13.5', isAbnormal: false, remarks: null },
          { id: 'pr-2', testResultId: 'result-1', parameterId: 'p2', value: '5.0', isAbnormal: true, remarks: null },
        ],
        cultureFindings: [],
      }));

      const result = await service.upsert(BILL_ITEM_ID, {
        results: [
          { parameterId: 'p1', value: '13.5' },
          { parameterId: 'p2', value: '5.0', isAbnormal: true },
        ],
        performedBy: PERFORMED_BY,
        status: 'completed',
      });

      expect(result.status).toBe('completed');
      expect(result.performedBy).toBe(PERFORMED_BY);
      expect(result.parameterResults).toBeDefined();
      expect(Array.isArray(result.parameterResults)).toBe(true);
      expect(result.cultureFindings).toBeDefined();
      expect(Array.isArray(result.cultureFindings)).toBe(true);

      // Should have created specimen
      expect(mockTx.specimen.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ billItemId: BILL_ITEM_ID }) }),
      );

      // Should have created test result with specimenId
      expect(mockTx.testResult.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            specimenId: SPECIMEN_ID,
            performedBy: PERFORMED_BY,
          }),
        }),
      );

      // Should have created test_parameter_results
      expect(mockTx.testParameterResult.deleteMany).toHaveBeenCalledWith({
        where: { testResultId: 'result-1' },
      });
      expect(mockTx.testParameterResult.create).toHaveBeenCalledTimes(2);

      expectBillItemUpdatedWith('result_entered');
    });

    it('should use "System Lab" as default performedBy when not provided', async () => {
      mockExistingSpecimen();
      mockTx.testResult.findFirst.mockResolvedValue(null);
      mockTx.testResult.create.mockResolvedValue(mockResult({
        id: 'result-2',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: 'System Lab',
      }));
      mockTx.testResult.findUniqueOrThrow.mockResolvedValue(mockResult({
        id: 'result-2',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: 'System Lab',
        parameterResults: [{ id: 'pr-1', testResultId: 'result-2', parameterId: 'p1', value: '5.0' }],
        cultureFindings: [],
      }));

      const result = await service.upsert(BILL_ITEM_ID, {
        results: [{ parameterId: 'p1', value: '5.0' }],
        status: 'completed',
        // no performedBy
      });

      expect(result.performedBy).toBe('System Lab');
      expect(mockTx.testResult.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ performedBy: 'System Lab' }),
        }),
      );
    });

    it('should throw NotFoundException for non-existent bill item', async () => {
      mockTx.specimen.findFirst.mockResolvedValue(null);
      mockTx.billItem.findUnique.mockResolvedValue(null);

      await expect(
        service.upsert('non-existent', {
          status: 'completed',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('verification flow', () => {
    it('should verify a completed result (completed → verified)', async () => {
      mockExistingSpecimen();
      mockTx.testResult.findFirst.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: PERFORMED_BY,
        verifiedBy: null,
        verifiedAt: null,
      }));
      mockTx.testResult.update.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'verified',
        performedBy: PERFORMED_BY,
        verifiedBy: VERIFIED_BY,
        verifiedAt: new Date(),
      }));
      mockTx.testResult.findUniqueOrThrow.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'verified',
        performedBy: PERFORMED_BY,
        verifiedBy: VERIFIED_BY,
        verifiedAt: new Date(),
        parameterResults: [],
        cultureFindings: [],
      }));

      const result = await service.upsert(BILL_ITEM_ID, {
        verifiedBy: VERIFIED_BY,
        status: 'verified',
      });

      expect(result.status).toBe('verified');
      expect(result.verifiedBy).toBe(VERIFIED_BY);
      expect(r(result, 'verifiedAt')).toBeDefined();
      expect(result.parameterResults).toBeDefined();
      expect(Array.isArray(result.parameterResults)).toBe(true);
      expect(result.cultureFindings).toBeDefined();
      expect(Array.isArray(result.cultureFindings)).toBe(true);
      expectBillItemUpdatedWith('verified');
    });
  });

  describe('authorization flow', () => {
    it('should authorize a verified result (verified → authorized)', async () => {
      mockExistingSpecimen();
      mockTx.testResult.findFirst.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'verified',
        performedBy: PERFORMED_BY,
        verifiedBy: VERIFIED_BY,
        verifiedAt: new Date(),
        authorizedBy: null,
        authorizedAt: null,
      }));
      mockTx.testResult.update.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'authorized',
        performedBy: PERFORMED_BY,
        verifiedBy: VERIFIED_BY,
        authorizedBy: AUTHORIZED_BY,
        authorizedAt: new Date(),
      }));
      mockTx.testResult.findUniqueOrThrow.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'authorized',
        performedBy: PERFORMED_BY,
        verifiedBy: VERIFIED_BY,
        authorizedBy: AUTHORIZED_BY,
        authorizedAt: new Date(),
        parameterResults: [],
        cultureFindings: [],
      }));

      const result = await service.upsert(BILL_ITEM_ID, {
        authorizedBy: AUTHORIZED_BY,
        status: 'authorized',
      });

      expect(result.status).toBe('authorized');
      expect(r(result, 'authorizedBy')).toBe(AUTHORIZED_BY);
      expect(r(result, 'authorizedAt')).toBeDefined();
      expect(result.parameterResults).toBeDefined();
      expect(result.cultureFindings).toBeDefined();
      expectBillItemUpdatedWith('authorized');
    });
  });

  describe('dispatch flow', () => {
    it('should dispatch an authorized result (authorized → dispatched)', async () => {
      mockExistingSpecimen();
      mockTx.testResult.findFirst.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'authorized',
        performedBy: PERFORMED_BY,
        verifiedBy: VERIFIED_BY,
        authorizedBy: AUTHORIZED_BY,
        authorizedAt: new Date(),
        dispatchedBy: null,
        dispatchedAt: null,
      }));
      mockTx.testResult.update.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'dispatched',
        performedBy: PERFORMED_BY,
        verifiedBy: VERIFIED_BY,
        authorizedBy: AUTHORIZED_BY,
        dispatchedBy: DISPATCHED_BY,
        dispatchedAt: new Date(),
      }));
      mockTx.testResult.findUniqueOrThrow.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'dispatched',
        performedBy: PERFORMED_BY,
        verifiedBy: VERIFIED_BY,
        authorizedBy: AUTHORIZED_BY,
        dispatchedBy: DISPATCHED_BY,
        dispatchedAt: new Date(),
        parameterResults: [],
        cultureFindings: [],
      }));

      const result = await service.upsert(BILL_ITEM_ID, {
        dispatchedBy: DISPATCHED_BY,
        status: 'dispatched',
      });

      expect(result.status).toBe('dispatched');
      expect(r(result, 'dispatchedBy')).toBe(DISPATCHED_BY);
      expect(r(result, 'dispatchedAt')).toBeDefined();
      expect(result.parameterResults).toBeDefined();
      expect(result.cultureFindings).toBeDefined();
      expectBillItemUpdatedWith('dispatched');
    });

    it('should allow reopen: dispatched → completed (edit after dispatch)', async () => {
      mockExistingSpecimen();
      mockTx.testResult.findFirst.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'dispatched',
        performedBy: PERFORMED_BY,
        verifiedBy: VERIFIED_BY,
        verifiedAt: new Date(),
        authorizedBy: AUTHORIZED_BY,
        authorizedAt: new Date(),
        dispatchedBy: DISPATCHED_BY,
        dispatchedAt: new Date(),
      }));
      mockTx.testResult.update.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: PERFORMED_BY,
        verifiedBy: null,
        verifiedAt: null,
        authorizedBy: null,
        authorizedAt: null,
        dispatchedBy: null,
        dispatchedAt: null,
      }));
      mockTx.testResult.findUniqueOrThrow.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: PERFORMED_BY,
        parameterResults: [],
        cultureFindings: [],
      }));

      // This should NOT throw — DISPATCHED → COMPLETED is valid for reopen
      await expect(
        service.upsert(BILL_ITEM_ID, { status: 'completed', performedBy: PERFORMED_BY }),
      ).resolves.not.toThrow();
    });

    it('should reject non-completed transitions from dispatched (e.g. dispatched → authorized)', async () => {
      mockExistingSpecimen();
      mockTx.testResult.findFirst.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'dispatched',
        dispatchedBy: DISPATCHED_BY,
        dispatchedAt: new Date(),
      }));

      await expect(
        service.upsert(BILL_ITEM_ID, { status: 'authorized' }),
      ).rejects.toThrow(BadRequestException);

      expect(mockTx.testResult.update).not.toHaveBeenCalled();
      expect(mockTx.billItem.update).not.toHaveBeenCalled();
    });
  });

  describe('invalid transitions', () => {
    it('should reject skipping: pending → verified', async () => {
      mockExistingSpecimen();
      mockTx.testResult.findFirst.mockResolvedValue(null);

      await expect(
        service.upsert(BILL_ITEM_ID, { status: 'verified' }),
      ).rejects.toThrow(BadRequestException);

      expect(mockTx.testResult.create).not.toHaveBeenCalled();
      expect(mockTx.testResult.update).not.toHaveBeenCalled();
    });

    it('should reject backward: verified → pending', async () => {
      mockExistingSpecimen();
      mockTx.testResult.findFirst.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'verified',
        verifiedBy: VERIFIED_BY,
        verifiedAt: new Date(),
      }));

      await expect(
        service.upsert(BILL_ITEM_ID, { status: 'pending' }),
      ).rejects.toThrow(BadRequestException);

      expect(mockTx.testResult.update).not.toHaveBeenCalled();
    });
  });

  describe('in-place updates', () => {
    it('should allow updating results in the same state (completed → completed)', async () => {
      mockExistingSpecimen();
      mockTx.testResult.findFirst.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: PERFORMED_BY,
      }));
      mockTx.testResult.update.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: 'New Tech',
      }));
      mockTx.testResult.findUniqueOrThrow.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: 'New Tech',
        parameterResults: [{ id: 'pr-1', testResultId: 'result-1', parameterId: 'p1', value: '13.5' }],
        cultureFindings: [],
      }));

      const result = await service.upsert(BILL_ITEM_ID, {
        results: [{ parameterId: 'p1', value: '13.5' }],
        performedBy: 'New Tech',
        status: 'completed',
      });

      expect(result.status).toBe('completed');
      expect(result.parameterResults).toBeDefined();
      expect(result.cultureFindings).toBeDefined();
      expectBillItemUpdatedWith('result_entered');
      expect(mockTx.billItem.update).toHaveBeenCalledTimes(1);
    });
  });

  describe('full workflow lifecycle', () => {
    it('should pass through the complete lifecycle step by step', async () => {
      // Step 1: Create (pending → completed) — auto-create specimen
      mockTx.specimen.findFirst.mockResolvedValueOnce(null);
      mockTx.billItem.findUnique.mockResolvedValueOnce({
        id: BILL_ITEM_ID, billId: 'bill-uuid',
        bill: { labNo: 'LAB001' },
      });
      mockTx.specimen.create.mockResolvedValueOnce({ id: SPECIMEN_ID, billItemId: BILL_ITEM_ID });
      mockTx.testResult.findFirst.mockResolvedValueOnce(null);
      mockTx.testResult.create.mockResolvedValueOnce(mockResult({
        id: 'r-1', specimenId: SPECIMEN_ID, status: 'completed', performedBy: PERFORMED_BY,
      }));
      mockTx.testResult.findUniqueOrThrow.mockResolvedValue(mockResult({
        id: 'r-1', specimenId: SPECIMEN_ID, status: 'completed', performedBy: PERFORMED_BY,
        parameterResults: [{ id: 'pr-1', testResultId: 'r-1', parameterId: 'p1', value: '5.5' }],
        cultureFindings: [],
      }));

      const step1 = await service.upsert(BILL_ITEM_ID, {
        results: [{ parameterId: 'p1', value: '5.5' }],
        performedBy: PERFORMED_BY, status: 'completed',
      });
      expect(step1.status).toBe('completed');
      expect(step1.parameterResults).toBeDefined();
      expect(step1.cultureFindings).toBeDefined();
      expectBillItemUpdatedWith('result_entered');

      // Step 2: Verify (completed → verified)
      mockTx.specimen.findFirst.mockResolvedValue({ id: SPECIMEN_ID, billItemId: BILL_ITEM_ID });
      mockTx.testResult.findFirst.mockResolvedValueOnce(mockResult({
        id: 'r-1', specimenId: SPECIMEN_ID, status: 'completed',
        performedBy: PERFORMED_BY, verifiedBy: null, verifiedAt: null,
      }));
      mockTx.testResult.update.mockResolvedValueOnce(mockResult({
        id: 'r-1', specimenId: SPECIMEN_ID, status: 'verified',
        performedBy: PERFORMED_BY, verifiedBy: VERIFIED_BY, verifiedAt: new Date(),
      }));
      mockTx.testResult.findUniqueOrThrow.mockResolvedValue(mockResult({
        id: 'r-1', specimenId: SPECIMEN_ID, status: 'verified',
        performedBy: PERFORMED_BY, verifiedBy: VERIFIED_BY, verifiedAt: new Date(),
        parameterResults: [],
        cultureFindings: [],
      }));

      const step2 = await service.upsert(BILL_ITEM_ID, {
        verifiedBy: VERIFIED_BY, status: 'verified',
      });
      expect(step2.status).toBe('verified');
      expect(step2.parameterResults).toBeDefined();
      expect(step2.cultureFindings).toBeDefined();
      expectBillItemUpdatedWith('verified');

      // Step 3: Authorize (verified → authorized)
      mockTx.specimen.findFirst.mockResolvedValue({ id: SPECIMEN_ID, billItemId: BILL_ITEM_ID });
      mockTx.testResult.findFirst.mockResolvedValueOnce(mockResult({
        id: 'r-1', specimenId: SPECIMEN_ID, status: 'verified',
        performedBy: PERFORMED_BY, verifiedBy: VERIFIED_BY, verifiedAt: new Date(),
        authorizedBy: null, authorizedAt: null,
      }));
      mockTx.testResult.update.mockResolvedValueOnce(mockResult({
        id: 'r-1', specimenId: SPECIMEN_ID, status: 'authorized',
        performedBy: PERFORMED_BY, verifiedBy: VERIFIED_BY,
        authorizedBy: AUTHORIZED_BY, authorizedAt: new Date(),
      }));
      mockTx.testResult.findUniqueOrThrow.mockResolvedValue(mockResult({
        id: 'r-1', specimenId: SPECIMEN_ID, status: 'authorized',
        performedBy: PERFORMED_BY, verifiedBy: VERIFIED_BY,
        authorizedBy: AUTHORIZED_BY, authorizedAt: new Date(),
        parameterResults: [],
        cultureFindings: [],
      }));

      const step3 = await service.upsert(BILL_ITEM_ID, {
        authorizedBy: AUTHORIZED_BY, status: 'authorized',
      });
      expect(step3.status).toBe('authorized');
      expect(step3.parameterResults).toBeDefined();
      expect(step3.cultureFindings).toBeDefined();
      expectBillItemUpdatedWith('authorized');

      // Step 4: Dispatch (authorized → dispatched)
      mockTx.specimen.findFirst.mockResolvedValue({ id: SPECIMEN_ID, billItemId: BILL_ITEM_ID });
      mockTx.testResult.findFirst.mockResolvedValueOnce(mockResult({
        id: 'r-1', specimenId: SPECIMEN_ID, status: 'authorized',
        performedBy: PERFORMED_BY, verifiedBy: VERIFIED_BY, verifiedAt: new Date(),
        authorizedBy: AUTHORIZED_BY, authorizedAt: new Date(),
        dispatchedBy: null, dispatchedAt: null,
      }));
      mockTx.testResult.update.mockResolvedValueOnce(mockResult({
        id: 'r-1', specimenId: SPECIMEN_ID, status: 'dispatched',
        performedBy: PERFORMED_BY, verifiedBy: VERIFIED_BY,
        authorizedBy: AUTHORIZED_BY, dispatchedBy: DISPATCHED_BY, dispatchedAt: new Date(),
      }));
      mockTx.testResult.findUniqueOrThrow.mockResolvedValue(mockResult({
        id: 'r-1', specimenId: SPECIMEN_ID, status: 'dispatched',
        performedBy: PERFORMED_BY, verifiedBy: VERIFIED_BY,
        authorizedBy: AUTHORIZED_BY, dispatchedBy: DISPATCHED_BY, dispatchedAt: new Date(),
        parameterResults: [],
        cultureFindings: [],
      }));

      const step4 = await service.upsert(BILL_ITEM_ID, {
        dispatchedBy: DISPATCHED_BY, status: 'dispatched',
      });
      expect(step4.status).toBe('dispatched');
      expect(step4.parameterResults).toBeDefined();
      expect(step4.cultureFindings).toBeDefined();
      expectBillItemUpdatedWith('dispatched');
    });
  });

  describe('parameter results handling', () => {
    it('should replace old parameter results on re-save', async () => {
      mockExistingSpecimen();
      mockTx.testResult.findFirst.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: PERFORMED_BY,
      }));
      mockTx.testResult.update.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'completed',
      }));
      mockTx.testResult.findUniqueOrThrow.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: PERFORMED_BY,
        parameterResults: [
          { id: 'pr-1', testResultId: 'result-1', parameterId: 'p1', value: '13.5' },
          { id: 'pr-2', testResultId: 'result-1', parameterId: 'p2', value: '5.0' },
        ],
        cultureFindings: [],
      }));

      await service.upsert(BILL_ITEM_ID, {
        results: [
          { parameterId: 'p1', value: '13.5', isAbnormal: false },
          { parameterId: 'p2', value: '5.0', isAbnormal: true, remarks: 'High' },
        ],
        status: 'completed',
      });

      // Should delete old and create new
      expect(mockTx.testParameterResult.deleteMany).toHaveBeenCalledWith({
        where: { testResultId: 'result-1' },
      });
      expect(mockTx.testParameterResult.create).toHaveBeenCalledTimes(2);

      // Verify second create has remarks
      const secondCreate = mockTx.testParameterResult.create.mock.calls[1][0];
      expect(secondCreate.data.parameterId).toBe('p2');
      expect(secondCreate.data.isAbnormal).toBe(true);
      expect(secondCreate.data.remarks).toBe('High');
    });
  });

  describe('culture findings in upsert response', () => {
    it('should return cultureFindings with populated organism and astResults when provided', async () => {
      mockTx.specimen.findFirst.mockResolvedValue(null);
      mockTx.billItem.findUnique.mockResolvedValue({
        id: BILL_ITEM_ID, billId: 'bill-uuid',
        bill: { labNo: 'LAB001' },
      });
      mockTx.specimen.create.mockResolvedValue({ id: SPECIMEN_ID, billItemId: BILL_ITEM_ID });
      mockTx.testResult.findFirst.mockResolvedValue(null);
      mockTx.testResult.create.mockResolvedValue(mockResult({
        id: 'result-cf',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: PERFORMED_BY,
      }));
      mockTx.cultureFinding.create.mockResolvedValue(mockResult({
        id: 'cf-1',
        testResultId: 'result-cf',
        organismId: 'org-1',
        growth: 'MODERATE',
        colonyCount: '>100 CFU/mL',
        remarks: 'Significant growth',
      }));
      mockTx.astResult.create.mockResolvedValue(mockResult({
        id: 'ast-1',
        cultureFindingId: 'cf-1',
        antibioticId: 'ab-1',
        susceptibility: 'SENSITIVE',
        micValue: '0.5',
      }));
      mockTx.testResult.findUniqueOrThrow.mockResolvedValue(mockResult({
        id: 'result-cf',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: PERFORMED_BY,
        parameterResults: [],
        cultureFindings: [
          {
            id: 'cf-1',
            testResultId: 'result-cf',
            organismId: 'org-1',
            organism: { id: 'org-1', name: 'E. coli', code: 'EC' },
            growth: 'MODERATE',
            colonyCount: '>100 CFU/mL',
            remarks: 'Significant growth',
            astResults: [
              {
                id: 'ast-1',
                cultureFindingId: 'cf-1',
                antibioticId: 'ab-1',
                antibiotic: { id: 'ab-1', name: 'Amoxicillin', code: 'AMX' },
                susceptibility: 'SENSITIVE',
                micValue: '0.5',
              },
            ],
          },
        ],
      }));

      const result = await service.upsert(BILL_ITEM_ID, {
        results: [{ parameterId: 'p1', value: '7.0' }],
        performedBy: PERFORMED_BY,
        status: 'completed',
        cultureFindings: [
          {
            organismId: 'org-1',
            growth: 'MODERATE',
            colonyCount: '>100 CFU/mL',
            remarks: 'Significant growth',
            astResults: [
              {
                antibioticId: 'ab-1',
                susceptibility: 'SENSITIVE',
                micValue: '0.5',
              },
            ],
          },
        ],
      });

      // Verify culture findings are in the response
      expect(result.cultureFindings).toBeDefined();
      expect(Array.isArray(result.cultureFindings)).toBe(true);
      expect(result.cultureFindings.length).toBe(1);

      const cf = result.cultureFindings[0];
      expect(cf.organismId).toBe('org-1');
      expect(cf.organism).toBeDefined();
      expect(cf.organism.name).toBe('E. coli');
      expect(cf.growth).toBe('MODERATE');
      expect(cf.colonyCount).toBe('>100 CFU/mL');
      expect(cf.remarks).toBe('Significant growth');

      // Verify AST results are nested inside the culture finding
      expect(cf.astResults).toBeDefined();
      expect(Array.isArray(cf.astResults)).toBe(true);
      expect(cf.astResults.length).toBe(1);

      const ast = cf.astResults[0];
      expect(ast.antibioticId).toBe('ab-1');
      expect(ast.antibiotic).toBeDefined();
      expect(ast.antibiotic.name).toBe('Amoxicillin');
      expect(ast.susceptibility).toBe('SENSITIVE');
      expect(ast.micValue).toBe('0.5');

      // Verify culture findings and AST results were created in DB
      expect(mockTx.cultureFinding.create).toHaveBeenCalledTimes(1);
      expect(mockTx.astResult.create).toHaveBeenCalledTimes(1);
    });

    it('should return empty cultureFindings array when no microbiology data', async () => {
      mockTx.specimen.findFirst.mockResolvedValue(null);
      mockTx.billItem.findUnique.mockResolvedValue({
        id: BILL_ITEM_ID, billId: 'bill-uuid',
        bill: { labNo: 'LAB002' },
      });
      mockTx.specimen.create.mockResolvedValue({ id: SPECIMEN_ID, billItemId: BILL_ITEM_ID });
      mockTx.testResult.findFirst.mockResolvedValue(null);
      mockTx.testResult.create.mockResolvedValue(mockResult({
        id: 'result-empty-cf',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: PERFORMED_BY,
      }));
      mockTx.testResult.findUniqueOrThrow.mockResolvedValue(mockResult({
        id: 'result-empty-cf',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: PERFORMED_BY,
        parameterResults: [],
        cultureFindings: [],
      }));

      const result = await service.upsert(BILL_ITEM_ID, {
        results: [{ parameterId: 'p1', value: '7.0' }],
        performedBy: PERFORMED_BY,
        status: 'completed',
      });

      expect(result.cultureFindings).toBeDefined();
      expect(Array.isArray(result.cultureFindings)).toBe(true);
      expect(result.cultureFindings.length).toBe(0);
      expect(mockTx.cultureFinding.create).not.toHaveBeenCalled();
      expect(mockTx.astResult.create).not.toHaveBeenCalled();
    });

    it('should replace old culture findings on re-save', async () => {
      mockExistingSpecimen();
      mockTx.testResult.findFirst.mockResolvedValue(mockResult({
        id: 'result-cf2',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: PERFORMED_BY,
      }));
      mockTx.testResult.update.mockResolvedValue(mockResult({
        id: 'result-cf2',
        specimenId: SPECIMEN_ID,
        status: 'completed',
      }));
      // Simulate existing culture findings that will be deleted
      mockTx.cultureFinding.findMany.mockResolvedValue([
        { id: 'old-cf-1' },
        { id: 'old-cf-2' },
      ]);
      mockTx.cultureFinding.create.mockResolvedValue(mockResult({ id: 'new-cf-1' }));
      mockTx.astResult.create.mockResolvedValue(mockResult({ id: 'new-ast-1' }));
      mockTx.testResult.findUniqueOrThrow.mockResolvedValue(mockResult({
        id: 'result-cf2',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: PERFORMED_BY,
        parameterResults: [],
        cultureFindings: [
          {
            id: 'new-cf-1',
            testResultId: 'result-cf2',
            organismId: 'org-2',
            organism: { id: 'org-2', name: 'Klebsiella', code: 'KP' },
            growth: 'HEAVY',
            colonyCount: null,
            remarks: null,
            astResults: [],
          },
        ],
      }));

      await service.upsert(BILL_ITEM_ID, {
        status: 'completed',
        cultureFindings: [
          {
            organismId: 'org-2',
            growth: 'HEAVY',
            astResults: [],
          },
        ],
      });

      // Should have deleted old findings and AST results
      expect(mockTx.cultureFinding.findMany).toHaveBeenCalledWith({
        where: { testResultId: 'result-cf2' },
        select: { id: true },
      });
      expect(mockTx.astResult.deleteMany).toHaveBeenCalledTimes(2); // one per old CF
      expect(mockTx.cultureFinding.deleteMany).toHaveBeenCalledWith({
        where: { testResultId: 'result-cf2' },
      });

      // Should create new findings
      expect(mockTx.cultureFinding.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('status history logging', () => {
    it('should log status transition in result_status_history', async () => {
      mockExistingSpecimen();
      mockTx.testResult.findFirst.mockResolvedValue(null);
      mockTx.testResult.create.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'completed',
      }));
      mockTx.testResult.findUniqueOrThrow.mockResolvedValue(mockResult({
        id: 'result-1',
        specimenId: SPECIMEN_ID,
        status: 'completed',
        performedBy: PERFORMED_BY,
        parameterResults: [],
        cultureFindings: [],
      }));

      await service.upsert(BILL_ITEM_ID, {
        performedBy: PERFORMED_BY,
        status: 'completed',
      });

      expect(mockTx.resultStatusHistory.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            billItemId: BILL_ITEM_ID,
            resultId: 'result-1',
            fromStatus: null,
            toStatus: 'completed',
            changedBy: PERFORMED_BY,
          }),
        }),
      );
    });
  });
});
