import { IsString, IsUUID, IsBoolean, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateAnalyteMappingDto {
  @ApiProperty({ description: 'Analyzer ID' })
  @IsUUID()
  analyzerId!: string;

  @ApiProperty({ description: 'External analyte code, e.g. GLU, HB, WBC' })
  @IsString()
  analyteCode!: string;

  @ApiProperty({
    description: 'Internal analyte code ID (from analyte_codes table)',
  })
  @IsUUID()
  analyteCodeId!: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
