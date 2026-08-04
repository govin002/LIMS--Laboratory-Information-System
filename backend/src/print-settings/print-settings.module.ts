import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { PrintSettingsService } from './print-settings.service';

@Module({
  imports: [PrismaModule],
  providers: [PrintSettingsService],
  exports: [PrintSettingsService],
})
export class PrintSettingsModule {}
