import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { DepartmentsService } from './departments.service';
import { JwtAuthGuard } from '../rbac/guards/jwt-auth.guard';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';

@ApiTags('Departments')
@ApiBearerAuth('JWT-auth')
@Controller('departments')
@UseGuards(JwtAuthGuard)
export class DepartmentsController {
  constructor(private readonly departmentsService: DepartmentsService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a department',
    description: 'Creates a new laboratory department.',
  })
  create(@Body() dto: CreateDepartmentDto) {
    return this.departmentsService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'List all departments',
    description: 'Returns all departments with their test counts.',
  })
  findAll() {
    return this.departmentsService.findAll();
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get department by ID',
    description: 'Returns a single department with its associated tests.',
  })
  @ApiParam({ name: 'id', description: 'Department UUID' })
  findOne(@Param('id') id: string) {
    return this.departmentsService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update a department',
    description: 'Updates department details.',
  })
  @ApiParam({ name: 'id', description: 'Department UUID' })
  update(@Param('id') id: string, @Body() dto: UpdateDepartmentDto) {
    return this.departmentsService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete a department',
    description: 'Deletes a department. Fails if tests are associated.',
  })
  @ApiParam({ name: 'id', description: 'Department UUID' })
  remove(@Param('id') id: string) {
    return this.departmentsService.remove(id);
  }
}
