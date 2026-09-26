import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { PatientTestDetailsController } from './patient-test-details.controller';
import { PatientTestDetailsService } from './patient-test-details.service';

@Module({
  imports: [PrismaModule],
  controllers: [PatientTestDetailsController],
  providers: [PatientTestDetailsService],
})
export class PatientTestDetailsModule {}
