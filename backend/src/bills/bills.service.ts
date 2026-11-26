import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import dayjs from 'dayjs';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { BillWorkflowService } from '../bill-workflow/bill-workflow.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';

/** Compute payment status from payments vs total amount.
 *  Preserves 'CANCELLED' from the DB if explicitly set (e.g. all items cancelled). */
function computePaymentStatus(
  totalAmount: number,
  payments: { amount: number }[],
  dbStatus?: string,
): string {
  if (dbStatus === 'CANCELLED') return 'CANCELLED';
  const totalPaid = payments.reduce(
    (sum, p) => sum + Math.max(0, p.amount ?? 0),
    0,
  );
  if (totalPaid >= totalAmount) return 'PAID';
  if (totalPaid > 0) return 'PARTIAL';
  return 'UNPAID';
}

@Injectable()
export class BillsService {
  private readonly logger = new Logger(BillsService.name);
  constructor(
    private prisma: PrismaService,
    private workflow: BillWorkflowService,
    private auditLog: AuditLogsService,
  ) {}

  async create(data: any) {
    const {
      patientId,
      items,
      payments,
      clientId,
      // Server-owned columns: never accept them from the request body.
      status: _clientStatus,
      printCount: _printCount,
      reportPrintCount: _reportPrintCount,
      version: _version,
      deletedAt: _deletedAt,
      labNo: _labNo,
      ...billData
    } = data;
    void _clientStatus;
    void _printCount;
    void _reportPrintCount;
    void _version;
    void _deletedAt;
    void _labNo;

    // ── Validate money server-side (the client form can produce negatives) ──
    const round2 = (n: number) => Math.round(n * 100) / 100;
    if (!Array.isArray(items) || items.length === 0) {
      throw new BadRequestException('A bill needs at least one test item');
    }
    for (const it of items) {
      const price = Number(it.price);
      const disc = Number(it.discount ?? 0);
      const net = Number(it.netAmount);
      if (![price, disc, net].every(Number.isFinite)) {
        throw new BadRequestException('Item amounts must be numbers');
      }
      if (price < 0 || disc < 0 || net < 0) {
        throw new BadRequestException(
          'Item price, discount and net amount cannot be negative',
        );
      }
    }
    for (const p of payments || []) {
      if (!Number.isFinite(Number(p.amount)) || Number(p.amount) < 0) {
        throw new BadRequestException('Payment amounts cannot be negative');
      }
    }
    // Subtotal is always the sum of item net amounts.
    billData.subTotal = round2(
      items.reduce((s: number, it: any) => s + Number(it.netAmount), 0),
    );
    const requestedTotal =
      billData.totalAmount === undefined || billData.totalAmount === null
        ? billData.subTotal
        : round2(Number(billData.totalAmount));
    if (
      !Number.isFinite(requestedTotal) ||
      requestedTotal < 0 ||
      requestedTotal > billData.subTotal + 0.005
    ) {
      throw new BadRequestException(
        'Total amount must be between 0 and the subtotal (discount larger than the bill?)',
      );
    }
    billData.totalAmount = requestedTotal;
    if (billData.discount !== undefined && Number(billData.discount) < 0) {
      throw new BadRequestException('Discount cannot be negative');
    }

    // Compute values that don't need DB access (before the transaction)
    const totalPaid = (payments || []).reduce(
      (sum, p: any) => sum + Math.max(0, p.amount ?? 0),
      0,
    );
    const computedStatus =
      totalPaid >= billData.totalAmount
        ? 'PAID'
        : totalPaid > 0
          ? 'PARTIAL'
          : 'UNPAID';

    // Referring client now lives on the patient (set at registration).
    // If no clientId is supplied at billing time, inherit it from the patient.
    let resolvedClientId = clientId;
    if (!resolvedClientId) {
      const patient = await this.prisma.patient.findUnique({
        where: { id: patientId },
        select: { clientId: true },
      });
      resolvedClientId = patient?.clientId || undefined;
    }
    const clientConnect = resolvedClientId
      ? { client: { connect: { id: resolvedClientId } } }
      : {};
    const billedAt = billData.billedAt
      ? new Date(billData.billedAt)
      : new Date();
    const billedAtBS = billData.billedAtBS || null;

    // ── Atomic transaction: counter increment + bill creation ─────────
    const bill = await this.prisma.$transaction(async (tx) => {
      // Generate billNo inside transaction (skip counter if caller provided one)
      let billNo = billData.billNo;
      if (!billNo) {
        await tx.counter.upsert({
          where: { id: 'bill_no' },
          create: { id: 'bill_no', value: 100000 },
          update: {},
        });
        const counterResult = await tx.counter.update({
          where: { id: 'bill_no' },
          data: { value: { increment: 1 } },
        });
        billNo = `BILL-${counterResult.value.toString().padStart(6, '0')}`;
      }

      return tx.bill.create({
        data: {
          ...billData,
          billedAt,
          billedAtBS: billedAtBS || undefined,
          status: computedStatus,
          billNo,
          ...clientConnect,
          patient: { connect: { id: patientId } },
          items: {
            create: items.map((item: any) => ({
              testId: item.testId,
              price: item.price,
              discount: item.discount || 0,
              netAmount: item.netAmount,
              status: 'pending',
            })),
          },
          ...(payments && payments.length > 0
            ? {
                payments: {
                  create: payments.map((p: any) => ({
                    amount: p.amount,
                    paymentMode: p.paymentMode || 'Cash',
                    transactionId: p.transactionId || null,
                    collectedBy: p.collectedBy || 'System',
                  })),
                },
              }
            : {}),
        },
        include: {
          items: {
            include: {
              test: {
                include: {
                  parameters: { orderBy: { sortOrder: 'asc' } },
                },
              },
            },
          },
          patient: true,
          payments: true,
        },
      });
    });

    // ── Side effects (outside transaction — safe to retry) ─────────
    await this.workflow.updateWorkflow(
      bill.id,
      data.collectedBy || 'System',
      'Bill created',
    );

    await this.auditLog
      .log(
        data._userId || data.collectedBy || 'system',
        'BILL_CREATED',
        'bill',
        bill.id,
        {
          billNo: bill.billNo,
          totalAmount: bill.totalAmount,
          itemCount: items?.length || 0,
        },
        data._ip,
      )
      .catch(() => {});

    return bill;
  }

