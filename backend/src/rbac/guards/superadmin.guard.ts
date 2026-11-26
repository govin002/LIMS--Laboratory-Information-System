import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RbacService } from '../rbac.service';

/**
 * Metadata key that marks a handler/class as requiring the Superadmin role.
 *
 * Applied via @RequirePermissions('superadmin:read') on controllers/routes that
 * should only be reachable by a user holding the "Superadmin" role.
 */
export const SUPERADMIN_KEY = 'superadmin';

/** Guard that only allows requests from a user with the "Superadmin" role. */
@Injectable()
export class SuperadminGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly rbacService: RbacService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Read the required permissions/roles metadata from the handler and class.
    const required = this.reflector.getAllAndMerge<string[]>(SUPERADMIN_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // If the guard is not opted into this route, allow it to proceed.
    if (!required || required.length === 0) return true;

    const request = context.switchToHttp().getRequest();
    const user: { id: string; roles?: string[] } | undefined = request.user;

    if (!user) {
      throw new UnauthorizedException('Authentication required.');
    }

    // Resolve the user's role names from the database (authoritative source).
    const roles = await this.rbacService.resolveUserRoleNames(user!.id);

    // The route is restricted to Superadmins only.
    if (!roles.includes('Superadmin')) {
      throw new ForbiddenException(
        'Access denied. This admin area is restricted to Superadmins.',
      );
    }

    return true;
  }
}
