import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Delete,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { TestsService } from './tests.service';
import { CreateTestDto } from './dto/create-test.dto';
import { UpdateTestDto } from './dto/update-test.dto';
import { CreateParameterDto } from './dto/create-parameter.dto';
import { UpdateParameterDto } from './dto/update-parameter.dto';
import { ApiTags, ApiOperation, ApiParam, ApiBody } from '@nestjs/swagger';

/** Catalog reads happen on every result-entry screen; result entry is
    bursty, so lift the per-IP global throttle for this controller. */
@Throttle({
  short: { ttl: 2000, limit: 300 },
  medium: { ttl: 60000, limit: 600 },
})
@ApiTags('Tests')
@Controller('tests')
export class TestsController {
  constructor(private readonly testsService: TestsService) {}

  @Get()
  @ApiOperation({
    summary: 'List all tests',
    description:
      'Returns all laboratory tests with their parameters and metadata.',
  })
  findAll() {
    return this.testsService.findAll();
  }

  @Get('active')
  @ApiOperation({
    summary: 'List active tests',
    description: 'Returns only active tests used for billing dropdowns.',
  })
  findActive() {
    return this.testsService.findActive();
  }

  @Get('parameters')
  @ApiOperation({
    summary: 'Get all parameters across all tests',
    description:
      'Returns every test parameter with its parent test and unit. Used by AnalyzerSettings for analyte mapping.',
  })
  findAllParametersGlobal() {
    return this.testsService.findAllParametersGlobal();
  }

  @Post()
  @ApiOperation({
    summary: 'Create a test',
    description: 'Creates a new laboratory test entry.',
  })
  @ApiBody({ type: CreateTestDto })
  create(@Body() dto: CreateTestDto) {
    return this.testsService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update a test',
    description: 'Updates test details including name, price, and status.',
  })
  @ApiParam({ name: 'id', description: 'Test UUID' })
  update(@Param('id') id: string, @Body() dto: UpdateTestDto) {
    return this.testsService.update(id, dto);
  }

  @Get(':id/parameters')
  @ApiOperation({
    summary: 'Get test parameters',
    description: 'Returns all parameters (result fields) for a given test.',
  })
  @ApiParam({ name: 'id', description: 'Test UUID' })
  findAllParameters(@Param('id') id: string) {
    return this.testsService.findAllParameters(id);
  }

  @Post(':id/parameters')
  @ApiOperation({
    summary: 'Add parameter to test',
    description: 'Creates a new parameter (result field) for a test.',
  })
  @ApiParam({ name: 'id', description: 'Test UUID' })
  @ApiBody({ type: CreateParameterDto })
  createParameter(
    @Param('id') testId: string,
    @Body() dto: CreateParameterDto,
  ) {
    return this.testsService.createParameter(testId, dto);
  }

  @Patch('parameters/:paramId')
  @ApiOperation({
    summary: 'Update a parameter',
    description: 'Updates a test parameter definition.',
  })
  @ApiParam({ name: 'paramId', description: 'Parameter UUID' })
  updateParameter(
    @Param('paramId') paramId: string,
    @Body() dto: UpdateParameterDto,
  ) {
    return this.testsService.updateParameter(paramId, dto);
  }

  @Delete('parameters/:paramId')
  @ApiOperation({
    summary: 'Delete a parameter',
    description: 'Removes a parameter from a test.',
  })
  @ApiParam({ name: 'paramId', description: 'Parameter UUID' })
  deleteParameter(@Param('paramId') paramId: string) {
    return this.testsService.deleteParameter(paramId);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete a test',
    description: 'Removes a test from the catalog.',
  })
  @ApiParam({ name: 'id', description: 'Test UUID' })
  remove(@Param('id') id: string) {
    return this.testsService.remove(id);
  }
}
