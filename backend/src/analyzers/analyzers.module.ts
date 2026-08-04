import { Module } from '@nestjs/common';
import { AnalyzersController } from './analyzers.controller';
import { AnalyzersService } from './analyzers.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [AnalyzersController],
  providers: [AnalyzersService],
  exports: [AnalyzersService],
})
export class AnalyzersModule {}
