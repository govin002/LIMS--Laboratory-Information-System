import { Controller, Get } from '@nestjs/common';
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
}
