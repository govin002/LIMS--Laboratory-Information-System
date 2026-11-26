import { ConflictException } from '@nestjs/common';
import { BillsService } from '../bills/bills.service';
import { PatientsService } from '../patients/patients.service';
import { PrismaService } from '../prisma/prisma.service';
import { BillWorkflowService } from '../bill-workflow/bill-workflow.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';

// ═══════════════════════════════════════════════════════════════════
// Concurrency tests — 20 parallel patients + 20 parallel bills
//
// Simulates the two ID-generation paths under concurrent load:
//
//   1. Bills: counter row-lock emulation. `$transaction` serializes
//      callbacks (like PostgreSQL row locks on the counter row), and
//      `counter.update` mutates shared state atomically inside the
//      serialized section. Verifies every bill gets a UNIQUE,
//      gap-free bill number.
//
//   2. Patients: IDs come from an atomic counter (INSERT … ON CONFLICT
//      DO UPDATE … RETURNING) and are inserted with create(), never
//      upsert, so a collision can never overwrite another patient.
//
//   3. Optimistic locking: stale `version` → 409 Conflict; matching
//      version → success + version bump; no version → legacy behavior.
// ═══════════════════════════════════════════════════════════════════

const N = 20; // parallel callers

function p2002(): Error {
  return Object.assign(
    new Error('Unique constraint failed on the fields: (`patientId`)'),
    {
      code: 'P2002',
    },
  );
}

function p2025(): Error {
  return Object.assign(new Error('Record to update not found.'), {
    code: 'P2025',
  });
}

