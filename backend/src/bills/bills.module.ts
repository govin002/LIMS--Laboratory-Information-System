import { Module } from '@nestjs/common';
import { BillsService } from './bills.service';
import { BillsController } from './bills.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { BillWorkflowModule } from '../bill-workflow/bill-workflow.module';

@Module({
  imports: [PrismaModule, BillWorkflowModule],
  controllers: [BillsController],
  providers: [BillsService],
  exports: [BillsService],
})
export class BillsModule {}
