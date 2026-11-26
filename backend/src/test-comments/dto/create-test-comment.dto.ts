import { IsString, IsOptional, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTestCommentDto {
  @ApiProperty({ description: 'Comment text' })
  @IsString()
  name: string;

  @ApiPropertyOptional({
    description: 'Category grouping (e.g. hematology, biochemistry)',
  })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({
    description: 'Whether the comment is active',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
