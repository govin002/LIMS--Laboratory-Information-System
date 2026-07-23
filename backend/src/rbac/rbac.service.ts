import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
  } from '@nestjs/common';
  import { PrismaService } from '../prisma/prisma.service';
  import {
    CreateRoleDto,
    UpdateRoleDto,
    AssignPermissionsDto,
    AssignRolesToUserDto,
  } from './dto';
  
  @Injectable()
  export class RbacService {
    constructor(private readonly prisma: PrismaService) {}
  
    async getAllPermissions() {
      const perms = await this.prisma.permission.findMany({
        orderBy: [{ resource: 'asc' }, { action: 'asc' }],
      });
      const grouped: Record<string, typeof perms> = {};
      for (const p of perms) {
        grouped[p.resource] ??= [];
        grouped[p.resource].push(p);
      }
      return grouped;
    }
  
    async getAllRoles() {
      return this.prisma.role.findMany({
        include: {
          rolePermissions: { include: { permission: true } },
          _count: { select: { userRoles: true } },
        },
        orderBy: { createdAt: 'asc' },
      });
    }
  
    async getRoleById(id: string) {
      const role = await this.prisma.role.findUnique({
        where: { id },
        include: {
          rolePermissions: { include: { permission: true } },
          userRoles: {
            include: {
              user: { select: { id: true, name: true, email: true } },
            },
          },
        },
      });
      if (!role) throw new NotFoundException(`Role ${id} not found`);
      return role;
    }
  
    async createRole(dto: CreateRoleDto, createdById: string) {
      const existing = await this.prisma.role.findUnique({
        where: { name: dto.name },
      });
      if (existing) throw new ConflictException(`Role "${dto.name}" already exists`);
  
      const role = await this.prisma.role.create({
        data: { name: dto.name, description: dto.description, isSystem: false },
      });
  
      if (dto.permissionIds?.length) {
        await this.assignPermissionsToRole(
          role.id,
          { permissionIds: dto.permissionIds },
          createdById,
        );
      }
  
      await this.audit(createdById, 'ROLE_CREATED', 'roles', role.id, {
        name: role.name,
      });
      return this.getRoleById(role.id);
    }
  
    async updateRole(id: string, dto: UpdateRoleDto, updatedById: string) {
      const role = await this.getRoleById(id);
      if (role.isSystem && dto.name) {
        throw new BadRequestException('Cannot rename a system role');
      }
      await this.prisma.role.update({
        where: { id },
        data: {
          ...(dto.name && { name: dto.name }),
          ...(dto.description !== undefined && { description: dto.description }),
        },
      });
      await this.audit(updatedById, 'ROLE_UPDATED', 'roles', id, dto);
      return this.getRoleById(id);
    }
  
    async deleteRole(id: string, deletedById: string) {
      const role = await this.getRoleById(id);
      if (role.isSystem) {
        throw new BadRequestException('System roles cannot be deleted');
      }
      await this.prisma.role.delete({ where: { id } });
      await this.audit(deletedById, 'ROLE_DELETED', 'roles', id, {
        name: role.name,
      });
      return { message: `Role "${role.name}" deleted` };
    }
  
    async setRolePermissions(
      roleId: string,
      dto: AssignPermissionsDto,
      grantedById: string,
    ) {
      await this.getRoleById(roleId);
      const perms = await this.prisma.permission.findMany({
        where: { id: { in: dto.permissionIds } },
      });
      if (perms.length !== dto.permissionIds.length) {
        throw new BadRequestException('One or more permission IDs are invalid');
      }
      await this.prisma.$transaction([
        this.prisma.rolePermission.deleteMany({ where: { roleId } }),
        this.prisma.rolePermission.createMany({
          data: dto.permissionIds.map((permissionId) => ({
            roleId,
            permissionId,
            grantedBy: grantedById,
          })),
          skipDuplicates: true,
        }),
      ]);
      await this.audit(grantedById, 'PERMISSIONS_SET', 'roles', roleId, {
        count: dto.permissionIds.length,
      });
      return this.getRoleById(roleId);
    }
  
    async assignPermissionsToRole(
      roleId: string,
      dto: AssignPermissionsDto,
      grantedById: string,
    ) {
      await this.prisma.rolePermission.createMany({
        data: dto.permissionIds.map((permissionId) => ({
          roleId,
          permissionId,
          grantedBy: grantedById,
        })),
        skipDuplicates: true,
      });
      await this.audit(grantedById, 'PERMISSIONS_ADDED', 'roles', roleId, {
        permissionIds: dto.permissionIds,
      });
      return this.getRoleById(roleId);
    }
  
    async revokePermissionsFromRole(
      roleId: string,
      dto: AssignPermissionsDto,
      revokedById: string,
    ) {
      await this.prisma.rolePermission.deleteMany({
        where: { roleId, permissionId: { in: dto.permissionIds } },
      });
      await this.audit(revokedById, 'PERMISSIONS_REVOKED', 'roles', roleId, {
        permissionIds: dto.permissionIds,
      });
      return this.getRoleById(roleId);
    }
  
    async getUserRoles(userId: string) {
      return this.prisma.userRole.findMany({
        where: { userId },
        include: {
          role: {
            include: { rolePermissions: { include: { permission: true } } },
          },
        },
      });
    }
  
    async setUserRoles(
      userId: string,
      dto: AssignRolesToUserDto,
      assignedById: string,
    ) {
      const roles = await this.prisma.role.findMany({
        where: { id: { in: dto.roleIds } },
      });
      if (roles.length !== dto.roleIds.length) {
        throw new BadRequestException('One or more role IDs are invalid');
      }
      await this.prisma.$transaction([
        this.prisma.userRole.deleteMany({ where: { userId } }),
        this.prisma.userRole.createMany({
          data: dto.roleIds.map((roleId) => ({
            userId,
            roleId,
            assignedBy: assignedById,
          })),
          skipDuplicates: true,
        }),
      ]);
      await this.audit(assignedById, 'USER_ROLES_SET', 'users', userId, {
        roleIds: dto.roleIds,
      });
      return this.getUserRoles(userId);
    }
  
    async resolveUserPermissions(userId: string): Promise<string[]> {
      const userRoles = await this.prisma.userRole.findMany({
        where: { userId },
        include: {
          role: {
            include: {
              rolePermissions: { include: { permission: true } },
            },
          },
        },
      });
      const perms = new Set<string>();
      for (const ur of userRoles) {
        for (const rp of ur.role.rolePermissions) {
          perms.add(`${rp.permission.resource}:${rp.permission.action}`);
        }
      }
      return Array.from(perms).sort();
    }
  
    async resolveUserRoleNames(userId: string): Promise<string[]> {
      const userRoles = await this.prisma.userRole.findMany({
        where: { userId },
        include: { role: true },
      });
      return userRoles.map((ur) => ur.role.name);
    }
  
    private async audit(
      userId: string,
      action: string,
      resource: string,
      resourceId?: string,
      details?: object,
    ) {
      await this.prisma.auditLog
        .create({ data: { userId, action, resource, resourceId, details } })
        .catch(() => {});
    }
  }