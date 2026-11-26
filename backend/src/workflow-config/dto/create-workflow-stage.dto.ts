import { IsString, IsBoolean, IsOptional, IsInt } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateWorkflowStageDto {
  @ApiProperty({
    description: 'Workflow stage',
    enum: ['entry', 'verification', 'authorization', 'dispatch'],
  })
  @IsString()
  stage: string;

  @ApiProperty({ description: 'Role UUID' })
  @IsString()
  roleId: string;

  @ApiPropertyOptional({
    description: 'Whether this stage is required',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;

  @ApiPropertyOptional({ description: 'Sort order', default: 0 })
  @IsOptional()
  @IsInt()
  sortOrder?: number;
}
