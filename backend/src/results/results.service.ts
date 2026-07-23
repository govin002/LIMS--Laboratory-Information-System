import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WorkflowStateMachine, TestResultStatus } from './workflow-state-machine';
import { BillWorkflowService } from '../bill-workflow/bill-workflow.service';

@Injectable()
export class ResultsService {
  constructor(
    private prisma: PrismaService,
    private workflow: BillWorkflowService,
  ) {}

  /**
   * Creates or updates a test result for a bill item.
   *
   * New schema flow:
   *   billItemId → resolve to specimen → test_result (master record)
   *   → test_parameter_results (individual parameter values)
   *
   * Accepts both legacy billItemId and new specimenId for backward compatibility.
   */
  async upsert(billItemId: string, data: any) {
    return this.prisma.$transaction(async (tx) => {
      // 0. Resolve or create specimen from billItemId
      let specimen = await tx.specimen.findFirst({
        where: { billItemId },
      });

      if (!specimen) {
        const billItem = await tx.billItem.findUnique({
          where: { id: billItemId },
          include: { bill: true },
        });
        if (!billItem) {
          throw new NotFoundException(`Bill item ${billItemId} not found`);
        }

        specimen = await tx.specimen.create({
          data: {
            billItemId,
            barcode: billItem.bill.labNo
              ? `${billItem.bill.labNo}-${billItemId.slice(0, 8)}`
              : `AUTO-${billItemId.slice(0, 12)}`,
            specimenType: 'Unknown',
            status: 'COLLECTED',
            collectedAt: new Date(),
            collectedBy: data.performedBy || 'System',
          },
        });
      }

      // 1. Fetch existing result (if any) by specimenId
      const existing = await tx.testResult.findFirst({
        where: { specimenId: specimen.id },
      });

      const currentStatus = WorkflowStateMachine.parse(existing?.status);
      const targetStatus = WorkflowStateMachine.parse(data.status || 'completed');

      // 2. State machine: validate the transition is legal
      WorkflowStateMachine.validateTransition(currentStatus, targetStatus);

      // 3. Build the update payload (resultValue/unit/referenceRange/values removed)
      const updateData: Record<string, unknown> = {
        remarks: data.remarks,
        status: targetStatus,
      };

      // 4. Compute tracking fields based on the target status
      const tracking = WorkflowStateMachine.getTrackingField(targetStatus);
      const existingUserValue = existing
        ? (existing as any)[tracking.userField]
        : null;
      const existingTimestampValue = existing && tracking.timestampField
        ? (existing as any)[tracking.timestampField]
        : null;
      const trackingFields = WorkflowStateMachine.computeTrackingFields(
        targetStatus,
        data[tracking.userField],
        existingUserValue,
        existingTimestampValue,
      );
      Object.assign(updateData, trackingFields);

      // 5. Upsert the result (master record)
      const result = existing
        ? await tx.testResult.update({
            where: { id: existing.id },
            data: updateData,
          })
        : await tx.testResult.create({
            data: {
              specimenId: specimen.id,
              remarks: data.remarks,
              performedBy: data.performedBy || 'System Lab',
              status: targetStatus,
              ...trackingFields,
            },
          });

      // 6. Handle test_parameter_results (replaces old values JSON blob)
      if (data.results && Array.isArray(data.results)) {
        // Delete existing parameter results for this test result
        await tx.testParameterResult.deleteMany({
          where: { testResultId: result.id },
        });

        // Create fresh parameter results from the incoming data
        for (const param of data.results) {
          await tx.testParameterResult.create({
            data: {
              testResultId: result.id,
              parameterId: param.parameterId,
              value: param.value?.toString() ?? null,
              isAbnormal: param.isAbnormal ?? false,
              remarks: param.remarks ?? null,
            },
          });
        }
      }

      // 6b. Handle cultureFindings (microbiology)
      if (data.cultureFindings && Array.isArray(data.cultureFindings)) {
        // Delete existing culture findings for this test result
        const existingCFs = await tx.cultureFinding.findMany({
          where: { testResultId: result.id },
          select: { id: true },
        });
        for (const cf of existingCFs) {
          await tx.astResult.deleteMany({ where: { cultureFindingId: cf.id } });
        }
        await tx.cultureFinding.deleteMany({ where: { testResultId: result.id } });

        // Create fresh culture findings with AST results
        for (const finding of data.cultureFindings) {
          const created = await tx.cultureFinding.create({
            data: {
              testResultId: result.id,
              organismId: finding.organismId,
              growth: finding.growth || null,
              colonyCount: finding.colonyCount || null,
              remarks: finding.remarks || null,
            },
          });

          if (finding.astResults && Array.isArray(finding.astResults)) {
            for (const ast of finding.astResults) {
              await tx.astResult.create({
                data: {
                  cultureFindingId: created.id,
                  antibioticId: ast.antibioticId,
                  susceptibility: ast.susceptibility,
                  micValue: ast.micValue || null,
                },
              });
            }
          }
        }
      }

      // 7. Sync bill_item status to match
      await tx.billItem.update({
        where: { id: billItemId },
        data: { status: WorkflowStateMachine.getBillItemStatus(targetStatus) },
      });

      // 8. Log the status change to the audit history table
      const changedBy = data[tracking.userField] || data.changedBy || null;
      if (!existing || currentStatus !== targetStatus) {
        await tx.resultStatusHistory.create({
          data: {
            billItemId,
            resultId: result.id,
            fromStatus: existing?.status || null,
            toStatus: targetStatus,
            changedBy,
            reason: data.reason || null,
          },
        });
      }

      // 8b. If this was a status change, update bill workflow
      // We capture the billId before the transaction completes
      if (!existing || currentStatus !== targetStatus) {
        const billItem = await tx.billItem.findUnique({
          where: { id: billItemId },
          select: { billId: true },
        });
        if (billItem) {
          await this.workflow.updateWorkflow(billItem.billId, changedBy, `Status changed to: ${targetStatus}`);
        }
      }

      // 9. Return the result with all includes so caller gets populated relations
      // findUniqueOrThrow is safe because result was just created/updated above
      return tx.testResult.findUniqueOrThrow({
        where: { id: result.id },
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
      });
    });
  }

