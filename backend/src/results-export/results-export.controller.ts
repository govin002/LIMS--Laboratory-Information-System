import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { ResultsExportService } from './results-export.service';

@ApiTags('Results Export')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard('jwt'))
@Controller('results-export')
export class ResultsExportController {
  constructor(private readonly service: ResultsExportService) {}

  @Get()
  @ApiOperation({ summary: 'Get flat export of all dispatched results (JSON)' })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  async findAll(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.service.findAll(startDate, endDate);
  }

  @Get('csv')
  @ApiOperation({ summary: 'Download dispatched results as CSV' })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  async exportCsv(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Res({ passthrough: true }) res?: Response,
  ) {
    const csv = await this.service.exportCsv(startDate, endDate);
    const filename = `lab-results-export-${new Date().toISOString().slice(0, 10)}.csv`;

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
