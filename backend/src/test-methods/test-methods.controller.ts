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
import { TestMethodsService } from './test-methods.service';
import { JwtAuthGuard } from '../rbac/guards/jwt-auth.guard';
import { CreateMethodDto } from './dto/create-method.dto';
import { UpdateMethodDto } from './dto/update-method.dto';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';

@ApiTags('Test Methods')
@ApiBearerAuth('JWT-auth')
@Controller('test-methods')
@UseGuards(JwtAuthGuard)
export class TestMethodsController {
  constructor(private readonly testMethodsService: TestMethodsService) {}

  @Get()
  @ApiOperation({
    summary: 'List all test methods',
    description: 'Returns all test method reference values.',
  })
  findAll() {
    return this.testMethodsService.findAll();
  }

  @Post()
  @ApiOperation({
    summary: 'Create a test method',
    description: 'Adds a new test method to the reference list.',
  })
  create(@Body() dto: CreateMethodDto) {
    return this.testMethodsService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update a test method',
    description: 'Updates a test method reference.',
  })
  @ApiParam({ name: 'id', description: 'Method UUID' })
  update(@Param('id') id: string, @Body() dto: UpdateMethodDto) {
    return this.testMethodsService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete a test method',
    description: 'Removes a test method from the reference list.',
  })
  @ApiParam({ name: 'id', description: 'Method UUID' })
  remove(@Param('id') id: string) {
    return this.testMethodsService.remove(id);
  }
}