  async findAll(
    page = 1,
    limit = 50,
    light = false,
    patientId?: string,
    startDate?: string,
    endDate?: string,
    clientId?: string,
  ) {
    const skip = (page - 1) * limit;
    const where = this.buildListWhere(patientId, startDate, endDate, clientId);
    return this.findAllWhere(where, skip, limit, light);
  }

  /** Total number of bills matching the list filters (for pagination). */
  countAll(
    patientId?: string,
    startDate?: string,
    endDate?: string,
    clientId?: string,
  ) {
    return this.prisma.bill.count({
      where: this.buildListWhere(patientId, startDate, endDate, clientId),
    });
  }

  private buildListWhere(
    patientId?: string,
    startDate?: string,
    endDate?: string,
    clientId?: string,
  ): Prisma.BillWhereInput {
    // Soft-deleted bills are hidden everywhere (the reporting views already do this).
    const where: Prisma.BillWhereInput = { deletedAt: null };
    if (patientId) where.patientId = patientId;
    // Optional billed-date range filter (e.g. "only today's patients" in Sample Collection)
    if (startDate || endDate) {
      where.billedAt = {};
      if (startDate)
        where.billedAt.gte = dayjs(startDate).startOf('day').toDate();
      if (endDate) where.billedAt.lte = dayjs(endDate).endOf('day').toDate();
    }
    // Optional referring-client filter — also match the patient's client so bills
    // created before the client field existed (or re-assigned later) still appear.
    if (clientId) {
      where.OR = [{ clientId }, { patient: { clientId } }];
    }
    return where;
  }

