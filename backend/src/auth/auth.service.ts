import {
    Injectable,
    UnauthorizedException,
  } from '@nestjs/common';
  import { ConfigService } from '@nestjs/config';
  import { JwtService } from '@nestjs/jwt';
  import { PrismaService } from '../prisma/prisma.service';
  import { RbacService } from '../rbac/rbac.service';
  import * as bcrypt from 'bcrypt';
  import * as crypto from 'crypto';
  
  @Injectable()
  export class AuthService {
    constructor(
      private readonly configService: ConfigService,
      private readonly prisma: PrismaService,
      private readonly jwtService: JwtService,
      private readonly rbacService: RbacService,
    ) {}
  
    /**
     * Authenticate user and return tokens + user profile.
     * Tokens are returned so the controller can set them as httpOnly cookies.
     */
    async login(username: string, password: string) {
      const user = await this.prisma.user.findUnique({ where: { username } });
  
      if (!user || !(await bcrypt.compare(password, user.password))) {
        throw new UnauthorizedException('Invalid credentials');
      }
  
      if (!user.isActive) {
        throw new UnauthorizedException('Account is deactivated');
      }
  
      const [roles, permissions] = await Promise.all([
        this.rbacService.resolveUserRoleNames(user.id),
        this.rbacService.resolveUserPermissions(user.id),
      ]);
  
      return this.generateTokensAndUser(user.id, user.email, user.name);
    }
  
    /**
     * Refresh both access and refresh tokens given a valid refresh token.
     */
    async refresh(refreshToken: string) {
      try {
        const payload = this.jwtService.verify(refreshToken) as { sub: string; email: string };
        const user = await this.prisma.user.findUnique({
          where: { id: payload.sub },
          select: { id: true, email: true, name: true, isActive: true },
        });
  
        if (!user || !user.isActive) {
          throw new UnauthorizedException('User account is inactive or not found.');
        }
  
        return this.generateTokensAndUser(user.id, user.email, user.name);
      } catch {
        throw new UnauthorizedException('Invalid or expired refresh token');
      }
    }

    /**
     * Safe version of refresh that returns null instead of throwing.
     * Used by /auth/refresh to always return 200.
     */
    async safeRefresh(refreshToken: string) {
      try {
        return await this.refresh(refreshToken);
      } catch {
        return null;
      }
    }
  
    /**
     * Validate an access token without throwing — returns user or null.
     * Used by /auth/me to always return 200 instead of 401.
     */
    async validateToken(accessToken: string) {
      try {
        const payload = this.jwtService.verify(accessToken) as { sub: string; email: string };
        return this.getProfile(payload.sub);
      } catch {
        return null;
      }
    }

    /**
     * Return user profile from a validated user ID (called from /auth/me).
     */
    async getProfile(userId: string) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, name: true },
      });
  
      if (!user) {
        throw new UnauthorizedException('User not found');
      }
  
      const [roles, permissions] = await Promise.all([
        this.rbacService.resolveUserRoleNames(user.id),
        this.rbacService.resolveUserPermissions(user.id),
      ]);
  
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        roles,
        permissions,
      };
    }
  
    async register(name: string, username: string, email: string, password: string) {
      const existing = await this.prisma.user.findFirst({ 
        where: { OR: [{ email }, { username }] } 
      });
      if (existing) {
        throw new UnauthorizedException('Username or Email already in use');
      }
  
      const hashedPassword = await bcrypt.hash(password, 10);
  
      const user = await this.prisma.user.create({
        data: { name, username, email, password: hashedPassword },
      });
  
      return { message: 'User created successfully', userId: user.id };
    }
  
    /**
     * Change the current user's password.
     * Verifies the old password before updating to the new one.
     */
    async changePassword(userId: string, currentPassword: string, newPassword: string) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, password: true },
      });
  
      if (!user) {
        throw new UnauthorizedException('User not found');
      }
  
      if (!(await bcrypt.compare(currentPassword, user.password))) {
        throw new UnauthorizedException('Current password is incorrect');
      }
  
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await this.prisma.user.update({
        where: { id: userId },
        data: { password: hashedPassword },
      });
  
      return { message: 'Password changed successfully' };
    }
  
    /**
     * Generate a cryptographically secure CSRF token.
     */
    generateCsrfToken(): string {
      return crypto.randomBytes(32).toString('hex');
    }
  
    /**
     * Generate access + refresh tokens and return them alongside the user profile.
     */
    private async generateTokensAndUser(userId: string, email: string, name: string) {
      const [roles, permissions] = await Promise.all([
        this.rbacService.resolveUserRoleNames(userId),
        this.rbacService.resolveUserPermissions(userId),
      ]);
  
      const payload = { sub: userId, email };
      const accessExpiry = this.configService.get<string>('JWT_ACCESS_EXPIRY', '30m');
      const refreshExpiry = this.configService.get<string>('JWT_REFRESH_EXPIRY', '2h');
      const accessToken = this.jwtService.sign(payload, { expiresIn: accessExpiry } as any);
      const refreshToken = this.jwtService.sign(payload, { expiresIn: refreshExpiry } as any);
  
      const csrfToken = this.generateCsrfToken();
  
      return {
        accessToken,
        refreshToken,
        csrfToken,
        user: {
          id: userId,
          name,
          email,
          roles,
          permissions,
        },
      };
    }
  }