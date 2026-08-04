import { IsString, IsOptional, IsBoolean, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateAnalyteCodeDto {
  @ApiProperty({ description: 'Unique analyte code, e.g. GLU, HB, WBC' })
  @IsString()
  code!: string;

  @ApiProperty({ description: 'Display name, e.g. Glucose, Hemoglobin' })
  @IsString()
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Unit name, e.g. mg/dL, g/dL' })
  @IsOptional()
  @IsString()
  unitName?: string;

  @ApiPropertyOptional({ description: 'Reference range, e.g. 70-110 mg/dL' })
  @IsOptional()
  @IsString()
  referenceRange?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
