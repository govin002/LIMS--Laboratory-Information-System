import { Module } from '@nestjs/common';
import { AnalyteCodesController } from './analyte-codes.controller';
import { AnalyteCodesService } from './analyte-codes.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [AnalyteCodesController],
  providers: [AnalyteCodesService],
  exports: [AnalyteCodesService],
})
export class AnalyteCodesModule {}
