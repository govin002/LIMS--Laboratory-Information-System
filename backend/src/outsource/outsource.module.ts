import { Module } from '@nestjs/common';
import { OutsourceController } from './outsource.controller';
import { OutsourceService } from './outsource.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [OutsourceController],
  providers: [OutsourceService],
  exports: [OutsourceService],
})
export class OutsourceModule {}
