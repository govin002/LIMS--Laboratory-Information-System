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
import { AnalyteCodesService } from './analyte-codes.service';
import { CreateAnalyteCodeDto } from './dto/create-analyte-code.dto';
import { UpdateAnalyteCodeDto } from './dto/update-analyte-code.dto';

@ApiTags('Analyte Codes')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard('jwt'))
@Controller('analyte-codes')
export class AnalyteCodesController {
  constructor(private readonly service: AnalyteCodesService) {}

  @Get()
  @ApiOperation({ summary: 'List all analyte codes' })
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an analyte code by ID' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new analyte code' })
  create(@Body() dto: CreateAnalyteCodeDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an analyte code' })
  update(@Param('id') id: string, @Body() dto: UpdateAnalyteCodeDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove an analyte code' })
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
