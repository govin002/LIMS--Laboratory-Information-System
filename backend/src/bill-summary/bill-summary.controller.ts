import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { BillSummaryService } from './bill-summary.service';

@ApiTags('Bill Summary')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard('jwt'))
@Controller('bill-summary')
export class BillSummaryController {
  constructor(private readonly service: BillSummaryService) {}

  @Get()
  @ApiOperation({ summary: 'Get billing summary view (JSON)' })
  @ApiQuery({
    name: 'startDate',
    required: false,
    description: 'ISO date string (inclusive)',
  })
  @ApiQuery({
    name: 'endDate',
    required: false,
    description: 'ISO date string (inclusive)',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    description: 'Filter by payment status: UNPAID, PARTIAL, PAID, CANCELLED',
  })
  async findAll(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('status') status?: string,
  ) {
    return this.service.findAll(startDate, endDate, status);
  }

  @Get('csv')
  @ApiOperation({ summary: 'Download billing summary as CSV' })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  @ApiQuery({ name: 'status', required: false })
  async exportCsv(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('status') status?: string,
    @Res({ passthrough: true }) res?: Response,
  ) {
    const csv = await this.service.exportCsv(startDate, endDate, status);
    const filename = `bill-summary-${new Date().toISOString().slice(0, 10)}.csv`;

    if (res) {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${filename}"`,
      );
    }
    return csv;
  }
}
