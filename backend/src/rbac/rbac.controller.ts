import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    ParseUUIDPipe,
    Post,
    Put,
    UseGuards,
  } from '@nestjs/common';
  import { RbacService } from './rbac.service';
  import {
    AssignPermissionsDto,
    AssignRolesToUserDto,
    CreateRoleDto,
    UpdateRoleDto,
  } from './dto';
  import { JwtAuthGuard } from './guards/jwt-auth.guard';
  import { PermissionsGuard } from './guards/permissions.guard';
  import { RequirePermissions, CurrentUser } from './decorators';
  import type { AuthenticatedUser } from './decorators';
  import { ApiTags, ApiOperation, ApiParam, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
  
  @ApiTags('RBAC')
  @ApiBearerAuth('JWT-auth')
  @Controller('rbac')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  export class RbacController {
    constructor(private readonly rbacService: RbacService) {}
  
    @Get('permissions')
    @RequirePermissions('roles:read')
    @ApiOperation({
      summary: 'Get all permissions',
      description: 'Returns all available system permissions.',
    })
    getAllPermissions() {
      return this.rbacService.getAllPermissions();
    }
  
    @Get('roles')
    @RequirePermissions('roles:read')
    @ApiOperation({
      summary: 'Get all roles',
      description: 'Returns all roles with their associated permissions.',
    })
    getAllRoles() {
      return this.rbacService.getAllRoles();
    }
  
    @Get('roles/:id')
    @RequirePermissions('roles:read')
    @ApiOperation({
      summary: 'Get role by ID',
      description: 'Returns a single role with its assigned permissions.',
    })
    @ApiParam({ name: 'id', description: 'Role UUID' })
    getRole(@Param('id', ParseUUIDPipe) id: string) {
      return this.rbacService.getRoleById(id);
    }
  
    @Post('roles')
    @RequirePermissions('roles:create')
    @ApiOperation({
      summary: 'Create a role',
      description: 'Creates a new role with optional permission assignments.',
    })
    @ApiBody({ type: CreateRoleDto })
    createRole(
      @Body() dto: CreateRoleDto,
      @CurrentUser() user: AuthenticatedUser,
    ) {
      return this.rbacService.createRole(dto, user.id);
    }
  
    @Put('roles/:id')
    @RequirePermissions('roles:update')
    @ApiOperation({
      summary: 'Update a role',
      description: 'Updates role name and/or description.',
    })
    @ApiParam({ name: 'id', description: 'Role UUID' })
    @ApiBody({ type: UpdateRoleDto })
    updateRole(
      @Param('id', ParseUUIDPipe) id: string,
      @Body() dto: UpdateRoleDto,
      @CurrentUser() user: AuthenticatedUser,
    ) {
      return this.rbacService.updateRole(id, dto, user.id);
    }
  
    @Delete('roles/:id')
    @RequirePermissions('roles:delete')
    @ApiOperation({
      summary: 'Delete a role',
      description: 'Deletes a role. Fails if users are assigned to it.',
    })
    @ApiParam({ name: 'id', description: 'Role UUID' })
    deleteRole(
      @Param('id', ParseUUIDPipe) id: string,
      @CurrentUser() user: AuthenticatedUser,
    ) {
      return this.rbacService.deleteRole(id, user.id);
    }
  
    @Put('roles/:id/permissions')
    @RequirePermissions('roles:assign_permissions')
    @ApiOperation({
      summary: 'Set role permissions (replace)',
      description: 'Replaces all permissions on a role with the specified set.',
    })
    @ApiParam({ name: 'id', description: 'Role UUID' })
    @ApiBody({ type: AssignPermissionsDto })
    setRolePermissions(
      @Param('id', ParseUUIDPipe) id: string,
      @Body() dto: AssignPermissionsDto,
      @CurrentUser() user: AuthenticatedUser,
    ) {
      return this.rbacService.setRolePermissions(id, dto, user.id);
    }
  
    @Post('roles/:id/permissions')
    @RequirePermissions('roles:assign_permissions')
    @ApiOperation({
      summary: 'Add permissions to a role',
      description: 'Appends additional permissions to an existing role.',
    })
    @ApiParam({ name: 'id', description: 'Role UUID' })
    @ApiBody({ type: AssignPermissionsDto })
    addPermissionsToRole(
      @Param('id', ParseUUIDPipe) id: string,
      @Body() dto: AssignPermissionsDto,
      @CurrentUser() user: AuthenticatedUser,
    ) {
      return this.rbacService.assignPermissionsToRole(id, dto, user.id);
    }
  
    @Delete('roles/:id/permissions')
    @RequirePermissions('roles:assign_permissions')
    @ApiOperation({
      summary: 'Revoke permissions from a role',
      description: 'Removes specific permissions from a role.',
    })
    @ApiParam({ name: 'id', description: 'Role UUID' })
    @ApiBody({ type: AssignPermissionsDto })
    revokePermissionsFromRole(
      @Param('id', ParseUUIDPipe) id: string,
      @Body() dto: AssignPermissionsDto,
      @CurrentUser() user: AuthenticatedUser,
    ) {
      return this.rbacService.revokePermissionsFromRole(id, dto, user.id);
    }
  
    @Get('users/:userId/roles')
    @RequirePermissions('users:read')
    @ApiOperation({
      summary: 'Get user roles',
      description: 'Returns all roles assigned to a user.',
    })
    @ApiParam({ name: 'userId', description: 'User UUID' })
    getUserRoles(@Param('userId', ParseUUIDPipe) userId: string) {
      return this.rbacService.getUserRoles(userId);
    }
  
    @Put('users/:userId/roles')
    @RequirePermissions('users:assign_roles')
    @ApiOperation({
      summary: 'Set user roles',
      description: 'Assigns roles to a user (replaces existing assignments).',
    })
    @ApiParam({ name: 'userId', description: 'User UUID' })
    @ApiBody({ type: AssignRolesToUserDto })
    setUserRoles(
      @Param('userId', ParseUUIDPipe) userId: string,
      @Body() dto: AssignRolesToUserDto,
      @CurrentUser() user: AuthenticatedUser,
    ) {
      return this.rbacService.setUserRoles(userId, dto, user.id);
    }
  }