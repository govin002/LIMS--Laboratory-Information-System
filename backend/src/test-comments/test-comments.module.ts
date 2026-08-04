import { Module } from '@nestjs/common';
import { TestCommentsController } from './test-comments.controller';
import { TestCommentsService } from './test-comments.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [TestCommentsController],
  providers: [TestCommentsService],
  exports: [TestCommentsService],
})
export class TestCommentsModule {}
