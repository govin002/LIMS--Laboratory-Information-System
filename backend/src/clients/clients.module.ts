import { Module } from '@nestjs/common';
import { ClientsController } from './clients.controller';
import { ClientsService } from './clients.service';
import { PrismaModule } from '../prisma/prisma.module';
import { SuperadminModule } from '../rbac/superadmin.module';

@Module({
  // SuperadminModule: ClientsController uses @UseGuards(SuperadminGuard)
  imports: [PrismaModule, SuperadminModule],
  controllers: [ClientsController],
  providers: [ClientsService],
  exports: [ClientsService],
})
export class ClientsModule {}
