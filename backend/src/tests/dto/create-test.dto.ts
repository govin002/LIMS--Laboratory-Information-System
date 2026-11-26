import {
  IsString,
  IsOptional,
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTestDto {
  @ApiProperty({
    description: 'Unique test code',
    maxLength: 20,
    example: 'HEM001',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  code: string;

  @ApiProperty({
    description: 'Full test name',
    maxLength: 200,
    example: 'Complete Blood Count (CBC)',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @ApiPropertyOptional({
    description:
      'Department name (legacy text field — use departmentId instead)',
    maxLength: 100,
    example: 'Hematology',
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  department?: string;

  @ApiPropertyOptional({ description: 'FK to departments table' })
  @IsString()
  @IsOptional()
  departmentId?: string;

  @ApiPropertyOptional({ description: 'FK to test_methods table' })
  @IsString()
  @IsOptional()
  methodId?: string;

  @ApiPropertyOptional({ description: 'FK to test_sources table' })
  @IsString()
  @IsOptional()
  sourceId?: string;

  @ApiPropertyOptional({
    description: 'Prefix used for result entry',
    maxLength: 20,
    example: 'HEM',
  })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  prefix?: string;

  @ApiPropertyOptional({
    description: 'Suffix used for result entry',
    maxLength: 20,
  })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  sufix?: string;

  @ApiPropertyOptional({
    description: 'Test category',
    maxLength: 100,
    example: 'Hematology',
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  category?: string;

  @ApiProperty({ description: 'Test price in NPR', example: 350 })
  @IsNumber()
  @IsNotEmpty()
  price: number;

  @ApiPropertyOptional({
    description: 'Display order (lower = first)',
    default: 0,
  })
  @IsNumber()
  @IsOptional()
  sortOrder?: number;

  @ApiPropertyOptional({
    description: 'Whether the test is active',
    default: true,
  })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
