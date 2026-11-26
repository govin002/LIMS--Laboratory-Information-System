import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { BillsService } from './bills.service';
import { PrismaService } from '../prisma/prisma.service';
import { BillWorkflowService } from '../bill-workflow/bill-workflow.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';

// ═══════════════════════════════════════════════════════════════════
// BillsService — Integration Tests (mocked Prisma)
//
// Tests the billing flow for two patients, covering:
//   - Creating bills with payments and items
//   - Client inheritance from patient
//   - Counter-based bill number generation
//   - findAll filtering (date range, clientId, patientId)
//   - Sample collection and undo
//   - Item cancellation and refund
// ═══════════════════════════════════════════════════════════════════

describe('BillsService — billing flow (mocked Prisma)', () => {
  let service: BillsService;

  let mockTx: any;
  let prismaMock: any;

  // ── Shared mock IDs ──
  const PATIENT_A_ID = 'patient-a-uuid';
  const PATIENT_B_ID = 'patient-b-uuid';
  const CLIENT_ID = 'client-uuid';
  const TEST_ID_1 = 'test-uuid-1';
  const TEST_ID_2 = 'test-uuid-2';

  beforeEach(() => {
    jest.clearAllMocks();

    // ── Transaction mock ──
    // $queryRaw emulates the SELECT … FOR UPDATE row locks: it answers from
    // whatever bill item the test configured on prismaMock.billItem.findUnique.
    const lockedItem = async () => {
      const it = await prismaMock.billItem.findUnique();
      return it ? { ...it, status: it.status ?? 'pending' } : null;
    };
    mockTx = {
      $queryRaw: jest.fn(async (strings: TemplateStringsArray) => {
        const sql = strings.join('?');
        const it = await lockedItem();
        if (sql.includes('"bill_items"')) {
          return it
            ? [{ id: it.id, billId: it.billId, status: it.status }]
            : [];
        }
        if (sql.includes('"bills"'))
          return [{ labNo: it?.bill?.labNo ?? null }];
        return [];
      }),
      testResult: {
        count: jest.fn().mockResolvedValue(0),
      },
      counter: {
        upsert: jest.fn().mockResolvedValue({}),
        update: jest.fn().mockResolvedValue({ value: 100001 }),
      },
      bill: {
        create: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
      },
      billItem: {
        update: jest.fn(),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(async () => lockedItem()),
        findMany: jest.fn(),
        count: jest.fn(
          async () => ((await mockTx.billItem.findMany()) ?? []).length,
        ),
      },
      payment: {
        create: jest.fn(),
      },
      specimen: {
        create: jest.fn(),
        upsert: jest.fn(async (args: any) =>
          mockTx.specimen.create({ data: args.create }),
        ),
        findFirst: jest.fn().mockResolvedValue(null),
        deleteMany: jest.fn(),
        updateMany: jest.fn(),
      },
      resultStatusHistory: {
        create: jest.fn(),
      },
    };

    // ── PrismaService mock ──
    prismaMock = {
      $transaction: jest.fn((callback: (tx: any) => any) => callback(mockTx)),
      bill: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        findFirst: jest.fn((...args: any[]) =>
          prismaMock.bill.findUnique(...args),
        ),
        count: jest.fn().mockResolvedValue(0),
        update: jest.fn(),
      },
      billItem: {
        findUnique: jest.fn(),
      },
      patient: {
        findUnique: jest.fn(),
      },
      counter: {
        findUnique: jest.fn(),
      },
    };

    // ── Workflow mock ──
    const workflowMock = {
      updateWorkflow: jest.fn().mockResolvedValue(undefined),
    } as unknown as BillWorkflowService;

    // ── Audit log mock ──
    const auditLogMock = {
      log: jest.fn().mockResolvedValue(undefined),
    } as unknown as AuditLogsService;

    service = new BillsService(prismaMock, workflowMock, auditLogMock);
  });

  // ═══════════════════════════════════════════════════════════════
  // CREATE — Two patients billed independently
  // ═══════════════════════════════════════════════════════════════

  describe('create()', () => {
    const createBillData = (patientId: string) => ({
      patientId,
      totalAmount: 1500,
      subTotal: 1500,
      discount: 0,
      items: [
        { testId: TEST_ID_1, price: 800, discount: 0, netAmount: 800 },
        { testId: TEST_ID_2, price: 700, discount: 0, netAmount: 700 },
      ],
      payments: [{ amount: 1500, paymentMode: 'Cash' }],
      collectedBy: 'Receptionist A',
    });

    it('should create a bill for Patient A with correct bill number', async () => {
      // Patient A has no clientId → bill should not link a client
      prismaMock.patient.findUnique.mockResolvedValue({ clientId: null });

      const createdBill = {
        id: 'bill-uuid-a',
        billNo: 'BILL-100001',
        patientId: PATIENT_A_ID,
        totalAmount: 1500,
        status: 'PAID',
      };
      mockTx.bill.create.mockResolvedValue({
        ...createdBill,
        items: [],
        patient: { id: PATIENT_A_ID },
        payments: [{ amount: 1500 }],
      });

      const result = await service.create(createBillData(PATIENT_A_ID));

      expect(result.billNo).toBe('BILL-100001');
      expect(result.totalAmount).toBe(1500);
      expect(result.status).toBe('PAID');

      // Counter should be incremented
      expect(mockTx.counter.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'bill_no' } }),
      );
      expect(mockTx.counter.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { value: { increment: 1 } } }),
      );

      // Bill created with correct patient link
      expect(mockTx.bill.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            patient: { connect: { id: PATIENT_A_ID } },
          }),
        }),
      );
    });

    it('should create a bill for Patient B with client inherited from patient', async () => {
      // Patient B has a clientId → bill should inherit it
      prismaMock.patient.findUnique.mockResolvedValue({ clientId: CLIENT_ID });

      const billData = createBillData(PATIENT_B_ID);
      billData.totalAmount = 2000;
      billData.items = [
        { testId: TEST_ID_1, price: 1200, discount: 100, netAmount: 1100 },
        { testId: TEST_ID_2, price: 900, discount: 0, netAmount: 900 },
      ];
      billData.payments = [{ amount: 2000, paymentMode: 'Online' }];

      const createdBill = {
        id: 'bill-uuid-b',
        billNo: 'BILL-100002',
        patientId: PATIENT_B_ID,
        totalAmount: 2000,
        status: 'PAID',
      };
      mockTx.bill.create.mockResolvedValue({
        ...createdBill,
        items: [],
        patient: { id: PATIENT_B_ID },
        payments: [{ amount: 2000 }],
      });

      const result = await service.create(billData);

      expect(result.billNo).toBe('BILL-100002');
      expect(result.totalAmount).toBe(2000);

      // Bill should link the client inherited from the patient
      expect(mockTx.bill.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            client: { connect: { id: CLIENT_ID } },
          }),
        }),
      );
    });

    it('should mark bill as PARTIAL when payment < total', async () => {
      prismaMock.patient.findUnique.mockResolvedValue({ clientId: null });

      const billData = createBillData(PATIENT_A_ID);
      billData.payments = [{ amount: 500, paymentMode: 'Cash' }];

      mockTx.bill.create.mockResolvedValue({
        id: 'bill-uuid-c',
        billNo: 'BILL-100003',
        totalAmount: 1500,
        status: 'PARTIAL',
        items: [],
        patient: {},
        payments: [{ amount: 500 }],
      });

      const result = await service.create(billData);

      expect(result.status).toBe('PARTIAL');
    });

    it('should mark bill as UNPAID when no payments provided', async () => {
      prismaMock.patient.findUnique.mockResolvedValue({ clientId: null });

      const billData = createBillData(PATIENT_A_ID);
      billData.payments = [];

      mockTx.bill.create.mockResolvedValue({
        id: 'bill-uuid-d',
        billNo: 'BILL-100004',
        totalAmount: 1500,
        status: 'UNPAID',
        items: [],
        patient: {},
        payments: [],
      });

      const result = await service.create(billData);

      expect(result.status).toBe('UNPAID');
    });

    it('should create two bills sequentially with incrementing bill numbers', async () => {
      prismaMock.patient.findUnique.mockResolvedValue({ clientId: null });

      // First call → 100001, second call → 100002
      mockTx.counter.update
        .mockResolvedValueOnce({ value: 100001 })
        .mockResolvedValueOnce({ value: 100002 });

      const billA = {
        id: 'bill-a',
        billNo: 'BILL-100001',
        totalAmount: 1500,
        status: 'PAID',
        items: [],
        patient: {},
        payments: [],
      };
      const billB = {
        id: 'bill-b',
        billNo: 'BILL-100002',
        totalAmount: 1500,
        status: 'PAID',
        items: [],
        patient: {},
        payments: [],
      };

      mockTx.bill.create
        .mockResolvedValueOnce(billA)
        .mockResolvedValueOnce(billB);

      const resultA = await service.create(createBillData(PATIENT_A_ID));
      const resultB = await service.create(createBillData(PATIENT_B_ID));

      expect(resultA.billNo).toBe('BILL-100001');
      expect(resultB.billNo).toBe('BILL-100002');
      expect(mockTx.bill.create).toHaveBeenCalledTimes(2);
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // FINDALL — Filtering by date, patient, client
  // ═══════════════════════════════════════════════════════════════

  describe('findAll()', () => {
    it('should return bills with light mode mapping', async () => {
      prismaMock.bill.findMany.mockResolvedValue([
        {
          id: 'bill-1',
          billNo: 'BILL-100001',
          totalAmount: 1500,
          status: 'PAID',
          billedAt: new Date('2026-08-20'),
          patient: { id: PATIENT_A_ID, patientId: 'P001' },
          payments: [{ amount: 1500, paymentMode: 'Cash' }],
          items: [
            {
              test: {
                name: 'CBC',
                dept: { name: 'Hematology' },
                parameters: [],
              },
            },
          ],
          workflow: {
            currentStage: 'dispatched',
            totalItems: 2,
            completedItems: 2,
          },
        },
      ]);

      const result = await service.findAll(1, 50, true);

      expect(result).toHaveLength(1);
      expect(result[0].patient.patientId).toBe('P001');
      expect(result[0].items[0].test.department).toBe('Hematology');
    });

    it('should filter bills by patientId', async () => {
      prismaMock.bill.findMany.mockResolvedValue([]);

      await service.findAll(1, 50, false, PATIENT_A_ID);

      expect(prismaMock.bill.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ patientId: PATIENT_A_ID }),
        }),
      );
    });

    it('should filter bills by date range', async () => {
      prismaMock.bill.findMany.mockResolvedValue([]);

      await service.findAll(
        1,
        50,
        false,
        undefined,
        '2026-08-01',
        '2026-08-31',
      );

      expect(prismaMock.bill.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            billedAt: expect.objectContaining({
              gte: expect.any(Date),
              lte: expect.any(Date),
            }),
          }),
        }),
      );
    });

    it('should filter bills by clientId (matching bill or patient client)', async () => {
      prismaMock.bill.findMany.mockResolvedValue([]);

      await service.findAll(
        1,
        50,
        false,
        undefined,
        undefined,
        undefined,
        CLIENT_ID,
      );

      expect(prismaMock.bill.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [{ clientId: CLIENT_ID }, { patient: { clientId: CLIENT_ID } }],
          }),
        }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // SAMPLE COLLECTION — Two patients
  // ═══════════════════════════════════════════════════════════════

  describe('collectSample()', () => {
    it('should collect sample for Patient A bill item', async () => {
      prismaMock.billItem.findUnique.mockResolvedValue({
        id: 'item-a',
        billId: 'bill-a',
        bill: { id: 'bill-a', labNo: '000001' },
      });
      mockTx.billItem.update.mockResolvedValue({
        id: 'item-a',
        status: 'collected',
      });

      const result = await service.collectSample('item-a', '000001', 'Nurse A');

      expect(result.status).toBe('collected');
      expect(mockTx.specimen.create).toHaveBeenCalled();
    });

    it('should generate lab number on first collection if not present', async () => {
      prismaMock.billItem.findUnique.mockResolvedValue({
        id: 'item-b',
        billId: 'bill-b',
        bill: { id: 'bill-b', labNo: null },
      });
      mockTx.billItem.update.mockResolvedValue({
        id: 'item-b',
        status: 'collected',
      });

      const result = await service.collectSample(
        'item-b',
        undefined,
        'Nurse B',
      );

      expect(result.status).toBe('collected');
      // Lab number counter should be initialized and incremented
      expect(mockTx.counter.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'lab_no' } }),
      );
      // Bill should be updated with the new lab number
      expect(mockTx.bill.update).toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // ITEM CANCELLATION — Refund flow
  // ═══════════════════════════════════════════════════════════════

  describe('cancelItem()', () => {
    it('should cancel an item and create a refund payment', async () => {
      prismaMock.billItem.findUnique.mockResolvedValue({
        id: 'item-1',
        billId: 'bill-1',
        status: 'pending',
        bill: { id: 'bill-1' },
      });
      mockTx.billItem.update.mockResolvedValue({
        id: 'item-1',
        status: 'cancelled',
      });
      // Remaining items after cancellation
      mockTx.billItem.findMany.mockResolvedValue([{ id: 'item-2' }]);

      const result = await service.cancelItem(
        'item-1',
        'Patient request',
        'Receptionist',
        500,
      );

      expect(result.status).toBe('cancelled');
      expect(mockTx.payment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            amount: -500,
            paymentMode: 'Refund',
          }),
        }),
      );
      expect(mockTx.resultStatusHistory.create).toHaveBeenCalled();
    });

    it('should mark bill as CANCELLED when all items are cancelled', async () => {
      prismaMock.billItem.findUnique.mockResolvedValue({
        id: 'item-last',
        billId: 'bill-1',
        status: 'pending',
        bill: { id: 'bill-1' },
      });
      mockTx.billItem.update.mockResolvedValue({
        id: 'item-last',
        status: 'cancelled',
      });
      // No remaining items
      mockTx.billItem.findMany.mockResolvedValue([]);

      await service.cancelItem('item-last', 'Test cancelled', 'Admin', 800);

      expect(mockTx.bill.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'bill-1' },
          data: { status: 'CANCELLED' },
        }),
      );
    });

    it('should throw NotFoundException for invalid bill item', async () => {
      prismaMock.billItem.findUnique.mockResolvedValue(null);

      await expect(
        service.cancelItem('nonexistent', 'reason', 'user'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('repeated / concurrent requests', () => {
    it('collecting an already-collected item is a no-op (no new lab number)', async () => {
      prismaMock.billItem.findUnique.mockResolvedValue({
        id: 'item-a',
        billId: 'bill-a',
        status: 'collected',
        bill: { id: 'bill-a', labNo: null },
      });
      const result = await service.collectSample('item-a', undefined, 'Nurse');
      expect(result.status).toBe('collected');
      expect(mockTx.counter.update).not.toHaveBeenCalled();
      expect(mockTx.billItem.update).not.toHaveBeenCalled();
      expect(mockTx.specimen.create).not.toHaveBeenCalled();
    });

    it('never moves a resulted item back to collected', async () => {
      prismaMock.billItem.findUnique.mockResolvedValue({
        id: 'item-a',
        billId: 'bill-a',
        status: 'verified',
        bill: { id: 'bill-a', labNo: '000001' },
      });
      await service.collectSample('item-a', undefined, 'Nurse');
      expect(mockTx.billItem.update).not.toHaveBeenCalled();
    });

    it('refuses to collect a cancelled item', async () => {
      prismaMock.billItem.findUnique.mockResolvedValue({
        id: 'item-a',
        billId: 'bill-a',
        status: 'cancelled',
        bill: { id: 'bill-a', labNo: null },
      });
      await expect(
        service.collectSample('item-a', undefined, 'Nurse'),
      ).rejects.toThrow(ConflictException);
    });

    it('a second cancel of the same item is rejected (no double refund)', async () => {
      prismaMock.billItem.findUnique.mockResolvedValue({
        id: 'item-1',
        billId: 'bill-1',
        status: 'cancelled',
      });
      await expect(
        service.cancelItem('item-1', 'again', 'Receptionist', 500),
      ).rejects.toThrow(ConflictException);
      expect(mockTx.payment.create).not.toHaveBeenCalled();
    });

    it('cancelling keeps the specimen and its results (marks it rejected)', async () => {
      prismaMock.billItem.findUnique.mockResolvedValue({
        id: 'item-1',
        billId: 'bill-1',
        status: 'dispatched',
      });
      mockTx.billItem.update.mockResolvedValue({
        id: 'item-1',
        status: 'cancelled',
      });
      await service.cancelItem('item-1', 'wrong test', 'Admin');
      expect(mockTx.specimen.deleteMany).not.toHaveBeenCalled();
      expect(mockTx.specimen.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { billItemId: 'item-1' },
          data: expect.objectContaining({ status: 'REJECTED' }),
        }),
      );
    });

    it('undo collection is refused once results exist', async () => {
      prismaMock.billItem.findUnique.mockResolvedValue({
        id: 'item-1',
        billId: 'bill-1',
        status: 'collected',
      });
      mockTx.testResult.count.mockResolvedValue(1);
      await expect(service.undoCollection('item-1')).rejects.toThrow(
        ConflictException,
      );
      expect(mockTx.specimen.deleteMany).not.toHaveBeenCalled();
    });

    it('undo collection is refused for a verified item', async () => {
      prismaMock.billItem.findUnique.mockResolvedValue({
        id: 'item-1',
        billId: 'bill-1',
        status: 'verified',
      });
      await expect(service.undoCollection('item-1')).rejects.toThrow(
        ConflictException,
      );
    });

    it('rejects a bill whose discount exceeds the subtotal', async () => {
      prismaMock.patient.findUnique.mockResolvedValue({ clientId: null });
      await expect(
        service.create({
          patientId: 'p',
          totalAmount: -200,
          items: [{ testId: 't', price: 100, discount: 0, netAmount: 100 }],
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockTx.bill.create).not.toHaveBeenCalled();
    });

    it('rejects negative item amounts', async () => {
      await expect(
        service.create({
          patientId: 'p',
          items: [{ testId: 't', price: -100, discount: 0, netAmount: -100 }],
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // UNDO COLLECTION
  // ═══════════════════════════════════════════════════════════════

  describe('undoCollection()', () => {
    it('should reset a collected item back to pending', async () => {
      prismaMock.billItem.findUnique.mockResolvedValue({
        id: 'item-1',
        billId: 'bill-1',
        status: 'collected',
      });
      mockTx.billItem.update.mockResolvedValue({
        id: 'item-1',
        status: 'pending',
      });

      const result = await service.undoCollection('item-1');

      expect(result.status).toBe('pending');
      expect(mockTx.specimen.deleteMany).toHaveBeenCalledWith({
        where: { billItemId: 'item-1' },
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // FIND ONE
  // ═══════════════════════════════════════════════════════════════

  describe('findOne()', () => {
    it('should return a bill with computed payment status', async () => {
      prismaMock.bill.findUnique.mockResolvedValue({
        id: 'bill-1',
        totalAmount: 1000,
        status: 'UNPAID',
        patient: {},
        refDoctorRef: null,
        payments: [{ amount: 1000 }],
        items: [],
        workflow: null,
      });

      const result = await service.findOne('bill-1');

      expect(result.id).toBe('bill-1');
      expect(result.status).toBe('PAID'); // Computed: totalPaid (1000) >= totalAmount (1000)
    });

    it('should throw NotFoundException for unknown bill', async () => {
      prismaMock.bill.findUnique.mockResolvedValue(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // COUNTERS
  // ═══════════════════════════════════════════════════════════════

  describe('getCounters() / setCounters()', () => {
    it('should return current counter values', async () => {
      prismaMock.counter.findUnique
        .mockResolvedValueOnce({ id: 'bill_no', value: 100150 })
        .mockResolvedValueOnce({ id: 'lab_no', value: 100200 });

      const result = await service.getCounters();

      expect(result.bill_no).toBe(100150);
      expect(result.lab_no).toBe(100200);
    });
  });
});
