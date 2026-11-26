import {
  IsString,
  IsInt,
  IsOptional,
  IsEmail,
  IsNotEmpty,
  ValidateIf,
  Matches,
  Min,
  Max,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePatientDto {
  @ApiPropertyOptional({
    description: 'Auto-generated patient ID (YY100001 format)',
    example: '26100001',
  })
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') {
      return String(value);
    }
    return undefined;
  })
  @IsString()
  @IsOptional()
  patientId?: string;

  @ApiPropertyOptional({ description: 'Title / honorific', example: 'MR.' })
  @IsString()
  @IsOptional()
  title?: string;

  @ApiProperty({ description: 'First name', example: 'John' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-zA-Z\s]*$/, {
    message: 'First name must containing only alphabets',
  })
  firstName!: string;

  @ApiPropertyOptional({ description: 'Middle name' })
  @IsString()
  @IsOptional()
  middleName?: string;

  @ApiProperty({ description: 'Last name / surname', example: 'Doe' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-zA-Z\s]*$/, {
    message: 'Last name must containing only alphabets',
  })
  lastName!: string;

  @ApiProperty({ description: 'Age in years/months/days', example: 30 })
  @IsInt()
  @IsNotEmpty()
  age!: number;

  @ApiPropertyOptional({ description: 'Age unit', example: 'YRS' })
  @IsString()
  @IsOptional()
  ageUnit?: string;

  @ApiProperty({ description: 'Sex / gender', example: 'Male' })
  @IsString()
  @IsNotEmpty()
  sex!: string;

  @Transform(({ value }: { value: unknown }) => {
    if (!value || value === '') return undefined;
    if (value instanceof Date)
      return isNaN(value.getTime()) ? undefined : value;
    if (typeof value === 'string' || typeof value === 'number') {
      const date = new Date(value);
      return isNaN(date.getTime()) ? undefined : date;
    }
    return undefined;
  })
  @ApiPropertyOptional({
    description: 'Date of birth (ISO 8601)',
    example: '1996-01-15',
  })
  @IsOptional()
  dob?: Date;

  @ApiPropertyOptional({
    description: 'Date of birth in BS (Nepali), YYYY-MM-DD format',
    example: '2052-10-01',
  })
  @IsString()
  @IsOptional()
  dobBS?: string;

  @ApiPropertyOptional({ description: 'Blood group', example: 'O+' })
  @IsString()
  @IsOptional()
  bloodGroup?: string;

  @ApiProperty({ description: '10-digit mobile number', example: '9876543210' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{10}$/, { message: 'Mobile must be exactly 10 digits' })
  mobile!: string;

  @ValidateIf((o: CreatePatientDto) => o.email !== '')
  @ApiPropertyOptional({
    description: 'Email address',
    example: 'john@example.com',
  })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiPropertyOptional({ description: 'Residential address' })
  @IsString()
  @IsOptional()
  address?: string;

  @ApiPropertyOptional({ description: 'Registration agent', default: 'SELF' })
  @IsString()
  @IsOptional()
  agent?: string;

  @ApiPropertyOptional({ description: 'Patient source', default: 'In-house' })
  @IsString()
  @IsOptional()
  source?: string;

  @ApiPropertyOptional({
    description: 'Referring doctor name (for lookup)',
    example: 'Dr. Rajesh Sharma',
  })
  @IsString()
  @IsOptional()
  refDoctor?: string;

  @ApiPropertyOptional({
    description: 'Referring client / organization ID',
    example: 'client-uuid',
  })
  @IsString()
  @IsOptional()
  clientId?: string;

  @ApiPropertyOptional({ description: 'Base64 encoded patient photo' })
  @IsString()
  @IsOptional()
  photo?: string;
}
