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
import { TestOrganismsService } from './test-organisms.service';
import { JwtAuthGuard } from '../rbac/guards/jwt-auth.guard';
import { CreateOrganismDto } from './dto/create-organism.dto';
import { UpdateOrganismDto } from './dto/update-organism.dto';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';

@ApiTags('Test Organisms')
@ApiBearerAuth('JWT-auth')
@Controller('test-organisms')
@UseGuards(JwtAuthGuard)
export class TestOrganismsController {
  constructor(private readonly testOrganismsService: TestOrganismsService) {}

  @Post()
  @ApiOperation({
    summary: 'Create an organism',
    description: 'Adds a new organism to the reference list.',
  })
  create(@Body() dto: CreateOrganismDto) {
    return this.testOrganismsService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'List all organisms',
    description: 'Returns all organisms used in microbiology panels.',
  })
  findAll() {
    return this.testOrganismsService.findAll();
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update an organism',
    description: 'Updates organism reference details.',
  })
  @ApiParam({ name: 'id', description: 'Organism UUID' })
  update(@Param('id') id: string, @Body() dto: UpdateOrganismDto) {
    return this.testOrganismsService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete an organism',
    description: 'Removes an organism from the reference list.',
  })
  @ApiParam({ name: 'id', description: 'Organism UUID' })
  remove(@Param('id') id: string) {
    return this.testOrganismsService.remove(id);
  }
}