  private async findAllWhere(
    where: Prisma.BillWhereInput,
    skip: number,
    limit: number,
    light: boolean,
  ) {
    if (light) {
      // ── Lightweight list mode ───────────────────────────────────
      // Used by Sample Collection & Result Entry pages — avoids deep includes
      // that fetch all parameter results for every bill.
      const bills = await this.prisma.bill.findMany({
        skip,
        take: limit,
        where,
        include: {
          patient: {
            select: {
              id: true,
              patientId: true,
              title: true,
              firstName: true,
              lastName: true,
              mobile: true,
              age: true,
              ageUnit: true,
              sex: true,
              bloodGroup: true,
              refDoctorId: true,
              clientId: true,
              client: { select: { id: true, name: true } },
            },
          },
          payments: {
            select: { id: true, amount: true, paymentMode: true },
          },
          items: {
            orderBy: { test: { sortOrder: 'asc' } },
            include: {
              test: {
                include: {
                  dept: { select: { name: true } },
                  parameters: { orderBy: { sortOrder: 'asc' } },
                },
              },
              specimen: {
                select: {
                  id: true,
                  status: true,
                  testResults: {
                    select: {
                      id: true,
                      status: true,
                      remarks: true,
                    },
                  },
                },
              },
            },
          },
          workflow: {
            select: {
              currentStage: true,
              totalItems: true,
              completedItems: true,
            },
          },
        },
        orderBy: { billedAt: 'desc' },
      });

      // Map to attach computed fields and derive payment status
      return (bills as any[]).map((bill: any) => ({
        ...bill,
        status: computePaymentStatus(
          bill.totalAmount,
          bill.payments || [],
          bill.status,
        ),
        patient: {
          ...bill.patient,
          refDoctor: null, // refDoctor from legacy text field not available in select
        },
        items: bill.items.map((item: any) => ({
          ...item,
          test: {
            ...item.test,
            department: item.test?.dept?.name || 'Unknown',
          },
        })),
      }));
    }

    // ── Full detail mode (used by Bill details view) ─────────────
    // Also paginated to prevent huge queries
    const bills = await this.prisma.bill.findMany({
      skip,
      take: limit,
      where,
      include: {
        patient: {
          include: {
            refDoctorRef: { select: { id: true, name: true } },
          },
        },
        payments: true,
        workflow: {
          select: {
            currentStage: true,
            totalItems: true,
            completedItems: true,
          },
        },
        items: {
          orderBy: { test: { sortOrder: 'asc' } },
          include: {
            test: {
              include: {
                dept: { select: { name: true } },
                parameters: { orderBy: { sortOrder: 'asc' } },
              },
            },
            specimen: {
              include: {
                testResults: {
                  include: {
                    parameterResults: {
                      include: { parameter: true },
                      orderBy: { parameter: { sortOrder: 'asc' } },
                    },
                    cultureFindings: {
                      include: {
                        organism: true,
                        astResults: {
                          include: { antibiotic: true },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { billedAt: 'desc' },
    });

    return bills.map((bill) => ({
      ...bill,
      status: computePaymentStatus(
        bill.totalAmount,
        bill.payments || [],
        bill.status,
      ),
      patient: {
        ...bill.patient,
        refDoctor: bill.patient.refDoctorRef?.name || null,
      },
      items: (bill.items || []).map((item: any) => ({
        ...item,
        test: {
          ...item.test,
          department: item.test?.dept?.name || 'Unknown',
        },
      })),
    }));
  }

  async findOne(id: string) {
    const bill = await this.prisma.bill.findFirst({
      where: { id, deletedAt: null },
      include: {
        patient: {
          include: {
            refDoctorRef: { select: { id: true, name: true } },
          },
        },
        payments: true,
        workflow: {
          select: {
            currentStage: true,
            totalItems: true,
            completedItems: true,
          },
        },
        items: {
          orderBy: { test: { sortOrder: 'asc' } },
          include: {
            test: {
              include: {
                dept: { select: { name: true } },
                parameters: { orderBy: { sortOrder: 'asc' } },
              },
            },
            specimen: {
              include: {
                testResults: {
                  include: {
                    parameterResults: {
                      include: { parameter: true },
                      orderBy: { parameter: { sortOrder: 'asc' } },
                    },
                    cultureFindings: {
                      include: {
                        organism: true,
                        astResults: {
                          include: { antibiotic: true },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!bill) {
      throw new NotFoundException(`Bill with ID ${id} not found`);
    }
    return {
      ...bill,
      status: computePaymentStatus(
        bill.totalAmount,
        bill.payments || [],
        bill.status,
      ),
      patient: {
        ...bill.patient,
        refDoctor: bill.patient.refDoctorRef?.name || null,
      },
      items: (bill.items || []).map((item: any) => ({
        ...item,
        test: {
          ...item.test,
          department: item.test?.dept?.name || 'Unknown',
        },
      })),
    };
  }

  /**
   * Update the payment status with optimistic locking.
   * Pass `expectedVersion` (the `version` the caller last read) to fail with
   * 409 instead of silently overwriting a concurrent change. Callers that
   * don't send a version keep the old last-write-wins behavior.
   */
  async updateStatus(id: string, status: string, expectedVersion?: number) {
    // (Prisma 5 cannot filter non-unique fields in WhereUniqueInput, so we
    // use updateMany + count and re-read the row afterwards.)
    const result = await this.prisma.bill.updateMany({
      where:
        typeof expectedVersion === 'number'
          ? { id, version: expectedVersion }
          : { id },
      data: { status, version: { increment: 1 } },
    });

    if (result.count === 0) {
      const exists = await this.prisma.bill.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!exists) throw new NotFoundException(`Bill with ID ${id} not found`);
      throw new ConflictException(
        'This bill was just modified by someone else. Reload the bill and try again.',
      );
    }

    return this.prisma.bill.findUnique({
      where: { id },
      include: { patient: true, payments: true },
    });
  }

  /**
   * Register a bill print. Increments the print copy counter and returns the
   * new copy number (the copy that the printed bill should display).
   */
  async registerPrint(id: string) {
    const bill = await this.prisma.bill.findUnique({ where: { id } });
    if (!bill) throw new NotFoundException(`Bill with ID ${id} not found`);

    const updated = await this.prisma.bill.update({
      where: { id },
      data: { printCount: { increment: 1 } },
    });

    return { copyNo: updated.printCount };
  }

  async findCancelled(startDate?: Date, endDate?: Date) {
    // Build date filter for cancellation history
    const historyWhere: any = { toStatus: 'cancelled' };
    if (startDate || endDate) {
      historyWhere.createdAt = {};
      if (startDate) historyWhere.createdAt.gte = startDate;
      if (endDate) historyWhere.createdAt.lte = endDate;
    }

    // Fetch cancellation reasons from result_status_history
    const reasonMap = new Map<
      string,
      { reason: string; cancelledBy: string; cancelledAt: Date }
    >();
    try {
      const cancellationHistory = await (
        this.prisma as any
      ).resultStatusHistory.findMany({
        where: historyWhere,
        select: {
          billItemId: true,
          reason: true,
          changedBy: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      for (const h of cancellationHistory) {
        if (!reasonMap.has(h.billItemId)) {
          reasonMap.set(h.billItemId, {
            reason: h.reason || 'No reason provided',
            cancelledBy: h.changedBy || 'Unknown',
            cancelledAt: h.createdAt,
          });
        }
      }
    } catch (err) {
      this.logger.error(
        `Failed to fetch cancellation history: ${err instanceof Error ? err.message : err}`,
      );
      // Continue with empty reasonMap — cancelled items will still show
    }

    // Find all bill items that have been cancelled
    const cancelledItems = await this.prisma.billItem.findMany({
      where: { status: 'cancelled' },
      include: {
        bill: {
          include: {
            patient: {
              select: {
                id: true,
                patientId: true,
                title: true,
                firstName: true,
                lastName: true,
                mobile: true,
                age: true,
                ageUnit: true,
                sex: true,
              },
            },
            payments: {
              select: {
                id: true,
                amount: true,
                paymentMode: true,
                transactionId: true,
                collectedBy: true,
                createdAt: true,
              },
            },
          },
        },
        test: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
      },
      orderBy: { bill: { billedAt: 'desc' } },
    });

    return cancelledItems.map((item) => {
      const cancelInfo = reasonMap.get(item.id);
      return {
        id: item.id,
        billId: item.billId,
        billNo: item.bill.billNo,
        labNo: item.bill.labNo,
        billedAt: item.bill.billedAt,
        billStatus: item.bill.status,
        test: item.test,
        price: item.price,
        discount: item.discount,
        netAmount: item.netAmount,
        patient: item.bill.patient,
        patientName:
          `${item.bill.patient.title || ''} ${item.bill.patient.firstName} ${item.bill.patient.lastName}`.trim(),
        reason: cancelInfo?.reason || null,
        cancelledBy: cancelInfo?.cancelledBy || 'Unknown',
        cancelledAt: cancelInfo?.cancelledAt || null,
        // Find refund payments for this bill (negative amount = refund)
        refunds: item.bill.payments
          .filter((p) => p.paymentMode === 'Refund')
          .map((p) => ({
            id: p.id,
            amount: Math.abs(p.amount),
            collectedBy: p.collectedBy,
            createdAt: p.createdAt,
          })),
        // Sum all refund amounts for convenience
        totalRefund: item.bill.payments
          .filter((p) => p.paymentMode === 'Refund')
          .reduce((sum, p) => sum + Math.abs(p.amount), 0),
      };
    });
  }

  // generateNextLabNo and generateNextBillNo are now inlined inside their
  // respective $transaction blocks for atomicity (see create() and collectSample()).

  /**
   * Lock a bill item row (and return its current state) for the rest of the
   * transaction. Concurrent collect / cancel / undo calls on the same item are
   * serialised here, so every decision below is made on fresh data.
   */
  private async lockBillItem(tx: Prisma.TransactionClient, billItemId: string) {
    const rows = await tx.$queryRaw<
      { id: string; billId: string; status: string }[]
    >`SELECT "id", "billId", "status" FROM "bill_items" WHERE "id" = ${billItemId} FOR UPDATE`;
    if (rows.length === 0) throw new NotFoundException('Bill item not found');
    return rows[0];
  }

  async collectSample(
    billItemId: string,
    labNo?: string,
    collectedBy?: string,
  ) {
    const {
      item: collectedItem,
      changed,
      billId,
    } = await this.prisma.$transaction(async (tx) => {
      const item = await this.lockBillItem(tx, billItemId);

      if (item.status === 'cancelled') {
        throw new ConflictException(
          'This test has been cancelled and cannot be collected',
        );
      }
      if (item.status !== 'pending') {
        // Already collected (double click, two technicians, retried request):
        // idempotent no-op. Never move a resulted item back to "collected".
        const current = await tx.billItem.findUniqueOrThrow({
          where: { id: billItemId },
        });
        return { item: current, changed: false, billId: item.billId };
      }

      // Lock the bill row so parallel collections of different items on the
      // same new bill share ONE lab number instead of each burning a counter
      // value and the last writer winning.
      const [bill] = await tx.$queryRaw<{ labNo: string | null }[]>`
          SELECT "labNo" FROM "bills" WHERE "id" = ${item.billId} FOR UPDATE`;

      let finalLabNo = bill?.labNo || labNo;
      if (!finalLabNo) {
        await tx.counter.upsert({
          where: { id: 'lab_no' },
          create: { id: 'lab_no', value: 100000 },
          update: {},
        });
        const counterResult = await tx.counter.update({
          where: { id: 'lab_no' },
          data: { value: { increment: 1 } },
        });
        finalLabNo = counterResult.value.toString().padStart(6, '0');
      }
      if (!bill?.labNo) {
        await tx.bill.update({
          where: { id: item.billId },
          data: { labNo: finalLabNo },
        });
      }

      const now = new Date();
      const updatedItem = await tx.billItem.update({
        where: { id: billItemId },
        data: {
          status: 'collected',
          collectedAt: now,
          collectedBy: collectedBy || 'System',
        },
      });

      // billItemId is unique on specimens: upsert can never duplicate.
      await tx.specimen.upsert({
        where: { billItemId },
        update: {},
        create: {
          billItemId,
          barcode: `${finalLabNo}-${billItemId.slice(0, 8)}`,
          specimenType: 'Unknown',
          status: 'COLLECTED',
          collectedAt: now,
          collectedBy: collectedBy || 'System',
        },
      });

      return { item: updatedItem, changed: true, billId: item.billId };
    });

    if (changed) {
      // Side effect: workflow update (outside transaction — uses this.prisma)
      await this.workflow.updateWorkflow(
        billId,
        collectedBy,
        `Sample collected: ${billItemId}`,
      );
    }

    return collectedItem;
  }

  async cancelItem(
    billItemId: string,
    reason: string,
    cancelledBy: string,
    refundAmount?: number,
  ) {
    const { updated, billId } = await this.prisma.$transaction(async (tx) => {
      const item = await this.lockBillItem(tx, billItemId);

      // Second cancel (double click / retry) must not create a second refund.
      if (item.status === 'cancelled') {
        throw new ConflictException('This test is already cancelled');
      }

      const updated = await tx.billItem.update({
        where: { id: billItemId },
        data: { status: 'cancelled' },
      });

      if (refundAmount && refundAmount > 0) {
        await tx.payment.create({
          data: {
            billId: item.billId,
            amount: -Math.abs(refundAmount),
            paymentMode: 'Refund',
            transactionId: `REFUND-${billItemId.slice(0, 8)}`,
            collectedBy: cancelledBy,
          },
        });

        const remaining = await tx.billItem.count({
          where: { billId: item.billId, status: { not: 'cancelled' } },
        });
        if (remaining === 0) {
          await tx.bill.update({
            where: { id: item.billId },
            data: { status: 'CANCELLED' },
          });
        }
      }

      await tx.resultStatusHistory.create({
        data: {
          billItemId,
          fromStatus: item.status,
          toStatus: 'cancelled',
          changedBy: cancelledBy,
          reason: reason || null,
        },
      });

      // Keep the specimen and any entered/verified/dispatched results: they are
      // clinical records. Deleting the specimen used to CASCADE away every
      // result value. Mark the specimen rejected instead.
      await tx.specimen.updateMany({
        where: { billItemId },
        data: {
          status: 'REJECTED',
          rejectionReason: `Test cancelled${reason ? `: ${reason}` : ''}`,
        },
      });

      return { updated, billId: item.billId };
    });

    await this.workflow.updateWorkflow(
      billId,
      cancelledBy,
      `Item cancelled: ${billItemId} - ${reason}`,
    );

    return updated;
  }

  async undoCollection(billItemId: string) {
    const { undone, billId } = await this.prisma.$transaction(async (tx) => {
      const item = await this.lockBillItem(tx, billItemId);

      if (item.status !== 'collected') {
        throw new ConflictException(
          item.status === 'pending'
            ? 'Sample has not been collected'
            : `Cannot undo collection: test is already ${item.status.replace('_', ' ')}`,
        );
      }

      // Only an empty specimen may be removed. If anyone has started entering
      // results, refuse instead of cascading them away.
      const resultCount = await tx.testResult.count({
        where: { specimen: { billItemId } },
      });
      if (resultCount > 0) {
        throw new ConflictException(
          'Cannot undo collection: results have already been entered for this sample',
        );
      }

      await tx.specimen.deleteMany({ where: { billItemId } });

      const undone = await tx.billItem.update({
        where: { id: billItemId },
        data: { status: 'pending', collectedAt: null, collectedBy: null },
      });
      return { undone, billId: item.billId };
    });

    await this.workflow.updateWorkflow(
      billId,
      'System',
      `Collection undone: ${billItemId}`,
    );

    return undone;
  }

  /**
   * Get current bill_no and lab_no counter values.
   */
  async getCounters() {
    const billCounter = await this.prisma.counter.findUnique({
      where: { id: 'bill_no' },
    });
    const labCounter = await this.prisma.counter.findUnique({
      where: { id: 'lab_no' },
    });
    return {
      bill_no: billCounter?.value || 100000,
      lab_no: labCounter?.value || 100000,
    };
  }

  /**
   * Set custom values for bill_no and/or lab_no counters.
   * Updates the counter to start from the given value on the next increment.
   */
  async setCounters(body: { bill_no?: number; lab_no?: number }) {
    const results: Record<string, number> = {};

    if (body.bill_no !== undefined) {
      await this.prisma.counter.upsert({
        where: { id: 'bill_no' },
        create: { id: 'bill_no', value: body.bill_no },
        update: { value: body.bill_no },
      });
      results.bill_no = body.bill_no;
    }

    if (body.lab_no !== undefined) {
      await this.prisma.counter.upsert({
        where: { id: 'lab_no' },
        create: { id: 'lab_no', value: body.lab_no },
        update: { value: body.lab_no },
      });
      results.lab_no = body.lab_no;
    }

    return {
      success: true,
      message: 'Counter(s) updated. Next number will start from the new value.',
      counters: results,
    };
  }
}
