import { IsString, IsOptional, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateSourceDto {
  @ApiPropertyOptional({
    description: 'Short code',
    maxLength: 20,
    example: 'IHOUSE',
  })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  code?: string;

  @ApiProperty({
    description: 'Source name',
    maxLength: 100,
    example: 'In-house',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;
}
