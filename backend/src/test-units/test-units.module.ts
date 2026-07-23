import { Module } from '@nestjs/common';
import { TestUnitsService } from './test-units.service';
import { TestUnitsController } from './test-units.controller';

@Module({
  providers: [TestUnitsService],
  controllers: [TestUnitsController],
  exports: [TestUnitsService],
})
export class TestUnitsModule {}
