import { IsString, IsOptional, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateUnitDto {
  @ApiPropertyOptional({
    description: 'Short code',
    maxLength: 20,
    example: 'MGDL',
  })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  code?: string;

  @ApiProperty({ description: 'Unit name', maxLength: 100, example: 'mg/dL' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;
}
