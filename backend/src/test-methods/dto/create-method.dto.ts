import { IsString, IsOptional, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateMethodDto {
  @ApiPropertyOptional({
    description: 'Short code',
    maxLength: 20,
    example: 'HPLC',
  })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  code?: string;

  @ApiProperty({ description: 'Method name', maxLength: 100, example: 'HPLC' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;
}
