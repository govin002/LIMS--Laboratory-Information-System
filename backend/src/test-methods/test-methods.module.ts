import { Module } from '@nestjs/common';
import { TestMethodsService } from './test-methods.service';
import { TestMethodsController } from './test-methods.controller';

@Module({
  providers: [TestMethodsService],
  controllers: [TestMethodsController],
  exports: [TestMethodsService],
})
export class TestMethodsModule {}
