import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ResultsService } from './results.service';
import { JwtAuthGuard } from '../rbac/guards/jwt-auth.guard';
import { PermissionsGuard } from '../rbac/guards/permissions.guard';
import { RequirePermissions, CurrentUser } from '../rbac/decorators';
import type { AuthenticatedUser } from '../rbac/decorators';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBody,
  ApiBearerAuth,
} from '@nestjs/swagger';
import {
  WorkflowStateMachine,
  TestResultStatus,
} from './workflow-state-machine';

/** Result entry/verification is transactional and bursty (batch entry,
    analyzer imports, E2E runs): lift the per-IP global throttle. */
@Throttle({
  short: { ttl: 2000, limit: 300 },
  medium: { ttl: 60000, limit: 600 },
})
@ApiTags('Results')
@ApiBearerAuth('JWT-auth')
@Controller('results')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ResultsController {
  constructor(private readonly resultsService: ResultsService) {}

  @Post(':itemId')
  @RequirePermissions('results:entry')
  @ApiOperation({
    summary: 'Enter / update test result (normalized schema)',
    description:
      'Creates or updates a test result for a bill item. Uses the normalized schema: parameter values are stored as individual test_parameter_results rows instead of a JSON blob. Supports multi-stage workflow: entry -> verified -> authorized -> dispatched.',
  })
  @ApiParam({
    name: 'itemId',
    description: 'Bill item UUID (resolved to specimen internally)',
  })
  @ApiBody({
    description:
      'Result data with parameter values array and optional culture/AST findings',
    schema: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          example: 'verified',
          description:
            'Workflow stage: entered, verified, authorized, dispatched',
        },
        results: {
          type: 'array',
          description:
            'Normalized parameter values (replaces legacy values JSON blob)',
          items: {
            type: 'object',
            properties: {
              parameterId: { type: 'string', description: 'Parameter UUID' },
              value: { type: 'string', description: 'Result value' },
              isAbnormal: {
                type: 'boolean',
                description: 'Flag if outside reference range',
              },
              remarks: {
                type: 'string',
                description: 'Notes for this parameter',
              },
            },
          },
        },
        cultureFindings: {
          type: 'array',
          description: 'Microbiology culture isolates (optional)',
          items: {
            type: 'object',
            properties: {
              organismId: { type: 'string' },
              growth: {
                type: 'string',
                description: 'Heavy | Moderate | Scanty | No Growth',
              },
              colonyCount: { type: 'string' },
              remarks: { type: 'string' },
              astResults: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    antibioticId: { type: 'string' },
                    susceptibility: {
                      type: 'string',
                      enum: ['SENSITIVE', 'INTERMEDIATE', 'RESISTANT'],
                    },
                    micValue: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    },
  })
  async upsert(
    @Param('itemId') itemId: string,
    @Body() data: any,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const stage = WorkflowStateMachine.parse(data.status);
    const perms = user.permissions || [];

    // Check RBAC permission for the target stage using the state machine
    const requiredPerm = WorkflowStateMachine.getRequiredPermission(stage);
    if (requiredPerm && !perms.includes(requiredPerm)) {
      // Controller override: "results:edit_locked" permits editing a report
      // that is ALREADY locked (verified/authorized/dispatched) by saving it
      // in place at the same status — without holding the stage permission.
      // It never grants a forward transition or a fresh verify/authorize/dispatch.
      const current = await this.resultsService.getResultStatus(itemId);
      if (
        current === null ||
        !WorkflowStateMachine.canEditLocked(current, stage, perms)
      ) {
        throw new ForbiddenException(
          `You do not have permission to perform "${stage}" on results. Required permission: "${requiredPerm}".`,
        );
      }
    }

    // Auto-fill tracking fields from the authenticated user when not explicitly provided
    const enrichedData = { ...data };
    const tracking = WorkflowStateMachine.getTrackingField(stage);
    const userField = tracking.userField;
    if (!enrichedData[userField]) {
      enrichedData[userField] = user.name;
    }

    return this.resultsService.upsert(itemId, enrichedData);
  }

  @Get('bill/:billId')
  @RequirePermissions('reports:read')
  @ApiOperation({
    summary: 'Get results by bill',
    description: 'Returns all test results associated with a specific bill.',
  })
  @ApiParam({ name: 'billId', description: 'Bill UUID' })
  findByBill(@Param('billId') billId: string) {
    return this.resultsService.findByBill(billId);
  }

  @Get('patient/:patientId')
  @RequirePermissions('reports:read')
  @ApiOperation({
    summary: 'Get results by patient',
    description:
      'Returns all test results across bills for a specific patient.',
  })
  @ApiParam({ name: 'patientId', description: 'Patient UUID' })
  findByPatient(@Param('patientId') patientId: string) {
    return this.resultsService.findByPatient(patientId);
  }

  @Post(':itemId/reopen')
  @ApiOperation({
    summary: 'Re-open a dispatched or authorized result for editing',
    description:
      'Re-opens a test result so parameter values can be re-entered. The result status goes back to "entered" and must pass through verify → authorize again. Reopening a dispatched report requires "results:entry"; reopening a verified or authorized report is a supervisor override and requires "results:reopen".',
  })
  @ApiParam({ name: 'itemId', description: 'Bill item UUID' })
  reopen(
    @Param('itemId') itemId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.resultsService.reopen(itemId, user);
  }

  @Post(':itemId/retest')
  @RequirePermissions('results:entry')
  @ApiOperation({
    summary: 'Create a retest result on the same specimen',
    description:
      'Creates a new TestResult on the same specimen with isRetest=true. The original result is preserved as the "parent" for audit. The new result starts at "entered" status and must flow through the standard workflow.',
  })
  @ApiParam({ name: 'itemId', description: 'Bill item UUID' })
  @ApiBody({
    description:
      'Retest data with parameter values and optional culture/AST findings',
    schema: {
      type: 'object',
      properties: {
        results: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              parameterId: { type: 'string' },
              value: { type: 'string' },
              isAbnormal: { type: 'boolean' },
            },
          },
        },
        retestReason: { type: 'string', description: 'Reason for the retest' },
        performedBy: { type: 'string' },
      },
    },
  })
  retest(
    @Param('itemId') itemId: string,
    @Body() data: any,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.resultsService.retest(itemId, {
      ...data,
      performedBy: data.performedBy || user.name,
    });
  }

  @Get('history/:billItemId')
  @RequirePermissions('reports:read')
  @ApiOperation({
    summary: 'Get status change history for a bill item',
    description:
      'Returns the full audit trail of status changes for a specific bill item, including who changed it, from/to what status, and when.',
  })
  @ApiParam({ name: 'billItemId', description: 'Bill item UUID' })
  getHistory(@Param('billItemId') billItemId: string) {
    return this.resultsService.getHistory(billItemId);
  }
}
