import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Query,
  Res,
} from '@nestjs/common';
import { BillsService } from './bills.service';
import { CreateBillDto } from './dto/create-bill.dto';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBody,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';

/** Billing is bursty (front desk rushes, bulk item edits, E2E runs): lift
    the per-IP global throttle. Auth/login keeps the strict global limits. */
@Throttle({
  short: { ttl: 2000, limit: 300 },
  medium: { ttl: 60000, limit: 600 },
})
@ApiTags('Bills')
@ApiBearerAuth('JWT-auth')
@Controller('bills')
export class BillsController {
  constructor(private readonly billsService: BillsService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a new bill',
    description:
      'Creates a bill with patient info and line items. Calculates totals and updates inventory.',
  })
  @ApiBody({ type: CreateBillDto })
  create(@Body() data: CreateBillDto) {
    return this.billsService.create(data);
  }

  @Get()
  @ApiOperation({
    summary: 'List all bills (paginated, filterable)',
    description:
      'Returns paginated bills with patient details. Use light=true for faster list view. Filter by patientId to get bills for a specific patient, by startDate/endDate to restrict to a billed-date range, or by clientId to filter by referring client.',
  })
  @ApiQuery({
    name: 'page',
    description: 'Page number (1-based)',
    required: false,
    example: 1,
  })
  @ApiQuery({
    name: 'limit',
    description: 'Records per page (max 200)',
    required: false,
    example: 50,
  })
  @ApiQuery({
    name: 'light',
    description: 'Lightweight list mode (true for list views)',
    required: false,
    example: 'true',
  })
  @ApiQuery({
    name: 'patientId',
    description: 'Filter by patient ID',
    required: false,
  })
  @ApiQuery({
    name: 'startDate',
    description: 'Filter from billed date (ISO 8601)',
    required: false,
  })
  @ApiQuery({
    name: 'endDate',
    description: 'Filter to billed date (ISO 8601)',
    required: false,
  })
  @ApiQuery({
    name: 'clientId',
    description: 'Filter by referring client',
    required: false,
  })
  async findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('light') light?: string,
    @Query('patientId') patientId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('clientId') clientId?: string,
    @Res({ passthrough: true }) res?: Response,
  ) {
    const pageNum = page ? Math.max(1, parseInt(page, 10) || 1) : 1;
    const limitNum = limit
      ? Math.min(200, Math.max(1, parseInt(limit, 10) || 50))
      : 50;
    const isLight = light === 'true' || light === '1';
    const [bills, total] = await Promise.all([
      this.billsService.findAll(
        pageNum,
        limitNum,
        isLight,
        patientId,
        startDate,
        endDate,
        clientId,
      ),
      this.billsService.countAll(patientId, startDate, endDate, clientId),
    ]);
    // The body stays a bare array (backward compatible); the total lets the
    // UI tell users when a worklist was cut off at `limit`.
    res?.setHeader('X-Total-Count', String(total));
    return bills;
  }

  @Get('cancelled')
  @ApiOperation({
    summary: 'List all cancelled bill items with refund info',
    description:
      'Returns all bill items that have been marked as cancelled, including patient details, refund payments, and cancellation audit trail. Optionally filtered by cancellation date range.',
  })
  @ApiQuery({
    name: 'startDate',
    description: 'Filter from date (ISO 8601)',
    required: false,
  })
  @ApiQuery({
    name: 'endDate',
    description: 'Filter to date (ISO 8601)',
    required: false,
  })
  findCancelled(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.billsService.findCancelled(
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined,
    );
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get bill by ID',
    description: 'Returns a single bill with its line items and payment info.',
  })
  @ApiParam({ name: 'id', description: 'Bill UUID' })
  findOne(@Param('id') id: string) {
    return this.billsService.findOne(id);
  }

  @Patch(':id/status')
  @ApiOperation({
    summary: 'Update bill payment status',
    description:
      'Updates the payment status of a bill (e.g., PAID, PENDING, CANCELLED).',
  })
  @ApiParam({ name: 'id', description: 'Bill UUID' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          example: 'PAID',
          description: 'New payment status',
        },
        version: {
          type: 'number',
          example: 3,
          description:
            'Optional optimistic-locking version from the last read. Sends 409 on conflict when provided.',
        },
      },
    },
  })
  updateStatus(
    @Param('id') id: string,
    @Body('status') status: string,
    @Body('version') version?: number,
  ) {
    return this.billsService.updateStatus(id, status, version);
  }

  @Post('collect/:itemId')
  @ApiOperation({
    summary: 'Collect sample for a bill item',
    description:
      'Marks a bill item as collected with lab number and collector info.',
  })
  @ApiParam({ name: 'itemId', description: 'Bill item UUID' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        labNo: {
          type: 'string',
          example: 'LAB001',
          description: 'Laboratory number',
        },
        collectedBy: {
          type: 'string',
          example: 'Technician A',
          description: 'Name of collector',
        },
      },
    },
  })
  collectSample(
    @Param('itemId') itemId: string,
    @Body('labNo') labNo?: string,
    @Body('collectedBy') collectedBy?: string,
  ) {
    return this.billsService.collectSample(itemId, labNo, collectedBy);
  }

  @Post('cancel-item/:itemId')
  @ApiOperation({
    summary: 'Cancel a bill item and process refund',
    description:
      'Marks a bill item as cancelled, removes the specimen/result, and optionally creates a negative payment entry for the refund amount. If all items are cancelled, the bill status changes to CANCELLED.',
  })
  @ApiParam({ name: 'itemId', description: 'Bill item UUID' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        reason: { type: 'string', example: 'Patient cancelled test' },
        cancelledBy: { type: 'string', example: 'Staff Name' },
        refundAmount: {
          type: 'number',
          example: 500,
          description: 'Refund amount (optional, 0 = no refund)',
        },
      },
      required: ['reason', 'cancelledBy'],
    },
  })
  cancelItem(
    @Param('itemId') itemId: string,
    @Body('reason') reason: string,
    @Body('cancelledBy') cancelledBy: string,
    @Body('refundAmount') refundAmount?: number,
  ) {
    return this.billsService.cancelItem(
      itemId,
      reason,
      cancelledBy,
      refundAmount,
    );
  }

  @Post('undo-collect/:itemId')
  @ApiOperation({
    summary: 'Undo sample collection',
    description: 'Reverts the collection status for a bill item.',
  })
  @ApiParam({ name: 'itemId', description: 'Bill item UUID' })
  undoCollection(@Param('itemId') itemId: string) {
    return this.billsService.undoCollection(itemId);
  }

  @Get('counters')
  @ApiOperation({
    summary: 'Get counter values',
    description: 'Returns the current bill_no and lab_no counter values.',
  })
  async getCounters() {
    return this.billsService.getCounters();
  }

  @Post('counters')
  @ApiOperation({
    summary: 'Set counter values',
    description: 'Sets the next value for bill_no and/or lab_no counters.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        bill_no: {
          type: 'number',
          example: 100050,
          description: 'Next bill number value',
        },
        lab_no: {
          type: 'number',
          example: 100050,
          description: 'Next lab number value',
        },
      },
    },
  })
  async setCounters(@Body() body: { bill_no?: number; lab_no?: number }) {
    return this.billsService.setCounters(body);
  }

  @Post(':id/print')
  @ApiOperation({
    summary: 'Register a bill print (copy counter)',
    description:
      'Increments the print/copy counter for a bill and returns the new copy number to display on the printed bill.',
  })
  @ApiParam({ name: 'id', description: 'Bill UUID' })
  registerPrint(@Param('id') id: string) {
    return this.billsService.registerPrint(id);
  }
}
