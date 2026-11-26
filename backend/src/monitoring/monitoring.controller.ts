import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { MonitoringService } from './monitoring.service';

@ApiTags('Monitoring')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard('jwt'))
@Controller('monitoring')
export class MonitoringController {
  constructor(private readonly service: MonitoringService) {}

  @Get('test-counts')
  @ApiOperation({
    summary: 'Number of tests done — grouped by date, test, or department',
  })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  @ApiQuery({
    name: 'groupBy',
    required: false,
    description: 'date | test | department',
    example: 'date',
  })
  getTestCounts(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('groupBy') groupBy?: string,
  ) {
    return this.service.getTestCounts(startDate, endDate, groupBy);
  }

  @Get('tat-report')
  @ApiOperation({
    summary: 'Turnaround time analysis — time from collection to dispatch',
  })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  @ApiQuery({ name: 'departmentId', required: false })
  getTatReport(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.service.getTatReport(startDate, endDate, departmentId);
  }

  @Get('patient-delta')
  @ApiOperation({
    summary: 'Patient delta/visit analysis — frequency and patterns',
  })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  getPatientDelta(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.service.getPatientDelta(startDate, endDate);
  }

  @Get('culture-report')
  @ApiOperation({
    summary:
      'Microbiology culture report — organism prevalence and AST patterns',
  })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  getCultureReport(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.service.getCultureReport(startDate, endDate);
  }

  @Get('patient-test-details')
  @ApiOperation({
    summary: 'Patient test details — full test history per patient',
  })
  @ApiQuery({ name: 'patientId', required: false })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  getPatientTestDetails(
    @Query('patientId') patientId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.service.getPatientTestDetails(patientId, startDate, endDate);
  }

  @Get('analyzer-performance')
  @ApiOperation({
    summary:
      'Analyzer performance stats — tests processed, mappings, and analyte codes per analyzer',
  })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  getAnalyzerPerformance(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.service.getAnalyzerPerformance(startDate, endDate);
  }

  @Get('dept-collection')
  @ApiOperation({ summary: 'Department wise collection statistics' })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  getDeptCollection(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.service.getDeptCollection(startDate, endDate);
  }

  @Get('diagnosis-analysis')
  @ApiOperation({
    summary: 'Diagnosis data analysis — grouped by diagnosis field',
  })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  getDiagnosisAnalysis(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.service.getDiagnosisAnalysis(startDate, endDate);
  }
}
