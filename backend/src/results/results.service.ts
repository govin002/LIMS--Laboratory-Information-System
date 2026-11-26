import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  WorkflowStateMachine,
  TestResultStatus,
} from './workflow-state-machine';
import { WorkflowConfigService } from '../workflow-config/workflow-config.service';
import { BillWorkflowService } from '../bill-workflow/bill-workflow.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { PrintSettingsService } from '../print-settings/print-settings.service';
import type { AuthenticatedUser } from '../rbac/decorators';

@Injectable()
export class ResultsService {
  private stateMachine: WorkflowStateMachine | null = null;

  constructor(
    private prisma: PrismaService,
    private workflow: BillWorkflowService,
    private auditLog: AuditLogsService,
    private workflowConfig: WorkflowConfigService,
    private printSettings: PrintSettingsService,
  ) {}

  /**
   * Get a configured state machine based on the current workflow config.
   * Falls back to the default full 4-step workflow if config fails to load.
   */
  private async getStateMachine(): Promise<WorkflowStateMachine> {
    try {
      const activeStages = await this.workflowConfig.getActiveStages();
      return new WorkflowStateMachine(activeStages);
    } catch {
      return new WorkflowStateMachine(); // full default
    }
  }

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
    const sm = await this.getStateMachine();

    // Capture billId BEFORE the transaction for workflow update (runs after)
    const billForWorkflow = await this.prisma.billItem.findUnique({
      where: { id: billItemId },
      select: { billId: true },
    });

