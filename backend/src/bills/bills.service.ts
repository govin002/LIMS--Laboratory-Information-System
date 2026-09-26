import {
  Injectable,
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
    const { patientId, items, payments, clientId, ...billData } = data;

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
    const where: Prisma.BillWhereInput = {};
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
    const bill = await this.prisma.bill.findUnique({
      where: { id },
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

  async collectSample(
    billItemId: string,
    labNo?: string,
    collectedBy?: string,
  ) {
    const billItem = await this.prisma.billItem.findUnique({
      where: { id: billItemId },
      include: { bill: true },
    });

    if (!billItem) throw new NotFoundException('Bill item not found');

    const collectedItem = await this.prisma.$transaction(async (tx) => {
      // ═══════ LAB NUMBER GENERATION IS NOW INSIDE THE TRANSACTION ═══════
      let finalLabNo = labNo || billItem.bill.labNo;
      if (!finalLabNo) {
        // Counter upsert + increment is atomic with the specimen creation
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

      // Update bill item
      const updatedItem = await tx.billItem.update({
        where: { id: billItemId },
        data: {
          status: 'collected',
          collectedAt: new Date(),
          collectedBy: collectedBy || 'System',
        },
      });

      // Update bill with lab number if it wasn't there
      if (!billItem.bill.labNo) {
        await tx.bill.update({
          where: { id: billItem.billId },
          data: { labNo: finalLabNo },
        });
      }

      // Create specimen record for this collected sample
      const existingSpecimen = await tx.specimen.findFirst({
        where: { billItemId },
      });

      if (!existingSpecimen) {
        await tx.specimen.create({
          data: {
            billItemId,
            barcode: `${finalLabNo}-${billItemId.slice(0, 8)}`,
            specimenType: 'Unknown',
            status: 'COLLECTED',
            collectedAt: new Date(),
            collectedBy: collectedBy || 'System',
          },
        });
      }

      return updatedItem;
    });

    // ── Side effect: workflow update (outside transaction — uses this.prisma)
    await this.workflow.updateWorkflow(
      billItem.billId,
      collectedBy,
      `Sample collected: ${billItemId}`,
    );

    return collectedItem;
  }

  async cancelItem(
    billItemId: string,
    reason: string,
    cancelledBy: string,
    refundAmount?: number,
  ) {
    const billItem = await this.prisma.billItem.findUnique({
      where: { id: billItemId },
      include: { bill: true },
    });

    if (!billItem) throw new NotFoundException('Bill item not found');

    const result = await this.prisma.$transaction(async (tx) => {
      // Mark the bill item as cancelled
      const updated = await tx.billItem.update({
        where: { id: billItemId },
        data: {
          status: 'cancelled',
        },
      });

      // If there's a refund, create a negative payment entry
      if (refundAmount && refundAmount > 0) {
        await tx.payment.create({
          data: {
            billId: billItem.billId,
            amount: -Math.abs(refundAmount),
            paymentMode: 'Refund',
            transactionId: `REFUND-${billItemId.slice(0, 8)}`,
            collectedBy: cancelledBy,
          },
        });

        const remainingItems = await tx.billItem.findMany({
          where: {
            billId: billItem.billId,
            status: { not: 'cancelled' },
          },
        });

        if (remainingItems.length === 0) {
          await tx.bill.update({
            where: { id: billItem.billId },
            data: { status: 'CANCELLED' },
          });
        }
      }

      // Log the cancellation in result status history
      await tx.resultStatusHistory.create({
        data: {
          billItemId,
          fromStatus: billItem.status,
          toStatus: 'cancelled',
          changedBy: cancelledBy,
          reason: reason || null,
        },
      });

      // Remove associated specimen and test results
      await tx.specimen.deleteMany({
        where: { billItemId },
      });

      return updated;
    });

    // Update workflow after cancellation
    await this.workflow.updateWorkflow(
      billItem.billId,
      cancelledBy,
      `Item cancelled: ${billItemId} - ${reason}`,
    );

    return result;
  }

  async undoCollection(billItemId: string) {
    const billItem = await this.prisma.billItem.findUnique({
      where: { id: billItemId },
    });

    if (!billItem) throw new NotFoundException('Bill item not found');

    const undoneItem = await this.prisma.$transaction(async (tx) => {
      // Remove the specimen record
      await tx.specimen.deleteMany({
        where: { billItemId },
      });

      // Reset the bill item
      const updated = await tx.billItem.update({
        where: { id: billItemId },
        data: {
          status: 'pending',
          collectedAt: null,
          collectedBy: null,
        },
      });

      return updated;
    });

    // ── Side effect: workflow update (outside transaction — uses this.prisma)
    await this.workflow.updateWorkflow(
      billItem.billId,
      'System',
      `Collection undone: ${billItemId}`,
    );

    return undoneItem;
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
