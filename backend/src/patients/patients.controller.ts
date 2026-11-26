import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PatientsService } from './patients.service';
import { Prisma } from '@prisma/client';
import { CreatePatientDto } from './dto/create-patient.dto';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiBody,
} from '@nestjs/swagger';

/**
 * Registration drives can burst (health camps, bulk entry, E2E runs): lift
 * the per-IP global throttle for this controller. The global limits
 * (30 req/2s + 100 req/min in app.module.ts) reject legitimate bursts of
 * ~10 requests per patient. Auth/login keeps the strict global limits.
 */
@Throttle({
  short: { ttl: 2000, limit: 300 },
  medium: { ttl: 60000, limit: 600 },
})
@ApiTags('Patients')
@Controller('patients')
export class PatientsController {
  constructor(private readonly patientsService: PatientsService) {}

  @Post()
  @ApiOperation({
    summary: 'Register a new patient',
    description: 'Creates a new patient record with demographic information.',
  })
  @ApiBody({ type: CreatePatientDto })
  async create(@Body() data: CreatePatientDto) {
    return this.patientsService.create(data as any);
  }

  @Get()
  @ApiOperation({
    summary: 'List all patients (paginated)',
    description:
      'Returns paginated registered patients, optionally filtered by registration date range.',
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
    example: 25,
  })
  @ApiQuery({
    name: 'startDate',
    description: 'Filter from registration date (ISO 8601)',
    required: false,
  })
  @ApiQuery({
    name: 'endDate',
    description: 'Filter to registration date (ISO 8601)',
    required: false,
  })
  @ApiQuery({
    name: 'clientId',
    description: 'Filter by referring client',
    required: false,
  })
  findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('clientId') clientId?: string,
  ) {
    const pageNum = page ? Math.max(1, parseInt(page, 10) || 1) : 1;
    const limitNum = limit
      ? Math.min(200, Math.max(1, parseInt(limit, 10) || 100))
      : 100;
    return this.patientsService.findAll(
      pageNum,
      limitNum,
      startDate,
      endDate,
      clientId,
    );
  }

  @Get('search')
  @ApiOperation({
    summary: 'Search patients',
    description:
      'Search patients by name, PID, bill number, or lab number — optionally filtered by registration date range.',
  })
  @ApiQuery({ name: 'q', description: 'Search query', example: 'John' })
  @ApiQuery({
    name: 'searchBy',
    description: 'Field to search: pid, name, billNo, labNo (default: all)',
    required: false,
    example: 'name',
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
    name: 'clientId',
    description: 'Filter by referring client',
    required: false,
  })
  search(
    @Query('q') query: string,
    @Query('searchBy') searchBy?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('clientId') clientId?: string,
  ) {
    return this.patientsService.search(
      query,
      startDate,
      endDate,
      searchBy,
      clientId,
    );
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get patient by ID',
    description: 'Returns a single patient record with billing history.',
  })
  @ApiParam({ name: 'id', description: 'Patient UUID' })
  findOne(@Param('id') id: string) {
    return this.patientsService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update a patient',
    description: 'Updates patient demographic information.',
  })
  @ApiParam({ name: 'id', description: 'Patient UUID' })
  @ApiBody({
    description:
      'Patient fields to update (see CreatePatientDto for field reference)',
  })
  update(@Param('id') id: string, @Body() data: Prisma.PatientUpdateInput) {
    return this.patientsService.update(id, data as any);
  }
}
