import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { RbacService } from './rbac.service';
import { SuperadminGuard } from './guards/superadmin.guard';

/**
 * Isolated module so the SuperadminGuard doesn't have to live inside the
 * RBAC module (avoids circular-dependency issues and keeps the AppModule
 * registrations clean).
 */
@Module({
  imports: [PrismaModule],
  providers: [SuperadminGuard],
  exports: [SuperadminGuard, RbacService],
})
export class SuperadminModule {}
