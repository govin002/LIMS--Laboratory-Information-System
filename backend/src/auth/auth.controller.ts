import {
    Body,
    Controller,
    Get,
    Post,
    Req,
    Res,
    UnauthorizedException,
    UseGuards,
  } from '@nestjs/common';
  import { AuthGuard } from '@nestjs/passport';
  import { AuthService } from './auth.service';
  import { IsEmail, IsString, MinLength } from 'class-validator';
  import { ApiProperty, ApiTags, ApiOperation, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
  import type { Request, Response } from 'express';
  
  export class LoginDto {
    @ApiProperty({ example: 'admin', description: 'Unique username' })
    @IsString()
    username: string;
  
    @ApiProperty({ example: 'password123', description: 'Account password (min 6 chars)' })
    @IsString()
    @MinLength(6)
    password: string;
  }
  
  export class ChangePasswordDto {
    @ApiProperty({ example: 'oldPassword123', description: 'Current password' })
    @IsString()
    @MinLength(6)
    currentPassword: string;
  
    @ApiProperty({ example: 'newPassword456', description: 'New password (min 6 chars)' })
    @IsString()
    @MinLength(6)
    newPassword: string;
  }
  
  export class RegisterDto {
    @ApiProperty({ example: 'Admin User', description: 'Full display name' })
    @IsString()
    @MinLength(2)
    name: string;
  
    @ApiProperty({ example: 'admin', description: 'Unique login username' })
    @IsString()
    @MinLength(2)
    username: string;
  
    @ApiProperty({ example: 'admin@lis.local', description: 'Email address' })
    @IsEmail()
    email: string;
  
    @ApiProperty({ example: 'password123', description: 'Account password (min 6 chars)' })
    @IsString()
    @MinLength(6)
    password: string;
  }
  
  @ApiTags('Auth')
  @Controller('auth')
  export class AuthController {
    constructor(
      private readonly authService: AuthService,
    ) {}
  
    /**
     * Helper to set httpOnly cookies for both tokens.
     */
    private setAuthCookies(res: Response, accessToken: string, refreshToken: string, csrfToken: string) {
      const isProduction = process.env.NODE_ENV === 'production';
      const cookieOptions = {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? 'strict' as const : 'lax' as const,
        path: '/',
      };
  
      res.cookie('access_token', accessToken, cookieOptions);
  
      res.cookie('refresh_token', refreshToken, cookieOptions);
  
      // CSRF token cookie — NOT httpOnly so the frontend can read it
      // via document.cookie and send it back as X-CSRF-Token header.
      res.cookie('csrf_token', csrfToken, {
        httpOnly: false,
        secure: isProduction,
        sameSite: isProduction ? 'strict' as const : 'lax' as const,
        path: '/',
      });
    }
  
    /**
     * Clear auth cookies.
     */
    private clearAuthCookies(res: Response) {
      res.clearCookie('access_token', { path: '/' });
      res.clearCookie('refresh_token', { path: '/' });
      res.clearCookie('csrf_token', { path: '/' });
    }
  
    @Post('login')
    @ApiOperation({
      summary: 'Authenticate user',
      description: 'Validates credentials, sets httpOnly cookies, and returns user profile.',
    })
    @ApiBody({ type: LoginDto })
    async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
      const result = await this.authService.login(dto.username, dto.password);
      // Set httpOnly cookies (tokens are not exposed to JavaScript)
      // Sets non-httpOnly csrf_token cookie for CSRF protection (double-submit pattern)
      this.setAuthCookies(res, result.accessToken, result.refreshToken, result.csrfToken);
      // Return only user info to the frontend
      return { user: result.user, csrfToken: result.csrfToken };
    }
  
    @Post('refresh')
    @ApiOperation({
      summary: 'Refresh auth tokens',
      description: 'Uses the refresh_token httpOnly cookie to issue new access + refresh tokens. Returns { user: null } if no valid refresh token (always 200).',
    })
    async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
      const refreshToken = req.cookies?.refresh_token;
      if (!refreshToken) {
        // Clear cookies just in case they're stale
        this.clearAuthCookies(res);
        return { user: null };
      }
      const result = await this.authService.safeRefresh(refreshToken);
      if (!result) {
        // Token invalid or expired — clear cookies silently
        this.clearAuthCookies(res);
        return { user: null };
      }
      this.setAuthCookies(res, result.accessToken, result.refreshToken, result.csrfToken);
      return { user: result.user, csrfToken: result.csrfToken };
    }
  
    @Post('logout')
    @ApiOperation({
      summary: 'Logout user',
      description: 'Clears auth httpOnly cookies.',
    })
    logout(@Res({ passthrough: true }) res: Response) {
      this.clearAuthCookies(res);
      return { message: 'Logged out successfully' };
    }
  
    @Get('me')
    @ApiOperation({
      summary: 'Get current user',
      description: 'Returns the authenticated user\'s profile, or { user: null } if not authenticated. Always returns 200 so the frontend doesn\'t see a console error on page load.',
    })
    async me(@Req() req: Request) {
      // Manually verify the JWT from cookie instead of using the guard,
      // so unauthenticated users get { user: null } (200) instead of 401.
      try {
        const accessToken = req.cookies?.access_token;
        if (!accessToken) {
          return { user: null };
        }
        const user = await this.authService.validateToken(accessToken);
        return { user };
      } catch {
        return { user: null };
      }
    }
  
    @Post('change-password')
    @UseGuards(AuthGuard('jwt'))
    @ApiBearerAuth('JWT-auth')
    @ApiOperation({
      summary: 'Change password',
      description: 'Changes the authenticated user\'s password. Requires current password for verification.',
    })
    @ApiBody({ type: ChangePasswordDto })
    async changePassword(@Req() req: Request, @Body() dto: ChangePasswordDto) {
      const userId = (req as any).user.id;
      return this.authService.changePassword(userId, dto.currentPassword, dto.newPassword);
    }
  
    @Post('register')
    @ApiOperation({
      summary: 'Register new user',
      description: 'Creates a new user account and returns the created user details.',
    })
    @ApiBody({ type: RegisterDto })
    register(@Body() dto: RegisterDto) {
      return this.authService.register(dto.name, dto.username, dto.email, dto.password);
    }
  }