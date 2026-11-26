import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateWorkflowStageDto } from './dto/create-workflow-stage.dto';
import { UpdateWorkflowStageDto } from './dto/update-workflow-stage.dto';
import { TestResultStatus } from '../results/workflow-state-machine';

const STAGE_DISPLAY: Record<string, { label: string; icon: string }> = {
  entry: { label: 'Result Entry', icon: 'edit_note' },
  verification: { label: 'Verification', icon: 'verified' },
  authorization: { label: 'Authorization', icon: 'approval' },
  dispatch: { label: 'Dispatch', icon: 'send' },
};

/** Maps config stage keys to TestResultStatus enum values */
const STAGE_TO_RESULT_STATUS: Record<string, TestResultStatus> = {
  entry: TestResultStatus.COMPLETED,
  verification: TestResultStatus.VERIFIED,
  authorization: TestResultStatus.AUTHORIZED,
  dispatch: TestResultStatus.DISPATCHED,
};

/** Ordered list of workflow stage keys in the default full workflow */
const STAGE_ORDER = ['entry', 'verification', 'authorization', 'dispatch'];

@Injectable()
export class WorkflowConfigService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogsService,
  ) {}

  async findAll() {
    return this.prisma.workflowStagePermission.findMany({
      include: { role: { select: { id: true, name: true } } },
      orderBy: [{ stage: 'asc' }, { sortOrder: 'asc' }],
    });
  }

  async getStages() {
    const permissions = await this.prisma.workflowStagePermission.findMany({
      include: { role: { select: { id: true, name: true } } },
      orderBy: [{ stage: 'asc' }, { sortOrder: 'asc' }],
    });

    // Group by stage
    const grouped: Record<
      string,
      {
        stage: string;
        label: string;
        icon: string;
        roles: any[];
        isRequired: boolean;
        sortOrder: number;
      }
    > = {};

    for (const stage of STAGE_ORDER) {
      const stagePerms = permissions.filter((p) => p.stage === stage);
      grouped[stage] = {
        stage,
        label: STAGE_DISPLAY[stage]?.label || stage,
        icon: STAGE_DISPLAY[stage]?.icon || 'circle',
        roles: stagePerms.map((p) => ({
          id: p.id,
          role: p.role,
          isRequired: p.isRequired,
        })),
        isRequired:
          stagePerms.length > 0 ? stagePerms.some((p) => p.isRequired) : true,
        sortOrder: stagePerms[0]?.sortOrder ?? 0,
      };
    }
    return grouped;
  }

  /**
   * Returns the ordered list of TestResultStatus values that are active
   * in the current workflow configuration.
   *
   * A stage is considered active if at least one role is assigned to it.
   * Always includes COMPLETED (result entry) and DISPATCHED as they are
   * the entry point and terminal state respectively.
   */
  async getActiveStages(): Promise<TestResultStatus[]> {
    const permissions = await this.prisma.workflowStagePermission.findMany({
      where: { isRequired: true },
      select: { stage: true },
      distinct: ['stage'],
    });

    const activeStageKeys = new Set(permissions.map((p) => p.stage));

    // Build ordered list — only stages with assigned roles are included
    const activeStatuses: TestResultStatus[] = [];

    for (const stageKey of STAGE_ORDER) {
      if (activeStageKeys.has(stageKey)) {
        const status = STAGE_TO_RESULT_STATUS[stageKey];
        if (status) {
          activeStatuses.push(status);
        }
      }
    }

    // If no stages are configured at all, default to the full 4-step workflow
    if (activeStatuses.length === 0) {
      return [
        TestResultStatus.COMPLETED,
        TestResultStatus.VERIFIED,
        TestResultStatus.AUTHORIZED,
        TestResultStatus.DISPATCHED,
      ];
    }

    // Always ensure DISPATCHED is included as the terminal stage
    if (!activeStatuses.includes(TestResultStatus.DISPATCHED)) {
      activeStatuses.push(TestResultStatus.DISPATCHED);
    }

    return activeStatuses;
  }

  async create(dto: CreateWorkflowStageDto, userId?: string) {
    const { roleId, ...data } = dto;
    const created = await this.prisma.workflowStagePermission.create({
      data: {
        ...data,
        role: { connect: { id: roleId } },
      },
      include: { role: { select: { id: true, name: true } } },
    });

    if (userId) {
      this.auditLog
        .log(userId, 'WORKFLOW_STAGE_CREATED', 'workflow_config', created.id, {
          stage: created.stage,
          roleId: created.roleId,
          isRequired: created.isRequired,
        })
        .catch(() => {});
    }

    return created;
  }

  async update(id: string, dto: UpdateWorkflowStageDto, userId?: string) {
    const existing = await this.prisma.workflowStagePermission.findUnique({
      where: { id },
    });
    if (!existing)
      throw new NotFoundException('Workflow stage permission not found');

    const { roleId, ...data } = dto;
    const updateData: any = { ...data };
    if (roleId) {
      updateData.role = { connect: { id: roleId } };
    }
    const updated = await this.prisma.workflowStagePermission.update({
      where: { id },
      data: updateData,
      include: { role: { select: { id: true, name: true } } },
    });

    if (userId) {
      const changes: Record<string, any> = { stage: existing.stage };
      if (
        dto.isRequired !== undefined &&
        dto.isRequired !== existing.isRequired
      ) {
        changes.isRequiredToggled = {
          from: existing.isRequired,
          to: dto.isRequired,
        };
      }
      if (roleId && roleId !== existing.roleId) {
        changes.roleChanged = { from: existing.roleId, to: roleId };
      }
      if (dto.sortOrder !== undefined && dto.sortOrder !== existing.sortOrder) {
        changes.sortOrderChanged = {
          from: existing.sortOrder,
          to: dto.sortOrder,
        };
      }
      this.auditLog
        .log(userId, 'WORKFLOW_STAGE_UPDATED', 'workflow_config', id, changes)
        .catch(() => {});
    }

    return updated;
  }

  async remove(id: string, userId?: string) {
    const existing = await this.prisma.workflowStagePermission.findUnique({
      where: { id },
    });
    if (!existing)
      throw new NotFoundException('Workflow stage permission not found');

    await this.prisma.workflowStagePermission.delete({ where: { id } });

    if (userId) {
      this.auditLog
        .log(userId, 'WORKFLOW_STAGE_DELETED', 'workflow_config', id, {
          stage: existing.stage,
          roleId: existing.roleId,
          isRequired: existing.isRequired,
        })
        .catch(() => {});
    }
  }
}
