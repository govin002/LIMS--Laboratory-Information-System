import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { AppService } from './app.service';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

@ApiTags('App')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({
    summary: 'Health check / welcome',
    description: 'Returns a simple greeting to verify the API is running.',
  })
  getHello(): string {
    return this.appService.getHello();
  }

  @SkipThrottle()
  @Get('health')
  @ApiOperation({
    summary: 'Detailed health check',
    description:
      'Returns service status, database connectivity, memory usage, and uptime. Returns HTTP 503 when unhealthy.',
  })
  async getHealth(@Res() res: Response) {
    const result = await this.appService.getHealth();
    const status =
      result.status === 'unhealthy'
        ? HttpStatus.SERVICE_UNAVAILABLE
        : HttpStatus.OK;
    return res.status(status).json(result);
  }
}
