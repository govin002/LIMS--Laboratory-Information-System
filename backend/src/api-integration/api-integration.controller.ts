import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import type { ApiIntegrationConfig } from './api-integration.service';
import { ApiIntegrationService } from './api-integration.service';

@ApiTags('API Integration')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard('jwt'))
@Controller('api-integration')
export class ApiIntegrationController {
  constructor(private readonly service: ApiIntegrationService) {}

  // ── Config ────────────────────────────────────────────────────

  @Get(':key')
  @ApiOperation({
    summary: 'Get API integration configuration (result or workOrder)',
  })
  getConfig(@Param('key') key: string) {
    return this.service.getConfig(key as 'result' | 'workOrder');
  }

  @Patch(':key')
  @ApiOperation({ summary: 'Save API integration configuration' })
  saveConfig(@Param('key') key: string, @Body() config: ApiIntegrationConfig) {
    return this.service.saveConfig(key as 'result' | 'workOrder', config);
  }

  @Delete(':key')
  @ApiOperation({ summary: 'Delete API integration configuration' })
  deleteConfig(@Param('key') key: string) {
    return this.service.deleteConfig(key as 'result' | 'workOrder');
  }

  // ── Test ──────────────────────────────────────────────────────

  @Post('test/result')
  @ApiOperation({ summary: 'Send a test payload to the Result API endpoint' })
  testResultApi(@Body() config: ApiIntegrationConfig) {
    return this.service.testResultApi(config);
  }

  @Post('test/work-order')
  @ApiOperation({
    summary: 'Send a test request to the Work Order API endpoint',
  })
  testWorkOrderApi(@Body() config: ApiIntegrationConfig) {
    return this.service.testWorkOrderApi(config);
  }

  // ── Send / Fetch (live) ──────────────────────────────────────

  @Post('send-results')
  @ApiOperation({ summary: 'Send completed results for bill item IDs' })
  sendResults(@Body() body: { billItemIds: string[] }) {
    return this.service.sendResults(body.billItemIds);
  }

  @Get('fetch-orders')
  @ApiOperation({ summary: 'Fetch work orders for a given analyzer ID' })
  @ApiQuery({ name: 'analyzerId', required: true })
  async fetchWorkOrders(@Query('analyzerId') analyzerId: string) {
    return this.service.fetchWorkOrders(analyzerId);
  }

  // ── Logs ──────────────────────────────────────────────────────

  @Get('logs')
  @ApiOperation({ summary: 'Get API integration audit logs' })
  @ApiQuery({ name: 'limit', required: false, example: 50 })
  @ApiQuery({ name: 'offset', required: false, example: 0 })
  getLogs(@Query('limit') limit?: string, @Query('offset') offset?: string) {
    return this.service.getLogs(
      limit ? Math.min(200, Math.max(1, parseInt(limit, 10))) : 50,
      offset ? Math.max(0, parseInt(offset, 10)) : 0,
    );
  }

  @Delete('logs')
  @ApiOperation({ summary: 'Clear all API integration logs' })
  clearLogs() {
    return this.service.clearLogs();
  }
}
