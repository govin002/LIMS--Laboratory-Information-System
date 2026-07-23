import {
    CanActivate,
    ExecutionContext,
    ForbiddenException,
    Injectable,
    UnauthorizedException,
  } from '@nestjs/common';
  import { Reflector } from '@nestjs/core';
  import { PERMISSIONS_KEY } from '../decorators';
  import type { AuthenticatedUser } from '../decorators';
  
  @Injectable()
  export class PermissionsGuard implements CanActivate {
    constructor(private readonly reflector: Reflector) {}
  
    canActivate(context: ExecutionContext): boolean {
      const required = this.reflector.getAllAndMerge<string[]>(PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);
  
      if (!required || required.length === 0) return true;
  
      const request = context.switchToHttp().getRequest();
      const user: AuthenticatedUser | undefined = request.user;
  
      if (!user) {
        throw new UnauthorizedException('Authentication required.');
      }
  
      const userPermissions = new Set(user.permissions ?? []);
      const missing = required.filter((p) => !userPermissions.has(p));
  
      if (missing.length > 0) {
        throw new ForbiddenException(
          `Access denied. Missing permission(s): ${missing.join(', ')}`,
        );
      }
  
      return true;
    }
  }