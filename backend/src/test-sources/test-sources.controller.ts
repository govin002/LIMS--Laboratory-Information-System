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
import { TestSourcesService } from './test-sources.service';
import { JwtAuthGuard } from '../rbac/guards/jwt-auth.guard';
import { CreateSourceDto } from './dto/create-source.dto';
import { UpdateSourceDto } from './dto/update-source.dto';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';

@ApiTags('Test Sources')
@ApiBearerAuth('JWT-auth')
@Controller('test-sources')
@UseGuards(JwtAuthGuard)
export class TestSourcesController {
  constructor(private readonly testSourcesService: TestSourcesService) {}

  @Get()
  @ApiOperation({
    summary: 'List all test sources',
    description: 'Returns all test source/lab reference values.',
  })
  findAll() {
    return this.testSourcesService.findAll();
  }

  @Post()
  @ApiOperation({
    summary: 'Create a test source',
    description: 'Adds a new test source (referral lab) to the reference list.',
  })
  create(@Body() dto: CreateSourceDto) {
    return this.testSourcesService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update a test source',
    description: 'Updates a test source reference.',
  })
  @ApiParam({ name: 'id', description: 'Source UUID' })
  update(@Param('id') id: string, @Body() dto: UpdateSourceDto) {
    return this.testSourcesService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete a test source',
    description: 'Removes a test source from the reference list.',
  })
  @ApiParam({ name: 'id', description: 'Source UUID' })
  remove(@Param('id') id: string) {
    return this.testSourcesService.remove(id);
  }
}
