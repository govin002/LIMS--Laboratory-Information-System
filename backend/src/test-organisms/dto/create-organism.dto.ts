import { IsString, IsOptional, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateOrganismDto {
  @ApiPropertyOptional({
    description: 'Short code',
    maxLength: 20,
    example: 'ECOLI',
  })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  code?: string;

  @ApiProperty({
    description: 'Organism name',
    maxLength: 100,
    example: 'Escherichia coli',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({
    description: 'Prefix used in result entry',
    maxLength: 20,
    example: 'Isolating',
  })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  prefix?: string;
}
