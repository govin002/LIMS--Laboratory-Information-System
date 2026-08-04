import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { MonitoringDashboardController } from './monitoring-dashboard.controller';
import { MonitoringDashboardService } from './monitoring-dashboard.service';

@Module({
  imports: [PrismaModule],
  controllers: [MonitoringDashboardController],
  providers: [MonitoringDashboardService],
})
export class MonitoringDashboardModule {}
