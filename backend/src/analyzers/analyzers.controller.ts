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
import { AnalyzersService } from './analyzers.service';
import { CreateAnalyzerDto } from './dto/create-analyzer.dto';
import { UpdateAnalyzerDto } from './dto/update-analyzer.dto';

@ApiTags('Analyzers')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard('jwt'))
@Controller('analyzers')
export class AnalyzersController {
  constructor(private readonly service: AnalyzersService) {}

  // ── Analyzer CRUD ──────────────────────────────────────────

  @Get()
  @ApiOperation({ summary: 'List all analyzers/instruments' })
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get analyzer by ID' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Register a new analyzer' })
  create(@Body() dto: CreateAnalyzerDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an analyzer' })
  update(@Param('id') id: string, @Body() dto: UpdateAnalyzerDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove an analyzer' })
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
