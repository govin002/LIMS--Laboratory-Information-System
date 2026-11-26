import {
  Controller,
  Get,
  Query,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import type { RevenuePeriod } from './dashboard.service';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';

@ApiTags('Dashboard')
@ApiBearerAuth('JWT-auth')
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('stats')
  @ApiOperation({
    summary: 'Get dashboard statistics',
    description:
      'Returns aggregate counts for patients, bills, tests, and revenue. Optionally filtered by date range.',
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
  async getStats(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.dashboardService.getStats(
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined,
    );
  }

  @Get('test-stats')
  @ApiOperation({
    summary: 'Get test performance statistics',
    description:
      'Returns per-test metrics including volume, turnaround time, and revenue.',
  })
  async getTestStats() {
    return this.dashboardService.getTestStats();
  }

  /* ═══════════════════════════════════════════════════════════════
     REVENUE ENDPOINTS
     ═══════════════════════════════════════════════════════════════ */

  @Get('revenue/summary')
  @ApiOperation({
    summary: 'Revenue summary',
    description:
      'Returns overall revenue picture: total collected, refunded, outstanding, period breakdowns, and counts.',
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
  async revenueSummary(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.dashboardService.revenueSummary(
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined,
    );
  }

  @Get('revenue/by-department')
  @ApiOperation({
    summary: 'Revenue by department',
    description:
      'Returns revenue grouped by lab department with test counts and percentage share.',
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
  @ApiQuery({
    name: 'period',
    description: 'Predefined period: today, week, month, year, all',
    required: false,
    enum: ['today', 'week', 'month', 'year', 'all'],
  })
  async revenueByDepartment(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('period') period?: RevenuePeriod,
  ) {
    return this.dashboardService.revenueByDepartment(
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined,
      period,
    );
  }

  @Get('revenue/by-payment-mode')
  @ApiOperation({
    summary: 'Revenue by payment mode',
    description:
      'Returns revenue grouped by payment method (Cash, Card, QR, etc.) with counts and percentage share.',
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
  @ApiQuery({
    name: 'period',
    description: 'Predefined period: today, week, month, year, all',
    required: false,
    enum: ['today', 'week', 'month', 'year', 'all'],
  })
  async revenueByPaymentMode(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('period') period?: RevenuePeriod,
  ) {
    return this.dashboardService.revenueByPaymentMode(
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined,
      period,
    );
  }

  @Get('revenue/trend')
  @ApiOperation({
    summary: 'Daily revenue trend',
    description:
      'Returns daily collected and billed amounts for a date range. Defaults to last 30 days.',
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
  @ApiQuery({
    name: 'period',
    description: 'Predefined period: today, week, month, year, all',
    required: false,
    enum: ['today', 'week', 'month', 'year', 'all'],
  })
  @ApiQuery({
    name: 'days',
    description: 'Number of days to look back (default: 30, max: 365)',
    required: false,
  })
  async revenueTrend(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('period') period?: RevenuePeriod,
    @Query('days', new DefaultValuePipe(30), ParseIntPipe) days?: number,
  ) {
    return this.dashboardService.revenueTrend(
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined,
      period,
      Math.min(Math.max(days || 30, 1), 365),
    );
  }

  @Get('revenue/top-tests')
  @ApiOperation({
    summary: 'Top tests by volume and revenue',
    description:
      'Returns the most frequently ordered and highest revenue tests.',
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
  @ApiQuery({
    name: 'period',
    description: 'Predefined period: today, week, month, year, all',
    required: false,
    enum: ['today', 'week', 'month', 'year', 'all'],
  })
  @ApiQuery({
    name: 'limit',
    description: 'Number of top tests to return (default: 10, max: 50)',
    required: false,
  })
  async topTests(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('period') period?: RevenuePeriod,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit?: number,
  ) {
    return this.dashboardService.topTests(
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined,
      period,
      Math.min(Math.max(limit || 10, 1), 50),
    );
  }
}
