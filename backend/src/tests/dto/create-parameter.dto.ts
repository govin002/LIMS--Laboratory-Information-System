import {
  IsString,
  IsOptional,
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  MaxLength,
  IsIn,
  ValidateIf,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateParameterDto {
  @ApiProperty({
    description: 'Parameter name',
    maxLength: 200,
    example: 'Hemoglobin',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @ApiPropertyOptional({ description: 'FK to test_units table' })
  @IsString()
  @IsOptional()
  unitId?: string;

  @ApiPropertyOptional({
    description: 'Default value shown in result entry',
    maxLength: 100,
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  defaultValue?: string;

  @ApiProperty({
    description: 'Input type for result entry',
    maxLength: 50,
    example: 'numeric',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  inputType: string;

  @ApiPropertyOptional({
    description: 'Comma-separated options for picklist input',
    maxLength: 1000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(1000)
  options?: string;

  @ApiPropertyOptional({
    description:
      'Demographic applicability: General (default), Male, Female, or Children',
    maxLength: 20,
    example: 'Both',
  })
  @IsIn(['General', 'Male', 'Female', 'Children', 'Both'])
  @IsString()
  @IsOptional()
  @MaxLength(20)
  gender?: string; // 'Both' is accepted as a legacy alias of 'General'

  @ApiPropertyOptional({
    description: 'Inclusive lower age bound in months for this reference range',
    example: 144,
  })
  @IsNumber()
  @IsOptional()
  ageMinMonths?: number;

  @ApiPropertyOptional({
    description:
      'Inclusive upper age bound in months (omit or null = unbounded)',
    example: 600,
  })
  @IsNumber()
  @IsOptional()
  @ValidateIf((o) => o.ageMaxMonths !== null)
  @Min(0)
  ageMaxMonths?: number | null;

  @ApiPropertyOptional({
    description: 'Reference / normal range text',
    maxLength: 200,
    example: '13.0 - 17.0 g/dL',
  })
  @IsString()
  @IsOptional()
  @MaxLength(200)
  referenceRange?: string;

  @ApiPropertyOptional({ description: 'Display order', example: 1 })
  @IsNumber()
  @IsOptional()
  sortOrder?: number;

  @ApiPropertyOptional({
    description: 'Whether this parameter is a section heading',
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  isHeading?: boolean;

  @ApiPropertyOptional({
    description:
      'JSON array of growth options for organism parameters (e.g. ["Scanty","Moderate","Heavy"])',
    maxLength: 2000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  growthOptions?: string;

  @ApiPropertyOptional({
    description: 'JSON array of antibiotic IDs for AST on organism parameters',
    maxLength: 2000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  antibioticIds?: string;

  @ApiPropertyOptional({
    description:
      'Number of decimal places for numeric parameters (e.g. 2 = 0.00)',
    example: 2,
  })
  @IsNumber()
  @IsOptional()
  decimalPlaces?: number;

  @ApiPropertyOptional({
    description:
      'Whether to show growth/colony fields for this organism parameter',
    default: true,
  })
  @IsBoolean()
  @IsOptional()
  trackGrowth?: boolean;

  @ApiPropertyOptional({
    description:
      'Comma-separated list of pre-configured organism IDs for this parameter',
    maxLength: 5000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  organismIds?: string;
}
