import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { BillWorkflowModule } from '../bill-workflow/bill-workflow.module';
import { ResultsService } from './results.service';
import { ResultsController } from './results.controller';

@Module({
  imports: [PrismaModule, BillWorkflowModule],
  controllers: [ResultsController],
  providers: [ResultsService],
  exports: [ResultsService],
})
export class ResultsModule {}
