import { Module } from '@nestjs/common';
import { TestSourcesService } from './test-sources.service';
import { TestSourcesController } from './test-sources.controller';

@Module({
  providers: [TestSourcesService],
  controllers: [TestSourcesController],
  exports: [TestSourcesService],
})
export class TestSourcesModule {}
