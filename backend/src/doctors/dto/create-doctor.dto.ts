import { IsString, IsOptional, IsBoolean, IsNotEmpty, MaxLength, IsEmail } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateDoctorDto {
  @ApiProperty({ description: 'Full name of the doctor', maxLength: 100, example: 'Dr. Rajesh Sharma' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ description: 'Medical specialization', maxLength: 100, example: 'Cardiologist' })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  specialization?: string;

  @ApiPropertyOptional({ description: 'Mobile phone number', maxLength: 20, example: '9876543210' })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  mobile?: string;

  @ApiPropertyOptional({ description: 'Email address', example: 'doctor@hospital.com' })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiPropertyOptional({ description: 'Clinic or office address', maxLength: 500 })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  address?: string;

  @ApiPropertyOptional({ description: 'Whether the doctor is active', default: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ApiPropertyOptional({ description: 'Assigned report template ID for this doctor' })
  @IsString()
  @IsOptional()
  reportTemplateId?: string;
}
