import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { PatientTestDetailsService } from './patient-test-details.service';

@ApiTags('Patient Test Details')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard('jwt'))
@Controller('patient-test-details')
export class PatientTestDetailsController {
  constructor(private readonly service: PatientTestDetailsService) {}

  @Get()
  @ApiOperation({
    summary:
      'Get one row per ordered test with patient, specimen and result status',
  })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  @ApiQuery({ name: 'departmentId', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'patientId', required: false })
  @ApiQuery({ name: 'billId', required: false })
  @ApiQuery({ name: 'search', required: false })
  async findAll(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('departmentId') departmentId?: string,
    @Query('status') status?: string,
    @Query('patientId') patientId?: string,
    @Query('billId') billId?: string,
    @Query('search') search?: string,
  ) {
    return this.service.findAll({
      startDate,
      endDate,
      departmentId,
      status,
      patientId,
      billId,
      search,
    });
  }

  @Get('csv')
  @ApiOperation({ summary: 'Download patient test details as CSV' })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  @ApiQuery({ name: 'departmentId', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'patientId', required: false })
  @ApiQuery({ name: 'billId', required: false })
  @ApiQuery({ name: 'search', required: false })
  async exportCsv(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('departmentId') departmentId?: string,
    @Query('status') status?: string,
    @Query('patientId') patientId?: string,
    @Query('billId') billId?: string,
    @Query('search') search?: string,
    @Res({ passthrough: true }) res?: Response,
  ) {
    const filters = {
      startDate,
      endDate,
      departmentId,
      status,
      patientId,
      billId,
      search,
    };
    const csv = await this.service.exportCsv(filters);
    const filename = `patient-test-details-${new Date().toISOString().slice(0, 10)}.csv`;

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
