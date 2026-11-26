import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { MonitoringDashboardService } from './monitoring-dashboard.service';

@ApiTags('Monitoring Dashboard')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard('jwt'))
@Controller('monitoring-dashboard')
export class MonitoringDashboardController {
  constructor(private readonly service: MonitoringDashboardService) {}

  @Get()
  @ApiOperation({ summary: 'Get daily departmental monitoring data (JSON)' })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  @ApiQuery({ name: 'departmentId', required: false })
  async findAll(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.service.findAll(startDate, endDate, departmentId);
  }

  @Get('summary')
  @ApiOperation({
    summary: 'Get overall summary rollup (totals across all depts/days)',
  })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  async getSummary(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.service.getSummary(startDate, endDate);
  }

  @Get('by-department')
  @ApiOperation({ summary: 'Get per-department rollup across all dates' })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  async getDepartmentSummary(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.service.getDepartmentSummary(startDate, endDate);
  }

  @Get('test-details')
  @ApiOperation({ summary: 'Get test-name-level counts grouped by department' })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  @ApiQuery({ name: 'departmentId', required: false })
  async getTestDetails(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.service.getTestDetails(startDate, endDate, departmentId);
  }

  @Get('csv')
  @ApiOperation({ summary: 'Download daily departmental data as CSV' })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  @ApiQuery({ name: 'departmentId', required: false })
  async exportCsv(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('departmentId') departmentId?: string,
    @Res({ passthrough: true }) res?: Response,
  ) {
    const csv = await this.service.exportCsv(startDate, endDate, departmentId);
    const filename = `monitoring-dashboard-${new Date().toISOString().slice(0, 10)}.csv`;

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
