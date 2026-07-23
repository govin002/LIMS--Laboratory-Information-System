import { Module } from '@nestjs/common';
import { TestAntibioticsService } from './test-antibiotics.service';
import { TestAntibioticsController } from './test-antibiotics.controller';

@Module({
  controllers: [TestAntibioticsController],
  providers: [TestAntibioticsService],
  exports: [TestAntibioticsService],
})
export class TestAntibioticsModule {}
