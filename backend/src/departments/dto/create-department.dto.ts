import {
  IsString,
  IsOptional,
  IsBoolean,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateDepartmentDto {
  @ApiPropertyOptional({
    description: 'Short code for the department',
    maxLength: 20,
    example: 'HEM',
  })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  code?: string;

  @ApiProperty({
    description: 'Department name',
    maxLength: 100,
    example: 'Hematology',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({
    description: 'Brief description',
    maxLength: 500,
    example: 'Study of blood and blood-forming tissues',
  })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({
    description: 'Display order (lower = first)',
    default: 0,
  })
  @IsOptional()
  sortOrder?: number;

  @ApiPropertyOptional({
    description: 'Whether the department is active',
    default: true,
  })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
