import { IsString, IsOptional, IsInt, IsBoolean, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateSignatureDto {
  @ApiProperty({ description: 'Department UUID the signature belongs to' })
  @IsString()
  @IsNotEmpty()
  departmentId: string;

  @ApiProperty({ description: 'Role label e.g. Pathologist, Lab Manager', maxLength: 100, example: 'Pathologist' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  label: string;

  @ApiProperty({ description: 'Full name of the signatory', maxLength: 150, example: 'Dr. Ram Thapa' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional({ description: 'Professional designation', maxLength: 100, example: 'MD Pathologist' })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  designation?: string;

  @ApiPropertyOptional({ description: 'NMC registration number', maxLength: 30, example: 'NMC-4521' })
  @IsString()
  @IsOptional()
  @MaxLength(30)
  nmcNo?: string;

  @ApiPropertyOptional({ description: 'Qualification details', maxLength: 200, example: 'MBBS, MD Pathology' })
  @IsString()
  @IsOptional()
  @MaxLength(200)
  qualification?: string;

  @ApiPropertyOptional({ description: 'Base64 encoded signature image data URI' })
  @IsString()
  @IsOptional()
  signatureImage?: string;

  @ApiPropertyOptional({ description: 'Sort order (lower = first)', default: 0 })
  @IsInt()
  @IsOptional()
  sortOrder?: number;

  @ApiPropertyOptional({ description: 'Whether this signature is active', default: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
