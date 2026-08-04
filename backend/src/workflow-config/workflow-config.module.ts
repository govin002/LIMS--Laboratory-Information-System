import { Module } from '@nestjs/common';
import { WorkflowConfigController } from './workflow-config.controller';
import { WorkflowConfigService } from './workflow-config.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';

@Module({
  imports: [PrismaModule, AuditLogsModule],
  controllers: [WorkflowConfigController],
  providers: [WorkflowConfigService],
  exports: [WorkflowConfigService],
})
export class WorkflowConfigModule {}
