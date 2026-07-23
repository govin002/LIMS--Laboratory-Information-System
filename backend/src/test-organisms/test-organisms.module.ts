import { Module } from '@nestjs/common';
import { TestOrganismsService } from './test-organisms.service';
import { TestOrganismsController } from './test-organisms.controller';

@Module({
  controllers: [TestOrganismsController],
  providers: [TestOrganismsService],
  exports: [TestOrganismsService],
})
export class TestOrganismsModule {}
