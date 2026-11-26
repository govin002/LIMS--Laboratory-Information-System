import { Module } from '@nestjs/common';
import { RbacModule } from './rbac.module';
import { SuperadminGuard } from './guards/superadmin.guard';

/**
 * Isolated module so the SuperadminGuard doesn't have to live inside the
 * RBAC module (avoids circular-dependency issues and keeps the AppModule
 * registrations clean).
 *
 * The guard needs RbacService, which is owned by RbacModule: import it and
 * re-export it so any module that imports SuperadminModule (and uses the
 * guard via @UseGuards) can resolve the guard's dependencies.
 */
@Module({
  imports: [RbacModule],
  providers: [SuperadminGuard],
  exports: [SuperadminGuard, RbacModule],
})
export class SuperadminModule {}
