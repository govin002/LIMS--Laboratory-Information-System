import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { RbacService } from '../rbac/rbac.service';

/**
 * Extract JWT from httpOnly cookie first, falling back to Bearer header.
 * This allows both cookie-based auth (browser) and Bearer token auth (API clients).
 */
const cookieOrBearerExtractor = (req: Request): string | null => {
  // 1. Try reading from httpOnly cookie
  if (req?.cookies?.access_token) {
    return req.cookies.access_token;
  }
  // 2. Fall back to Bearer header
  const bearerToken = ExtractJwt.fromAuthHeaderAsBearerToken()(req);
  if (bearerToken) {
    return bearerToken;
  }
  return null;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly rbacService: RbacService,
  ) {
    const secret = configService.get<string>('JWT_SECRET');
    if (!secret) {
      throw new Error(
        'JWT_SECRET environment variable is required. Set it in .env',
      );
    }
    super({
      jwtFromRequest: cookieOrBearerExtractor,
      secretOrKey: secret,
      ignoreExpiration: false,
    });
  }

  async validate(payload: { sub: string; email: string }) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        username: true,
        name: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('User account is inactive or not found.');
    }

    const [roles, permissions] = await Promise.all([
      this.rbacService.resolveUserRoleNames(user.id),
      this.rbacService.resolveUserPermissions(user.id),
    ]);

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      name: user.name,
      roles,
      permissions,
    };
  }
}
