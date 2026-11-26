import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { OutsourceService } from './outsource.service';
import { CreateOutsourceSampleDto } from './dto/create-outsource-sample.dto';
import { UpdateOutsourceSampleDto } from './dto/update-outsource-sample.dto';
import { CreateOutsourceLabDto } from './dto/create-outsource-lab.dto';
import { UpdateOutsourceLabDto } from './dto/update-outsource-lab.dto';

@ApiTags('Outsource')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard('jwt'))
@Controller('outsource')
export class OutsourceController {
  constructor(private readonly service: OutsourceService) {}

  // ─── Outsource Labs ─────────────────────────────────────

  @Get('labs')
  @ApiOperation({ summary: 'List all outsource/reference labs' })
  findAllLabs() {
    return this.service.findAllLabs();
  }

  @Post('labs')
  @ApiOperation({ summary: 'Create an outsource lab' })
  createLab(@Body() dto: CreateOutsourceLabDto) {
    return this.service.createLab(dto);
  }

  @Patch('labs/:id')
  @ApiOperation({ summary: 'Update an outsource lab' })
  updateLab(@Param('id') id: string, @Body() dto: UpdateOutsourceLabDto) {
    return this.service.updateLab(id, dto);
  }

  @Delete('labs/:id')
  @ApiOperation({ summary: 'Delete an outsource lab' })
  removeLab(@Param('id') id: string) {
    return this.service.removeLab(id);
  }

  // ─── Outsource Samples ─────────────────────────────────

  @Get('samples')
  @ApiOperation({ summary: 'List all outsourced samples' })
  @ApiQuery({
    name: 'status',
    required: false,
    description: 'Filter by status: SENT, RECEIVED_IN_LAB, COMPLETED',
  })
  findAllSamples(@Query('status') status?: string) {
    return this.service.findAllSamples(status);
  }

  @Get('samples/:id')
  @ApiOperation({ summary: 'Get an outsourced sample by ID' })
  findOneSample(@Param('id') id: string) {
    return this.service.findOneSample(id);
  }

  @Post('samples')
  @ApiOperation({ summary: 'Create an outsourced sample record' })
  createSample(@Body() dto: CreateOutsourceSampleDto) {
    return this.service.createSample(dto);
  }

  @Patch('samples/:id')
  @ApiOperation({ summary: 'Update an outsourced sample' })
  updateSample(@Param('id') id: string, @Body() dto: UpdateOutsourceSampleDto) {
    return this.service.updateSample(id, dto);
  }

  @Delete('samples/:id')
  @ApiOperation({ summary: 'Delete an outsourced sample record' })
  removeSample(@Param('id') id: string) {
    return this.service.removeSample(id);
  }
}
