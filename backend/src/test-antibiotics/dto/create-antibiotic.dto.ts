import { IsString, IsOptional, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateAntibioticDto {
  @ApiPropertyOptional({
    description: 'Short code',
    maxLength: 20,
    example: 'AMC',
  })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  code?: string;

  @ApiProperty({
    description: 'Antibiotic name',
    maxLength: 100,
    example: 'Amoxicillin/Clavulanic acid',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;
}
