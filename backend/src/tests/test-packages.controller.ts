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
import { TestPackagesService } from './test-packages.service';
import { JwtAuthGuard } from '../rbac/guards/jwt-auth.guard';
import { PermissionsGuard } from '../rbac/guards/permissions.guard';
import { RequirePermissions } from '../rbac/decorators';
import { CreateTestPackageDto } from './dto/create-test-package.dto';
import { UpdateTestPackageDto } from './dto/update-test-package.dto';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBody,
  ApiBearerAuth,
} from '@nestjs/swagger';

@ApiTags('Test Packages')
@ApiBearerAuth('JWT-auth')
@Controller('test-packages')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class TestPackagesController {
  constructor(private readonly testPackagesService: TestPackagesService) {}

  @Get()
  @RequirePermissions('tests:read')
  @ApiOperation({
    summary: 'List all test packages',
    description: 'Returns all test packages/panels with their included tests.',
  })
  async findAll() {
    return this.testPackagesService.findAll();
  }

  @Post()
  @RequirePermissions('tests:create')
  @ApiOperation({
    summary: 'Create a test package',
    description: 'Creates a new package/panel combining multiple tests.',
  })
  @ApiBody({ type: CreateTestPackageDto })
  async create(@Body() dto: CreateTestPackageDto) {
    return this.testPackagesService.create(dto);
  }

  @Patch(':id')
  @RequirePermissions('tests:update')
  @ApiOperation({
    summary: 'Update a test package',
    description: 'Updates package details including included tests.',
  })
  @ApiParam({ name: 'id', description: 'Test package UUID' })
  async update(@Param('id') id: string, @Body() dto: UpdateTestPackageDto) {
    return this.testPackagesService.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions('tests:delete')
  @ApiOperation({
    summary: 'Delete a test package',
    description: 'Removes a test package from the catalog.',
  })
  @ApiParam({ name: 'id', description: 'Test package UUID' })
  async remove(@Param('id') id: string) {
    return this.testPackagesService.remove(id);
  }
}
