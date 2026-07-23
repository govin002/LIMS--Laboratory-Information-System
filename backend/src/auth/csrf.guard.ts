import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { Request } from 'express';

/**
 * CSRF protection guard using the Double Submit Cookie pattern.
 *
 * - Safe methods (GET, HEAD, OPTIONS) are allowed through.
 * - Auth endpoints (/auth/*) are also allowed (they set/clear CSRF cookies).
 * - For mutating requests (POST, PUT, PATCH, DELETE), the guard requires
 *   an `X-CSRF-Token` header whose value matches the `csrf_token` cookie.
 *
 * The csrf_token cookie is set by the login/refresh endpoints with
 * httpOnly=false so the frontend can read it and include it as a header.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(
    context: ExecutionContext,
  ): boolean | Promise<boolean> | Observable<boolean> {
    const request = context.switchToHttp().getRequest<Request>();

    // 1. Allow safe methods through
    const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
    if (safeMethods.includes(request.method)) {
      return true;
    }

    // 2. Allow auth endpoints through (they manage CSRF cookies)
    if (request.path?.startsWith('/auth/')) {
      return true;
    }

    // 3. Validate CSRF token for mutating requests
    const csrfCookie = request.cookies?.csrf_token;
    const csrfHeader = request.headers['x-csrf-token'];

    if (!csrfCookie || !csrfHeader) {
      throw new ForbiddenException('Missing CSRF token');
    }

    if (csrfCookie !== csrfHeader) {
      throw new ForbiddenException('Invalid CSRF token');
    }

    return true;
  }
}