describe('Concurrency — 20 parallel registrations and billings', () => {
  let auditLogMock: AuditLogsService;

  beforeEach(() => {
    jest.clearAllMocks();
    auditLogMock = {
      log: jest.fn().mockResolvedValue(undefined),
    } as unknown as AuditLogsService;
  });

  // ─────────────────────────────────────────────────────────────
  // 1. Bills — atomic counter inside serialized transactions
  // ─────────────────────────────────────────────────────────────
  describe('BillsService.create() × 20 parallel', () => {
    it('issues 20 unique sequential bill numbers (no collisions)', async () => {
      // Shared counter state — emulates the counters table row
      const counterState = { bill_no: 100000 };
      const createdBills: Array<{ billNo: string }> = [];

      // mockTx — mutations run inside the serialized transaction only
      const mockTx = {
        counter: {
          upsert: jest.fn().mockResolvedValue({}),
          update: jest.fn(async ({ where: { id } }: any) => {
            counterState[id] += 1; // atomic within the serialized tx
            return { value: counterState[id] };
          }),
        },
        bill: {
          create: jest.fn(async ({ data }: any) => {
            createdBills.push({ billNo: data.billNo });
            return {
              id: `bill-${data.billNo}`,
              billNo: data.billNo,
              totalAmount: data.totalAmount,
              status: data.status,
              items: [],
              patient: { id: data.patient?.connect?.id },
              payments: [],
            };
          }),
        },
      };

      // Serialize $transaction callbacks — emulates PostgreSQL taking the
      // row lock on the counter row for the duration of each transaction.
      let chain: Promise<unknown> = Promise.resolve();
      const prismaMock = {
        $transaction: jest.fn((cb: (tx: any) => Promise<any>) => {
          const run = chain.then(() => cb(mockTx));
          chain = run.catch(() => {}); // keep the chain alive on failures
          return run;
        }),
        patient: {
          findUnique: jest.fn().mockResolvedValue({ clientId: null }),
        },
        counter: { findUnique: jest.fn() },
        bill: {
          findMany: jest.fn().mockResolvedValue([]),
          findUnique: jest.fn(),
        },
      } as unknown as PrismaService;

      const workflowMock = {
        updateWorkflow: jest.fn().mockResolvedValue(undefined),
      } as unknown as BillWorkflowService;

      const service = new BillsService(prismaMock, workflowMock, auditLogMock);

      // Fire all 20 bill creations at the same instant
      const results = await Promise.all(
        Array.from({ length: N }, (_, i) =>
          service.create({
            patientId: `patient-${i}`,
            totalAmount: 500,
            subTotal: 500,
            discount: 0,
            items: [
              { testId: `test-${i}`, price: 500, discount: 0, netAmount: 500 },
            ],
            payments: [],
            collectedBy: `user-${i}`,
          }),
        ),
      );

      const billNos = results.map((r) => r.billNo);
      expect(billNos).toHaveLength(N);
      // Every bill number is unique
      expect(new Set(billNos).size).toBe(N);
      // Gap-free sequence from the counter's start value
      const expected = Array.from(
        { length: N },
        (_, i) => `BILL-${100001 + i}`,
      );
      expect([...billNos].sort()).toEqual([...expected].sort());
      // Counter state matches the number of successful increments
      expect(counterState.bill_no).toBe(100000 + N);
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 2. Patients — atomic counter, never upsert
  // ─────────────────────────────────────────────────────────────
  describe('PatientsService.create() × 20 parallel (ID race)', () => {
    /**
     * Emulates PostgreSQL: the counter upsert (INSERT … ON CONFLICT DO UPDATE
     * … RETURNING) is atomic per row, and patients.patientId is UNIQUE so a
     * duplicate INSERT fails with P2002 instead of overwriting.
     */
    function makePrisma(
      seed: Map<string, { patientId: string; firstName: string }>,
    ) {
      let counter: number | null = null;
      const prismaMock = {
        $queryRaw: jest.fn(async () => {
          await new Promise((r) =>
            setTimeout(r, Math.floor(Math.random() * 5)),
          );
          if (counter === null) {
            const yy = new Date().getFullYear().toString().slice(-2);
            const nums = [...seed.keys()]
              .filter((k) => new RegExp(`^${yy}\\d{6}$`).test(k))
              .map((k) => parseInt(k.slice(2), 10));
            counter = (nums.length ? Math.max(...nums) : 100000) + 1;
          } else {
            counter += 1;
          }
          return [{ value: counter }];
        }),
        patient: {
          create: jest.fn(async ({ data }: any) => {
            if (seed.has(data.patientId)) throw p2002();
            const row = { ...data, id: `row-${data.patientId}` };
            seed.set(data.patientId, row);
            return row;
          }),
          upsert: jest.fn(),
        },
        doctor: { findFirst: jest.fn() },
      };
      return prismaMock as unknown as PrismaService & typeof prismaMock;
    }

    it('assigns 20 unique patient IDs to 20 simultaneous registrations', async () => {
      const store = new Map<string, { patientId: string; firstName: string }>();
      const prismaMock = makePrisma(store);
      const service = new PatientsService(prismaMock, auditLogMock);

      const results = await Promise.all(
        Array.from({ length: N }, (_, i) =>
          service.create({
            firstName: `First${i}`,
            lastName: `Last${i}`,
            age: 30,
            sex: 'M',
            mobile: '9800000000',
          } as any),
        ),
      );

      const ids = results.map((r) => r.patientId);
      expect(new Set(ids).size).toBe(N);
      for (const id of ids) expect(id).toMatch(/^\d{2}\d{6}$/);
      // never upsert: an upsert on a colliding ID overwrote another patient
      expect(prismaMock.patient.upsert).not.toHaveBeenCalled();
      expect(store.size).toBe(N);
    });

    it('continues the existing MAX+1 series on first use of the counter', async () => {
      const yy = new Date().getFullYear().toString().slice(-2);
      const store = new Map([
        [`${yy}100041`, { patientId: `${yy}100041`, firstName: 'Old' }],
      ]);
      const service = new PatientsService(makePrisma(store), auditLogMock);
      const p = await service.create({
        firstName: 'A',
        lastName: 'B',
        age: 1,
        sex: 'F',
        mobile: '1',
      } as any);
      expect(p.patientId).toBe(`${yy}100042`);
    });

    it('skips a generated ID that was already taken manually (retry)', async () => {
      const yy = new Date().getFullYear().toString().slice(-2);
      const store = new Map([
        [`${yy}100001`, { patientId: `${yy}100001`, firstName: 'X' }],
      ]);
      const prismaMock = makePrisma(new Map());
      // counter seeded from an empty table -> first draw collides with store
      (prismaMock.patient.create as jest.Mock).mockImplementation(
        async ({ data }: any) => {
          if (store.has(data.patientId)) throw p2002();
          store.set(data.patientId, data);
          return data;
        },
      );
      const service = new PatientsService(prismaMock, auditLogMock);
      const p = await service.create({
        firstName: 'A',
        lastName: 'B',
        age: 1,
        sex: 'F',
        mobile: '1',
      } as any);
      expect(p.patientId).toBe(`${yy}100002`);
      expect(store.get(`${yy}100001`)).toMatchObject({ firstName: 'X' });
    });

    it('rejects (409) instead of overwriting when a supplied patientId exists', async () => {
      const store = new Map([
        ['26999999', { patientId: '26999999', firstName: 'Original' }],
      ]);
      const service = new PatientsService(makePrisma(store), auditLogMock);
      await expect(
        service.create({
          patientId: '26999999',
          firstName: 'Intruder',
          lastName: 'B',
          age: 1,
          sex: 'F',
          mobile: '1',
        } as any),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(store.get('26999999')).toMatchObject({ firstName: 'Original' });
    });

    it('gives up with 409 when every generated ID keeps colliding', async () => {
      const prismaMock = makePrisma(new Map());
      (prismaMock.patient.create as jest.Mock).mockImplementation(async () => {
        throw p2002();
      });
      const service = new PatientsService(prismaMock, auditLogMock);
      await expect(
        service.create({
          firstName: 'A',
          lastName: 'B',
          age: 1,
          sex: 'F',
          mobile: '1',
        } as any),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 3. Optimistic locking — stale version → 409
  // ─────────────────────────────────────────────────────────────
  describe('Optimistic locking (version field)', () => {
    it('patient update with stale version → ConflictException', async () => {
      const ROW_VERSION = 3;
      const prismaMock = {
        patient: {
          // updateMany only matches when the version equals the row's current one
          updateMany: jest.fn(async ({ where }: any) => ({
            count:
              where.version === undefined || where.version === ROW_VERSION
                ? 1
                : 0,
          })),
          findUnique: jest.fn().mockResolvedValue({
            id: 'p1',
            patientId: '26100001',
            firstName: 'New',
            lastName: 'Last',
            version: ROW_VERSION + 1,
          }),
        },
      } as unknown as PrismaService;

      const service = new PatientsService(prismaMock, auditLogMock);

      await expect(
        service.update('p1', { firstName: 'New', version: 2 } as any),
      ).rejects.toThrow(ConflictException);

      // The guard must have used the caller's version in the WHERE clause
      expect(prismaMock.patient.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: 'p1', version: 2 }),
          data: expect.objectContaining({ version: { increment: 1 } }),
        }),
      );
    });

    it('patient update with matching version succeeds and bumps version', async () => {
      const ROW_VERSION = 3;
      const prismaMock = {
        patient: {
          updateMany: jest.fn(async ({ where }: any) => ({
            count:
              where.version === undefined || where.version === ROW_VERSION
                ? 1
                : 0,
          })),
          findUnique: jest.fn().mockResolvedValue({
            id: 'p1',
            patientId: '26100001',
            firstName: 'New',
            lastName: 'Last',
            version: ROW_VERSION + 1,
          }),
        },
      } as unknown as PrismaService;

      const service = new PatientsService(prismaMock, auditLogMock);
      const result = (await service.update('p1', {
        firstName: 'New',
        version: 3,
      } as any))!;

      expect(result.version).toBe(4);
      expect(auditLogMock.log).toHaveBeenCalled();
    });

    it('patient update WITHOUT version keeps legacy last-write-wins behavior', async () => {
      const prismaMock = {
        patient: {
          updateMany: jest.fn(async () => ({ count: 1 })),
          findUnique: jest.fn().mockResolvedValue({
            id: 'p1',
            patientId: '26100001',
            firstName: 'New',
            lastName: 'Last',
            version: 2,
          }),
        },
      } as unknown as PrismaService;

      const service = new PatientsService(prismaMock, auditLogMock);
      await service.update('p1', { firstName: 'New' } as any);

      // No version in the WHERE clause — old clients keep working
      expect(prismaMock.patient.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.not.objectContaining({ version: expect.anything() }),
        }),
      );
    });

    it('patient update for missing row → NotFoundException (not conflict)', async () => {
      const prismaMock = {
        patient: {
          updateMany: jest.fn(async () => ({ count: 0 })),
          findUnique: jest.fn().mockResolvedValue(null), // row does not exist
        },
      } as unknown as PrismaService;

      const service = new PatientsService(prismaMock, auditLogMock);
      await expect(
        service.update('ghost', { firstName: 'X', version: 1 } as any),
      ).rejects.toThrow('not found');
    });

    it('bill updateStatus with stale version → ConflictException; matching → success', async () => {
      const ROW_VERSION = 5;
      let row = {
        id: 'b1',
        status: 'UNPAID',
        version: ROW_VERSION,
        patient: {},
        payments: [],
      };
      const prismaMock = {
        bill: {
          // Emulates the DB: filter on version, apply the write, bump version
          updateMany: jest.fn(async ({ where, data }: any) => {
            const matches =
              where.version === undefined || where.version === row.version;
            if (matches) {
              row = { ...row, ...data, version: row.version + 1 };
            }
            return { count: matches ? 1 : 0 };
          }),
          findUnique: jest.fn(async () => row),
        },
      } as unknown as PrismaService;

      const workflowMock = {
        updateWorkflow: jest.fn(),
      } as unknown as BillWorkflowService;
      const service = new BillsService(prismaMock, workflowMock, auditLogMock);

      // Stale version (row is at 5, caller read 4) → 409, row untouched
      await expect(service.updateStatus('b1', 'PAID', 4)).rejects.toThrow(
        ConflictException,
      );
      expect(row.status).toBe('UNPAID');
      expect(row.version).toBe(ROW_VERSION);

      // Matching version → success, row updated, version bumped
      const ok = await service.updateStatus('b1', 'PAID', 5);
      expect(ok!.version).toBe(6);
      expect(ok!.status).toBe('PAID');

      // No version → legacy behavior still works
      const legacy = await service.updateStatus('b1', 'PARTIAL');
      expect(legacy!.status).toBe('PARTIAL');
      expect(legacy!.version).toBe(7);
    });
  });
});