  async findByBill(billId: string) {
    return this.prisma.testResult.findMany({
      where: {
        specimen: {
          billItem: { billId },
        },
      },
      include: {
        specimen: {
          include: {
            billItem: {
              include: { test: true },
            },
          },
        },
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
    });
  }

  async findByPatient(patientId: string) {
    return this.prisma.billItem.findMany({
      where: {
        bill: { patientId },
      },
      include: {
        test: true,
        bill: true,
        specimen: {
          include: {
            testResults: {
              include: {
                parameterResults: {
                  include: { parameter: true },
                  orderBy: { parameter: { sortOrder: 'asc' } },
                },
              },
            },
          },
        },
      },
      orderBy: {
        bill: { billedAt: 'desc' },
      },
    });
  }

  async reopen(billItemId: string, reopenedBy: string) {
    // Fetch the existing result and bill info
    const specimen = await this.prisma.specimen.findFirst({
      where: { billItemId },
      include: {
        testResults: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!specimen || specimen.testResults.length === 0) {
      throw new NotFoundException('No result found for this bill item');
    }

    // Get billId for workflow update later
    const billItem = await this.prisma.billItem.findUnique({
      where: { id: billItemId },
      select: { billId: true },
    });

    const result = specimen.testResults[0];
    const currentStatus = WorkflowStateMachine.parse(result.status);
    const targetStatus = TestResultStatus.COMPLETED;

    // Validate that dispatch → completed is allowed (edit-after-dispatch)
    WorkflowStateMachine.validateTransition(currentStatus, targetStatus);

    const updated = await this.prisma.$transaction(async (tx) => {
      // Update the result status back to completed (re-opened for editing)
      const updatedResult = await tx.testResult.update({
        where: { id: result.id },
        data: {
          status: targetStatus,
          // Clear verification/authorization/dispatch fields — re-entry required
          verifiedBy: null,
          verifiedAt: null,
          authorizedBy: null,
          authorizedAt: null,
          dispatchedBy: null,
          dispatchedAt: null,
          performedBy: reopenedBy,
        },
      });

      // Sync bill_item status
      await tx.billItem.update({
        where: { id: billItemId },
        data: { status: 'result_entered' },
      });

      // Log the reopen in status history
      await tx.resultStatusHistory.create({
        data: {
          billItemId,
          resultId: result.id,
          fromStatus: currentStatus,
          toStatus: targetStatus,
          changedBy: reopenedBy,
          reason: 'Report re-opened for editing after dispatch',
        },
      });

      return updatedResult;
    });

    // Update bill workflow after reopening
    if (billItem) {
      await this.workflow.updateWorkflow(billItem.billId, reopenedBy, 'Report reopened for editing');
    }

    return updated;
  }

  async retest(billItemId: string, data: any) {
    // Fetch billId before transaction for workflow update
    const billItemPre = await this.prisma.billItem.findUnique({
      where: { id: billItemId },
      select: { billId: true },
    });

    const result = await this.prisma.$transaction(async (tx) => {
      // Resolve specimen
      const specimen = await tx.specimen.findFirst({
        where: { billItemId },
        include: {
          testResults: {
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
      });

      if (!specimen) {
        throw new NotFoundException('No specimen found for this bill item');
      }

      // Archive the current result (if any)
      const currentResult = specimen.testResults[0];

      if (currentResult) {
        WorkflowStateMachine.validateTransition(
          WorkflowStateMachine.parse(currentResult.status),
          TestResultStatus.COMPLETED,
        );
      }

      // Create a NEW test result linked to the same specimen
      const newResult = await tx.testResult.create({
        data: {
          specimenId: specimen.id,
          status: TestResultStatus.COMPLETED,
          remarks: data.remarks || 'Retest',
          performedBy: data.performedBy || 'System',
          isRetest: true,
          parentResultId: currentResult?.id || null,
        },
      });

      // Copy parameter results from the template (test parameters)
      if (data.results && Array.isArray(data.results)) {
        for (const param of data.results) {
          await tx.testParameterResult.create({
            data: {
              testResultId: newResult.id,
              parameterId: param.parameterId,
              value: param.value?.toString() ?? null,
              isAbnormal: param.isAbnormal ?? false,
              remarks: param.remarks ?? null,
            },
          });
        }
      }

      // Sync bill_item status
      await tx.billItem.update({
        where: { id: billItemId },
        data: { status: 'result_entered' },
      });

      // Log the retest in status history
      await tx.resultStatusHistory.create({
        data: {
          billItemId,
          resultId: newResult.id,
          fromStatus: currentResult?.status || null,
          toStatus: TestResultStatus.COMPLETED,
          changedBy: data.performedBy || 'System',
          reason: data.retestReason || 'Retest performed',
        },
      });

      return newResult;
    });

    // Update bill workflow after retest
    if (billItemPre) {
      await this.workflow.updateWorkflow(billItemPre.billId, data.performedBy || 'System', 'Retest performed');
    }

    return result;
  }

  async getHistory(billItemId: string) {
    return (this.prisma as any).resultStatusHistory.findMany({
      where: { billItemId },
      orderBy: { createdAt: 'asc' },
    });
  }
}
