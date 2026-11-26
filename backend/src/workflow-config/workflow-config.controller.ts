import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { WorkflowConfigService } from './workflow-config.service';
import { CreateWorkflowStageDto } from './dto/create-workflow-stage.dto';
import { UpdateWorkflowStageDto } from './dto/update-workflow-stage.dto';

@ApiTags('Workflow Config')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard('jwt'))
@Controller('workflow-config')
export class WorkflowConfigController {
  constructor(private readonly service: WorkflowConfigService) {}

  @Get()
  @ApiOperation({ summary: 'Get all workflow stage permissions' })
  findAll() {
    return this.service.findAll();
  }

  @Get('stages')
  @ApiOperation({
    summary: 'Get available workflow stages with their role mappings',
  })
  getStages() {
    return this.service.getStages();
  }

  @Post()
  @ApiOperation({ summary: 'Add a role to a workflow stage' })
  create(@Body() dto: CreateWorkflowStageDto, @Req() req: Request) {
    const userId = (req as any).user?.id;
    return this.service.create(dto, userId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a workflow stage permission' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateWorkflowStageDto,
    @Req() req: Request,
  ) {
    const userId = (req as any).user?.id;
    return this.service.update(id, dto, userId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove a role from a workflow stage' })
  remove(@Param('id') id: string, @Req() req: Request) {
    const userId = (req as any).user?.id;
    return this.service.remove(id, userId);
  }
}