    const result = await this.prisma.$transaction(async (tx) => {
      // 0a. Serialise every save for this bill item. Two technicians (or a
      //     double-submitted request) saving the same test now run one after
      //     the other, so neither creates a duplicate specimen/result nor
      //     validates a state transition against stale data.
      const locked = await tx.$queryRaw<{ status: string }[]>`
        SELECT "status" FROM "bill_items" WHERE "id" = ${billItemId} FOR UPDATE`;
      if (locked.length === 0) {
        throw new NotFoundException(`Bill item ${billItemId} not found`);
      }
      if (locked[0].status === 'cancelled') {
        throw new ConflictException(
          'This test has been cancelled; results cannot be saved',
        );
      }

      // 0b. Resolve or create specimen from billItemId (safe: the row lock
      //     above means only one transaction at a time gets here per item)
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

      // 1. Fetch the CURRENT result: after a retest that is the newest row,
      //    not an arbitrary one (findFirst without orderBy picked the original).
      //    Same ordering as reopen/retest/getResultStatus.
      const existing = await tx.testResult.findFirst({
        where: { specimenId: specimen.id },
        orderBy: { createdAt: 'desc' },
      });

      const currentStatus = WorkflowStateMachine.parse(existing?.status);
      const targetStatus = WorkflowStateMachine.parse(
        data.status || 'completed',
      );

      // 2. State machine: validate the transition is legal
      sm.validateTransition(currentStatus, targetStatus);

      // 2b. Print rules: dispatching releases the report to the patient —
      //     enforce the minimum print status server-side so the rule cannot
      //     be bypassed by editing localStorage in the browser.
      if (targetStatus === TestResultStatus.DISPATCHED) {
        await this.printSettings.assertDispatchAllowed(currentStatus);
      }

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
      const existingTimestampValue =
        existing && tracking.timestampField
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
        await tx.cultureFinding.deleteMany({
          where: { testResultId: result.id },
        });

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
            testResultId: result.id,
            fromStatus: existing?.status || null,
            toStatus: targetStatus,
            changedBy,
            reason: data.reason || null,
          },
        });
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

    // ── Side effect: workflow update (outside transaction — uses this.prisma)
    const changedByOuter =
      data[
        WorkflowStateMachine.getTrackingField(
          WorkflowStateMachine.parse(data.status || 'completed'),
        ).userField
      ] ||
      data.changedBy ||
      null;
    if (billForWorkflow) {
      await this.workflow.updateWorkflow(
        billForWorkflow.billId,
        changedByOuter,
        `Status changed to: ${data.status || 'completed'}`,
      );
    }

    return result;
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

  /**
   * Returns the current workflow status of the result for a bill item,
   * or null when no result has been entered yet.
   */
  async getResultStatus(billItemId: string): Promise<TestResultStatus | null> {
    const specimen = await this.prisma.specimen.findFirst({
      where: { billItemId },
      include: {
        testResults: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    const result = specimen?.testResults?.[0];
    return result ? WorkflowStateMachine.parse(result.status) : null;
  }

  async reopen(billItemId: string, user: AuthenticatedUser) {
    const reopenedBy = user.name;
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

    const sm = await this.getStateMachine();

    const result = specimen.testResults[0];
    const currentStatus = WorkflowStateMachine.parse(result.status);
    const targetStatus = TestResultStatus.COMPLETED;
    const perms = user.permissions || [];

    // Supervisor override: an AUTHORIZED or VERIFIED report can be reopened for
    // editing, but only with the dedicated "results:reopen" permission.
    if (currentStatus === TestResultStatus.AUTHORIZED) {
      if (!perms.includes('results:reopen')) {
        throw new ForbiddenException(
          'Reopening an authorized report requires the "results:reopen" permission.',
        );
      }
      // Skip generic validation — authorized → completed is the supervisor override
    } else if (currentStatus === TestResultStatus.VERIFIED) {
      if (!perms.includes('results:reopen')) {
        throw new ForbiddenException(
          'Reopening a verified report requires the "results:reopen" permission.',
        );
      }
      // Skip generic validation — verified → completed is the supervisor override
    } else if (currentStatus === TestResultStatus.DISPATCHED) {
      // Dispatched reports can be reopened by the entry role (existing behavior)
      // or by a supervisor holding the reopen permission.
      if (
        !perms.includes('results:entry') &&
        !perms.includes('results:reopen')
      ) {
        throw new ForbiddenException(
          'Reopening a dispatched report requires the "results:entry" or "results:reopen" permission.',
        );
      }
      // Validate that dispatch → completed is allowed (edit-after-dispatch)
      sm.validateTransition(currentStatus, targetStatus);
    } else {
      throw new BadRequestException(
        `Only verified, authorized or dispatched reports can be reopened (current: "${currentStatus}").`,
      );
    }

    const reason =
      currentStatus === TestResultStatus.AUTHORIZED
        ? 'Report re-opened for editing by supervisor (was authorized)'
        : currentStatus === TestResultStatus.VERIFIED
          ? 'Report re-opened for editing by supervisor (was verified)'
          : 'Report re-opened for editing after dispatch';

    const updated = await this.prisma.$transaction(async (tx) => {
      // Compare-and-set: only reopen if nobody changed the status since we read
      // it (e.g. a concurrent verify/dispatch or a second reopen click).
      const cas = await tx.testResult.updateMany({
        where: { id: result.id, status: result.status },
        data: { status: result.status },
      });
      if (cas.count === 0) {
        throw new ConflictException(
          'This report was just changed by someone else. Reload and try again.',
        );
      }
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
          testResultId: result.id,
          fromStatus: currentStatus,
          toStatus: targetStatus,
          changedBy: reopenedBy,
          reason,
        },
      });

      return updatedResult;
    });

    // Update bill workflow after reopening
    if (billItem) {
      await this.workflow.updateWorkflow(
        billItem.billId,
        reopenedBy,
        'Report reopened for editing',
      );
    }

    return updated;
  }

  async retest(billItemId: string, data: any) {
    const sm = await this.getStateMachine();

    // Fetch billId before transaction for workflow update
    const billItemPre = await this.prisma.billItem.findUnique({
      where: { id: billItemId },
      select: { billId: true },
    });

    const result = await this.prisma.$transaction(async (tx) => {
      // Serialise with saveResult/other retests on the same item so the
      // "current result" read below cannot be stale.
      const locked = await tx.$queryRaw<{ status: string }[]>`
        SELECT "status" FROM "bill_items" WHERE "id" = ${billItemId} FOR UPDATE`;
      if (locked.length === 0) {
        throw new NotFoundException(`Bill item ${billItemId} not found`);
      }
      if (locked[0].status === 'cancelled') {
        throw new ConflictException('This test has been cancelled');
      }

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
        sm.validateTransition(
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
          testResultId: newResult.id,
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
      await this.workflow.updateWorkflow(
        billItemPre.billId,
        data.performedBy || 'System',
        'Retest performed',
      );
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
