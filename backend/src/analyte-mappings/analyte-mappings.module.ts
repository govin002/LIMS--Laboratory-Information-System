import { Module } from '@nestjs/common';
import { AnalyteMappingsController } from './analyte-mappings.controller';
import { AnalyteMappingsService } from './analyte-mappings.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [AnalyteMappingsController],
  providers: [AnalyteMappingsService],
  exports: [AnalyteMappingsService],
})
export class AnalyteMappingsModule {}
