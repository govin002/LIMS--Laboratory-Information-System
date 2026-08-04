import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { BillSummaryController } from './bill-summary.controller';
import { BillSummaryService } from './bill-summary.service';

@Module({
  imports: [PrismaModule],
  controllers: [BillSummaryController],
  providers: [BillSummaryService],
})
export class BillSummaryModule {}
