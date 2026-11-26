import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { BillWorkflowModule } from '../bill-workflow/bill-workflow.module';
import { WorkflowConfigModule } from '../workflow-config/workflow-config.module';
import { PrintSettingsModule } from '../print-settings/print-settings.module';
import { ResultsService } from './results.service';
import { ResultsController } from './results.controller';

@Module({
  imports: [
    PrismaModule,
    BillWorkflowModule,
    WorkflowConfigModule,
    PrintSettingsModule,
  ],
  controllers: [ResultsController],
  providers: [ResultsService],
  exports: [ResultsService],
})
export class ResultsModule {}
