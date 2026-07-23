import {
    IsArray,
    IsOptional,
    IsString,
    IsUUID,
    MaxLength,
    MinLength,
  } from 'class-validator';
  import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
  
  export class CreateRoleDto {
    @ApiProperty({ description: 'Role name', example: 'Lab Technician', maxLength: 50 })
    @IsString()
    @MinLength(2)
    @MaxLength(50)
    name: string;
  
    @ApiPropertyOptional({ description: 'Role description', maxLength: 200 })
    @IsOptional()
    @IsString()
    @MaxLength(200)
    description?: string;
  
    @ApiPropertyOptional({ description: 'Array of permission UUIDs to assign', example: [] })
    @IsOptional()
    @IsArray()
    @IsUUID('4', { each: true })
    permissionIds?: string[];
  }
  
  export class UpdateRoleDto {
    @ApiPropertyOptional({ description: 'Updated role name', example: 'Senior Lab Technician', maxLength: 50 })
    @IsOptional()
    @IsString()
    @MinLength(2)
    @MaxLength(50)
    name?: string;
  
    @ApiPropertyOptional({ description: 'Updated description', maxLength: 200 })
    @IsOptional()
    @IsString()
    @MaxLength(200)
    description?: string;
  }
  
  export class AssignPermissionsDto {
    @ApiProperty({ description: 'Array of permission UUIDs to assign', example: ['uuid-1', 'uuid-2'] })
    @IsArray()
    @IsUUID('4', { each: true })
    permissionIds: string[];
  }
  
  export class AssignRolesToUserDto {
    @ApiProperty({ description: 'Array of role UUIDs to assign to the user', example: ['uuid-1'] })
    @IsArray()
    @IsUUID('4', { each: true })
    roleIds: string[];
  }