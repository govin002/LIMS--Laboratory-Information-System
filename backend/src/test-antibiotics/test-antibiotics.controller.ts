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
import { TestAntibioticsService } from './test-antibiotics.service';
import { JwtAuthGuard } from '../rbac/guards/jwt-auth.guard';
import { CreateAntibioticDto } from './dto/create-antibiotic.dto';
import { UpdateAntibioticDto } from './dto/update-antibiotic.dto';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';

@ApiTags('Test Antibiotics')
@ApiBearerAuth('JWT-auth')
@Controller('test-antibiotics')
@UseGuards(JwtAuthGuard)
export class TestAntibioticsController {
  constructor(
    private readonly testAntibioticsService: TestAntibioticsService,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Create an antibiotic',
    description: 'Adds a new antibiotic to the reference list.',
  })
  create(@Body() dto: CreateAntibioticDto) {
    return this.testAntibioticsService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'List all antibiotics',
    description: 'Returns all antibiotics used in AST panels.',
  })
  findAll() {
    return this.testAntibioticsService.findAll();
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update an antibiotic',
    description: 'Updates antibiotic details.',
  })
  @ApiParam({ name: 'id', description: 'Antibiotic UUID' })
  update(@Param('id') id: string, @Body() dto: UpdateAntibioticDto) {
    return this.testAntibioticsService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete an antibiotic',
    description: 'Removes an antibiotic from the reference list.',
  })
  @ApiParam({ name: 'id', description: 'Antibiotic UUID' })
  remove(@Param('id') id: string) {
    return this.testAntibioticsService.remove(id);
  }
}
