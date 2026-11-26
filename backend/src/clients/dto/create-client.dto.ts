import { IsString, IsOptional, IsNumber, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateClientDto {
  @ApiProperty({ description: 'Unique client code' })
  @IsString()
  code: string;

  @ApiProperty({ description: 'Client/organization name' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ description: 'Contact person name' })
  @IsOptional()
  @IsString()
  contactPerson?: string;

  @ApiPropertyOptional({ description: 'Mobile number' })
  @IsOptional()
  @IsString()
  mobile?: string;

  @ApiPropertyOptional({ description: 'Email address' })
  @IsOptional()
  @IsString()
  email?: string;

  @ApiPropertyOptional({ description: 'Physical address' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ description: 'Commission/discount rate percentage' })
  @IsOptional()
  @IsNumber()
  commissionRate?: number;

  @ApiPropertyOptional({
    description: 'Whether the client is active',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  /** Platform deployment mode for the client */
  @ApiPropertyOptional({ description: 'Platform deployment mode (cloud / self_hosted)', enum: ['cloud', 'self_hosted'], default: 'self_hosted' })
  @IsOptional()
  @IsString()
  platform?: string;

  /** 1 = hosted on our cloud (SaaS), 0 = self-hosted on client's own server */
  @ApiPropertyOptional({ description: '1 = cloud (SaaS) deployment, 0 = self-hosted', default: false })
  @IsOptional()
  @IsBoolean()
  isCloud?: boolean;

  /** Active client count (open bills / active patients) */
  @ApiPropertyOptional({ description: 'Number of active clients / open bills for this client', default: 0 })
  @IsOptional()
  @IsNumber()
  activeClients?: number;

  /** Number of currently open active bills */
  @ApiPropertyOptional({ description: 'Number of open active bills', default: 0 })
  @IsOptional()
  @IsNumber()
  activeBills?: number;
}
