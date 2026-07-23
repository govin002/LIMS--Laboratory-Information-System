import { Module } from '@nestjs/common';
import { DevController } from './dev.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [PrismaModule, ConfigModule],
  controllers: [DevController],
})
export class DevModule {}
