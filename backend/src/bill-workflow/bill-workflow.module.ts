import { Module, forwardRef } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { BillWorkflowService } from './bill-workflow.service';
import { BillsModule } from '../bills/bills.module';

@Module({
  imports: [PrismaModule],
  providers: [BillWorkflowService],
  exports: [BillWorkflowService],
})
export class BillWorkflowModule {}
