import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { HttpModule } from '@nestjs/axios';
import { ApiIntegrationController } from './api-integration.controller';
import { ApiIntegrationService } from './api-integration.service';
import { ApiIntegrationScheduler } from './api-integration-scheduler.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule, HttpModule, ScheduleModule.forRoot()],
  controllers: [ApiIntegrationController],
  providers: [ApiIntegrationService, ApiIntegrationScheduler],
  exports: [ApiIntegrationService],
})
export class ApiIntegrationModule {}
