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
import { TestUnitsService } from './test-units.service';
import { JwtAuthGuard } from '../rbac/guards/jwt-auth.guard';
import { CreateUnitDto } from './dto/create-unit.dto';
import { UpdateUnitDto } from './dto/update-unit.dto';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';

@ApiTags('Test Units')
@ApiBearerAuth('JWT-auth')
@Controller('test-units')
@UseGuards(JwtAuthGuard)
export class TestUnitsController {
  constructor(private readonly testUnitsService: TestUnitsService) {}

  @Get()
  @ApiOperation({
    summary: 'List all test units',
    description: 'Returns all test unit of measure reference values.',
  })
  findAll() {
    return this.testUnitsService.findAll();
  }

  @Post()
  @ApiOperation({
    summary: 'Create a test unit',
    description: 'Adds a new unit of measure to the reference list.',
  })
  create(@Body() dto: CreateUnitDto) {
    return this.testUnitsService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update a test unit',
    description: 'Updates a unit of measure reference.',
  })
  @ApiParam({ name: 'id', description: 'Unit UUID' })
  update(@Param('id') id: string, @Body() dto: UpdateUnitDto) {
    return this.testUnitsService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete a test unit',
    description: 'Removes a unit of measure from the reference list.',
  })
  @ApiParam({ name: 'id', description: 'Unit UUID' })
  remove(@Param('id') id: string) {
    return this.testUnitsService.remove(id);
  }
}
