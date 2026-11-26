import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { jest } from '@jest/globals';
import { SuperadminGuard } from './superadmin.guard';
import { RbacService } from '../rbac.service';

describe('SuperadminGuard', () => {
  let guard: SuperadminGuard;
  let rbacService: { resolveUserRoleNames: jest.Mock };
  let reflector: { getAllAndMerge: jest.Mock };

  beforeEach(async () => {
    rbacService = {
      resolveUserRoleNames: jest.fn(),
    };

    // Mock Reflector so the guard reads a controlled metadata value.
    reflector = {
      getAllAndMerge: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SuperadminGuard,
        { provide: RbacService, useValue: rbacService },
        { provide: Reflector, useValue: reflector },
      ],
    }).compile();

    guard = module.get<SuperadminGuard>(SuperadminGuard);
  });

  it('returns true when the user has the Superadmin role', async () => {
    rbacService.resolveUserRoleNames.mockResolvedValue(['Admin', 'Superadmin']);

    // Wire the shared reflector mock to return the superadmin mark as metadata.
    reflector.getAllAndMerge.mockReturnValue(['superadmin']);

    const context = createContext({ id: 'user-1' });
    const result = await guard.canActivate(context);

    expect(result).toBe(true);
    expect(rbacService.resolveUserRoleNames).toHaveBeenCalledWith('user-1');
  });

  it('returns true (skip) when the route is not superadmin-gated', async () => {
    // Wire the shared reflector mock to return an empty array (no metadata) → guard skips.
    reflector.getAllAndMerge.mockReturnValue([]);

    const context = createContext({ id: 'user-1' });
    const result = await guard.canActivate(context);

    expect(result).toBe(true);
  });

  it('throws ForbiddenException when the user lacks Superadmin role', async () => {
    rbacService.resolveUserRoleNames.mockResolvedValue(['Admin']);

    // Wire the shared reflector mock to return the superadmin mark as metadata.
    reflector.getAllAndMerge.mockReturnValue(['superadmin']);

    const context = createContext({ id: 'user-2' });
    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
    expect(rbacService.resolveUserRoleNames).toHaveBeenCalledWith('user-2');
  });

  it('throws UnauthorizedException when there is no user', async () => {
    // Wire the shared reflector mock to return the superadmin mark as metadata.
    reflector.getAllAndMerge.mockReturnValue(['superadmin']);

    const context = createContext(undefined);
    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });
});

function createContext(
  user: { id: string } | undefined,
): ExecutionContext {
  const req = { user };
  // Supply a handler that carries the superadmin mark via the reflector.
  const handler: any = () => {};

  return {
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => handler,
    getClass: () => ({} as any),
    getReflector: () => ({ getAllAndMerge: reflector.getAllAndMerge } as unknown as Reflector),
  } as unknown as ExecutionContext;
}
