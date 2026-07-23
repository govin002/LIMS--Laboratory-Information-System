import { Controller, Get, Post, Body, Patch, Param, Query } from '@nestjs/common';
import { BillsService } from './bills.service';
import { CreateBillDto } from './dto/create-bill.dto';
import { ApiTags, ApiOperation, ApiParam, ApiBody, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';

@ApiTags('Bills')
@ApiBearerAuth('JWT-auth')
@Controller('bills')
export class BillsController {
  constructor(private readonly billsService: BillsService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a new bill',
    description: 'Creates a bill with patient info and line items. Calculates totals and updates inventory.',
  })
  @ApiBody({ type: CreateBillDto })
  create(@Body() data: CreateBillDto) {
    console.log('Creating Bill:', JSON.stringify(data, null, 2));
    return this.billsService.create(data);
  }

  @Get()
  @ApiOperation({
    summary: 'List all bills (paginated)',
    description: 'Returns paginated bills with patient details. Use light=true for faster list view without result data.',
  })
  findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('light') light?: string,
  ) {
    const pageNum = page ? Math.max(1, parseInt(page, 10) || 1) : 1;
    const limitNum = limit ? Math.min(200, Math.max(1, parseInt(limit, 10) || 50)) : 50;
    const isLight = light === 'true' || light === '1';
    return this.billsService.findAll(pageNum, limitNum, isLight);
  }

  @Get('cancelled')
  @ApiOperation({
    summary: 'List all cancelled bill items with refund info',
    description: 'Returns all bill items that have been marked as cancelled, including patient details, refund payments, and cancellation audit trail. Optionally filtered by cancellation date range.',
  })
  @ApiQuery({ name: 'startDate', description: 'Filter from date (ISO 8601)', required: false })
  @ApiQuery({ name: 'endDate', description: 'Filter to date (ISO 8601)', required: false })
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
    description: 'Updates the payment status of a bill (e.g., PAID, PENDING, CANCELLED).',
  })
  @ApiParam({ name: 'id', description: 'Bill UUID' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'PAID', description: 'New payment status' },
      },
    },
  })
  updateStatus(@Param('id') id: string, @Body('status') status: string) {
    return this.billsService.updateStatus(id, status);
  }

  @Post('collect/:itemId')
  @ApiOperation({
    summary: 'Collect sample for a bill item',
    description: 'Marks a bill item as collected with lab number and collector info.',
  })
  @ApiParam({ name: 'itemId', description: 'Bill item UUID' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        labNo: { type: 'string', example: 'LAB001', description: 'Laboratory number' },
        collectedBy: { type: 'string', example: 'Technician A', description: 'Name of collector' },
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
    description: 'Marks a bill item as cancelled, removes the specimen/result, and optionally creates a negative payment entry for the refund amount. If all items are cancelled, the bill status changes to CANCELLED.',
  })
  @ApiParam({ name: 'itemId', description: 'Bill item UUID' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        reason: { type: 'string', example: 'Patient cancelled test' },
        cancelledBy: { type: 'string', example: 'Staff Name' },
        refundAmount: { type: 'number', example: 500, description: 'Refund amount (optional, 0 = no refund)' },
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
    return this.billsService.cancelItem(itemId, reason, cancelledBy, refundAmount);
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

  // ─── Lab Receive / Reject ────────────────────────────────────────

  @Post('receive/:itemId')
  @ApiOperation({
    summary: 'Receive a specimen into the lab',
    description: 'Marks a collected specimen as RECEIVED (formally received in lab). This is the step between sample collection and result entry, enabling tracking of sample transit time.',
  })
  @ApiParam({ name: 'itemId', description: 'Bill item UUID' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        receivedBy: { type: 'string', example: 'Lab Technician A', description: 'Name of person receiving the specimen' },
      },
    },
  })
  receiveSpecimen(
    @Param('itemId') itemId: string,
    @Body('receivedBy') receivedBy?: string,
  ) {
    return this.billsService.receiveSpecimen(itemId, receivedBy);
  }

  @Post('reject/:itemId')
  @ApiOperation({
    summary: 'Reject a specimen',
    description: 'Marks a specimen as REJECTED with a rejection reason. The sample cannot be used for testing.',
  })
  @ApiParam({ name: 'itemId', description: 'Bill item UUID' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        reason: { type: 'string', example: 'Hemolyzed sample', description: 'Rejection reason' },
        rejectedBy: { type: 'string', example: 'Lab Technician A', description: 'Name of person rejecting' },
      },
      required: ['reason'],
    },
  })
  rejectSpecimen(
    @Param('itemId') itemId: string,
    @Body('reason') reason: string,
    @Body('rejectedBy') rejectedBy?: string,
  ) {
    return this.billsService.rejectSpecimen(itemId, reason, rejectedBy);
  }

  @Post('undo-receive/:itemId')
  @ApiOperation({
    summary: 'Revert a specimen receive/reject',
    description: 'Reverts a specimen back to COLLECTED status after being received or rejected.',
  })
  @ApiParam({ name: 'itemId', description: 'Bill item UUID' })
  undoReceiveSpecimen(@Param('itemId') itemId: string) {
    return this.billsService.undoReceiveSpecimen(itemId);
  }
}
