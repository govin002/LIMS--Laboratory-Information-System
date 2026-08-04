import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { BillWorkflowService } from './bill-workflow.service';

@Module({
  imports: [PrismaModule],
  providers: [BillWorkflowService],
  exports: [BillWorkflowService],
})
export class BillWorkflowModule {}
