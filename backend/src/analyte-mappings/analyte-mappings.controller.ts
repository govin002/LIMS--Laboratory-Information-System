import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AnalyteMappingsService } from './analyte-mappings.service';
import { CreateAnalyteMappingDto } from './dto/create-analyte-mapping.dto';
import { UpdateAnalyteMappingDto } from './dto/update-analyte-mapping.dto';

@ApiTags('Analyte Mappings')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard('jwt'))
@Controller('analyte-mappings')
export class AnalyteMappingsController {
  constructor(private readonly service: AnalyteMappingsService) {}

  @Get()
  @ApiOperation({ summary: 'List all analyte mappings' })
  findAll() {
    return this.service.findAll();
  }

  @Get('by-analyzer/:analyzerId')
  @ApiOperation({ summary: 'Get mappings for a specific analyzer' })
  findByAnalyzer(@Param('analyzerId') analyzerId: string) {
    return this.service.findByAnalyzer(analyzerId);
  }

  @Post()
  @ApiOperation({
    summary: 'Create a mapping (external code → internal analyte code)',
  })
  create(@Body() dto: CreateAnalyteMappingDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a mapping' })
  update(@Param('id') id: string, @Body() dto: UpdateAnalyteMappingDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove a mapping' })
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }

  @Get('resolve/:analyzerId/:analyteCode')
  @ApiOperation({
    summary: 'Resolve an external code to an internal analyte code',
  })
  resolve(
    @Param('analyzerId') analyzerId: string,
    @Param('analyteCode') analyteCode: string,
  ) {
    return this.service.resolve(analyzerId, analyteCode);
  }
}
