import {
  Controller, Get, Post, Patch, Delete,
  Param, Body, Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TemplatesService } from './templates.service';

@ApiTags('Templates')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard('jwt'))
@Controller('templates')
export class TemplatesController {
  constructor(private readonly service: TemplatesService) {}

  @Get()
  @ApiOperation({ summary: 'List all templates', description: 'Optional ?type=report|bill|sticker filter.' })
  findAll(@Query('type') type?: string) {
    return this.service.findAll(type);
  }

  @Get('default/:type')
  @ApiOperation({ summary: 'Get default template for a type' })
  getDefault(@Param('type') type: string) {
    return this.service.getDefaultForType(type);
  }

  @Get(':type/:category')
  @ApiOperation({ summary: 'Get template by type and category' })
  findByTypeAndCategory(
    @Param('type') type: string,
    @Param('category') category: string,
  ) {
    return this.service.findByTypeAndCategory(type, category);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get template by ID' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create or update (upsert) a template' })
  upsert(@Body() body: {
    type: string;
    category: string;
    name: string;
    content?: any;
    isDefault?: boolean;
    pageSize?: string;
  }) {
    return this.service.upsert(body);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a template' })
  delete(@Param('id') id: string) {
    return this.service.delete(id);
  }

  @Post('seed')
  @ApiOperation({ summary: 'Seed default templates' })
  seed() {
    return this.service.seedDefaults();
  }
}
