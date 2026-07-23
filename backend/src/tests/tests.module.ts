import { Module } from '@nestjs/common';
import { TestsService } from './tests.service';
import { TestsController } from './tests.controller';
import { TestPackagesService } from './test-packages.service';
import { TestPackagesController } from './test-packages.controller';

@Module({
  providers: [TestsService, TestPackagesService],
  controllers: [TestsController, TestPackagesController],
  exports: [TestsService, TestPackagesService],
})
export class TestsModule {}
