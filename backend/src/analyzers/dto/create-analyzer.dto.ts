import { IsString, IsOptional, IsBoolean, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateAnalyzerDto {
  @ApiProperty({ description: 'Unique analyzer code, e.g. HEMA-01' })
  @IsString()
  code!: string;

  @ApiProperty({ description: 'Analyzer name, e.g. Sysmex XN-1000' })
  @IsString()
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  model?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  manufacturer?: string;

  @ApiPropertyOptional({ default: 'LIS' })
  @IsOptional()
  @IsString()
  interfaceType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
