import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { BillWorkflowService } from '../bill-workflow/bill-workflow.service';

@Injectable()
export class BillsService {
  private readonly logger = new Logger(BillsService.name);
  constructor(
    private prisma: PrismaService,
    private workflow: BillWorkflowService,
  ) {}

  async create(data: any) {
    const { patientId, items, payments, ...billData } = data;

    // Generate sequential bill number if not provided
    const billNo = billData.billNo || (await this.generateNextBillNo());

    const bill = await this.prisma.bill.create({
        data: {
          ...billData,
          billNo,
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
          // Create payment records from the structured payments array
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

      // Initialize workflow for the new bill
      await this.workflow.updateWorkflow(bill.id, data.collectedBy || 'System', 'Bill created');

      return bill;
    }

  async findAll(page = 1, limit = 50, light = false) {
    const skip = (page - 1) * limit;

    if (light) {
      // ── Lightweight list mode ───────────────────────────────────
      // Used by Sample Collection & Result Entry pages — avoids deep includes
      // that fetch all parameter results for every bill.
      const bills = await this.prisma.bill.findMany({
        skip,
        take: limit,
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
          workflow: { select: { currentStage: true, totalItems: true, completedItems: true } },
        },
        orderBy: { billedAt: 'desc' },
      });

      // Map to attach computed department and refDoctor fields
      return (bills as any[]).map((bill: any) => ({
        ...bill,
        patient: {
          ...bill.patient,
          refDoctor: null, // refDoctor from legacy text field not available in select
        },
        items: bill.items.map((item: any) => ({
          ...item,
          test: {
            ...item.test,
            department: item.test?.dept?.name || 'Unknown',
            methods: null,
            source: null,
            prefix: item.test?.prefix,
            sufix: item.test?.sufix,
          },
        })),
      }));
    }

    // ── Full detail mode (used by Bill details view) ─────────────
    // Also paginated to prevent huge queries
    const bills = await this.prisma.bill.findMany({
      skip,
      take: limit,
      include: {
        patient: {
          include: {
            refDoctorRef: { select: { id: true, name: true } },
          },
        },
        payments: true,
        workflow: { select: { currentStage: true, totalItems: true, completedItems: true } },
        items: {
          orderBy: { test: { sortOrder: 'asc' } },
          include: {
            test: {
              include: {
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

    return bills.map(bill => ({
      ...bill,
      patient: {
        ...bill.patient,
        refDoctor: bill.patient.refDoctorRef?.name || null,
      },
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
        workflow: { select: { currentStage: true, totalItems: true, completedItems: true } },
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

  async updateStatus(id: string, status: string) {
    return this.prisma.bill.update({
      where: { id },
      data: { status },
    });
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
    let reasonMap = new Map<string, { reason: string; cancelledBy: string; cancelledAt: Date }>();
    try {
      const cancellationHistory = await (this.prisma as any).resultStatusHistory.findMany({
        where: historyWhere,
        select: { billItemId: true, reason: true, changedBy: true, createdAt: true },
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
      this.logger.error(`Failed to fetch cancellation history: ${err instanceof Error ? err.message : err}`);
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

    return cancelledItems.map(item => {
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
        patientName: `${item.bill.patient.title || ''} ${item.bill.patient.firstName} ${item.bill.patient.lastName}`.trim(),
        reason: cancelInfo?.reason || null,
        cancelledBy: cancelInfo?.cancelledBy || 'Unknown',
        cancelledAt: cancelInfo?.cancelledAt || null,
        // Find refund payments for this bill (negative amount = refund)
        refunds: item.bill.payments
          .filter(p => p.paymentMode === 'Refund')
          .map(p => ({
            id: p.id,
            amount: Math.abs(p.amount),
            collectedBy: p.collectedBy,
            createdAt: p.createdAt,
          })),
        // Sum all refund amounts for convenience
        totalRefund: item.bill.payments
          .filter(p => p.paymentMode === 'Refund')
          .reduce((sum, p) => sum + Math.abs(p.amount), 0),
      };
    });
  }

  /**
   * Atomic lab number generation using a database counter.
   * The Prisma `increment` operation translates to
   * `UPDATE counters SET value = value + 1 WHERE id = 'lab_no'`
   * which is atomic in PostgreSQL — safe for multi-computer usage.
   */
  async generateNextLabNo() {
    // Ensure counter row exists
    await this.prisma.counter.upsert({
      where: { id: 'lab_no' },
      create: { id: 'lab_no', value: 100000 },
      update: {},
    });

    // Atomic increment — two simultaneous calls get different values
    const result = await this.prisma.counter.update({
      where: { id: 'lab_no' },
      data: { value: { increment: 1 } },
    });

    return result.value.toString().padStart(6, '0');
  }

  /**
   * Atomic bill number generation using a database counter.
   */
  async generateNextBillNo() {
    // Ensure counter row exists
    await this.prisma.counter.upsert({
      where: { id: 'bill_no' },
      create: { id: 'bill_no', value: 100000 },
      update: {},
    });

    const result = await this.prisma.counter.update({
      where: { id: 'bill_no' },
      data: { value: { increment: 1 } },
    });

    return `BILL-${result.value.toString().padStart(6, '0')}`;
  }

  async collectSample(billItemId: string, labNo?: string, collectedBy?: string) {
    const billItem = await this.prisma.billItem.findUnique({
      where: { id: billItemId },
      include: { bill: true },
    });

    if (!billItem) throw new NotFoundException('Bill item not found');

    // Generate serial labNo if not provided and bill doesn't have one
    let finalLabNo = labNo || billItem.bill.labNo;
    if (!finalLabNo) {
      finalLabNo = await this.generateNextLabNo();
    }

    return this.prisma.$transaction(async (tx) => {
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

      // Update workflow after sample collection
      await this.workflow.updateWorkflow(billItem.billId, collectedBy, `Sample collected: ${billItemId}`);

      return updatedItem;
    });
  }

  async cancelItem(billItemId: string, reason: string, cancelledBy: string, refundAmount?: number) {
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
    await this.workflow.updateWorkflow(billItem.billId, cancelledBy, `Item cancelled: ${billItemId} - ${reason}`);

    return result;
  }

  async undoCollection(billItemId: string) {
    const billItem = await this.prisma.billItem.findUnique({
      where: { id: billItemId },
    });

    if (!billItem) throw new NotFoundException('Bill item not found');

    return this.prisma.$transaction(async (tx) => {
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

      // Update workflow after undoing collection
      // Need to get billId from billItem
      await this.workflow.updateWorkflow(billItem.billId, 'System', `Collection undone: ${billItemId}`);

      return updated;
    });
  }

  // ─── Lab Receive / Reject ───────────────────────────────────────

  /**
   * Receive a specimen into the lab — marks it as RECEIVED and records
   * the timestamp. This is the formal "Received in Lab" step between
   * collection and result entry.
   */
  async receiveSpecimen(billItemId: string, receivedBy?: string) {
    const specimen = await this.prisma.specimen.findFirst({
      where: { billItemId },
    });

    if (!specimen) {
      throw new NotFoundException('No specimen found for this bill item. Collect the sample first.');
    }

    if (specimen.status === 'RECEIVED') {
      return specimen; // Already received — idempotent
    }

    if (specimen.status === 'REJECTED') {
      throw new NotFoundException('Cannot receive a rejected specimen.');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.specimen.update({
        where: { id: specimen.id },
        data: {
          status: 'RECEIVED',
          receivedAt: new Date(),
        },
      });

      // Update bill item status to 'collected' if it's still 'pending'
      // (it should already be 'collected' from the collect step)
      const billItem = await tx.billItem.findUnique({
        where: { id: billItemId },
        select: { status: true, billId: true },
      });

      if (billItem && billItem.status === 'pending') {
        await tx.billItem.update({
          where: { id: billItemId },
          data: { status: 'collected', collectedAt: new Date(), collectedBy: receivedBy || 'System' },
        });
      }

      // Log in status history
      await tx.resultStatusHistory.create({
        data: {
          billItemId,
          fromStatus: 'collected',
          toStatus: 'received',
          changedBy: receivedBy || 'System',
          reason: 'Specimen received in lab',
        },
      });

      // Update workflow
      if (billItem) {
        await this.workflow.updateWorkflow(billItem.billId, receivedBy, `Specimen received: ${billItemId}`);
      }

      return updated;
    });
  }

  /**
   * Reject a specimen — marks it as REJECTED with a reason.
   */
  async rejectSpecimen(billItemId: string, reason: string, rejectedBy?: string) {
    const specimen = await this.prisma.specimen.findFirst({
      where: { billItemId },
    });

    if (!specimen) {
      throw new NotFoundException('No specimen found for this bill item.');
    }

    if (specimen.status === 'REJECTED') {
      return specimen; // Already rejected — idempotent
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.specimen.update({
        where: { id: specimen.id },
        data: {
          status: 'REJECTED',
          rejectionReason: reason,
          receivedAt: null, // Not received
        },
      });

      // Log in status history
      await tx.resultStatusHistory.create({
        data: {
          billItemId,
          fromStatus: 'collected',
          toStatus: 'rejected',
          changedBy: rejectedBy || 'System',
          reason: `Specimen rejected: ${reason}`,
        },
      });

      // Update workflow
      const billItem = await tx.billItem.findUnique({
        where: { id: billItemId },
        select: { billId: true },
      });
      if (billItem) {
        await this.workflow.updateWorkflow(billItem.billId, rejectedBy, `Specimen rejected: ${billItemId}`);
      }

      return updated;
    });
  }

  /**
   * Revert a received/rejected specimen back to COLLECTED status.
   */
  async undoReceiveSpecimen(billItemId: string) {
    const specimen = await this.prisma.specimen.findFirst({
      where: { billItemId },
    });

    if (!specimen) {
      throw new NotFoundException('No specimen found for this bill item.');
    }

    if (specimen.status !== 'RECEIVED' && specimen.status !== 'REJECTED') {
      throw new NotFoundException('Specimen is not in RECEIVED or REJECTED status.');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.specimen.update({
        where: { id: specimen.id },
        data: {
          status: 'COLLECTED',
          receivedAt: null,
          rejectionReason: null,
        },
      });

      // Log the revert
      await tx.resultStatusHistory.create({
        data: {
          billItemId,
          fromStatus: specimen.status.toLowerCase(),
          toStatus: 'collected',
          changedBy: 'System',
          reason: 'Specimen receive/reject reverted',
        },
      });

      const billItem = await tx.billItem.findUnique({
        where: { id: billItemId },
        select: { billId: true },
      });
      if (billItem) {
        await this.workflow.updateWorkflow(billItem.billId, 'System', `Specimen receive reverted: ${billItemId}`);
      }

      return updated;
    });
  }
}