import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, Query, UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { SignaturesService } from './signatures.service';
import { JwtAuthGuard } from '../rbac/guards/jwt-auth.guard';
import { CreateSignatureDto } from './dto/create-signature.dto';
import { UpdateSignatureDto } from './dto/update-signature.dto';

@ApiTags('Department Signatures')
@Controller('signatures')
export class SignaturesController {
  constructor(private readonly signaturesService: SignaturesService) {}

  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Get()
  @ApiOperation({
    summary: 'List all signatures',
    description: 'Returns all department signatures. Optionally filter by department.',
  })
  @ApiQuery({ name: 'departmentId', required: false, description: 'Filter by department UUID' })
  @ApiQuery({ name: 'grouped', required: false, description: 'Set to "true" to group results by department' })
  async findAll(
    @Query('departmentId') departmentId?: string,
    @Query('grouped') grouped?: string,
  ) {
    if (grouped === 'true') {
      return this.signaturesService.findAllGrouped();
    }
    if (departmentId) {
      return this.signaturesService.findByDepartment(departmentId);
    }
    return this.signaturesService.findAll();
  }

  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Get(':id')
  @ApiOperation({ summary: 'Get a signature by ID' })
  async findOne(@Param('id') id: string) {
    return this.signaturesService.findOne(id);
  }

  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Post()
  @ApiOperation({ summary: 'Create a new department signature' })
  async create(@Body() dto: CreateSignatureDto) {
    return this.signaturesService.create(dto);
  }

  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a department signature' })
  async update(@Param('id') id: string, @Body() dto: UpdateSignatureDto) {
    return this.signaturesService.update(id, dto);
  }

  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a department signature' })
  async remove(@Param('id') id: string) {
    return this.signaturesService.remove(id);
  }
}
