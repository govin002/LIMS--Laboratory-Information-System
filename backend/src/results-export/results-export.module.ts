import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ResultsExportController } from './results-export.controller';
import { ResultsExportService } from './results-export.service';

@Module({
  imports: [PrismaModule],
  controllers: [ResultsExportController],
  providers: [ResultsExportService],
})
export class ResultsExportModule {}
