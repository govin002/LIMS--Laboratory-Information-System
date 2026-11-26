import { IsString, IsOptional, IsDateString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateOutsourceSampleDto {
  @ApiProperty({ description: 'Bill item UUID' })
  @IsString()
  billItemId: string;

  @ApiProperty({ description: 'Outsource lab UUID' })
  @IsString()
  outsourceLabId: string;

  @ApiProperty({ description: 'Name of the test being outsourced' })
  @IsString()
  testName: string;

  @ApiProperty({ description: 'Name of person sending the sample' })
  @IsString()
  sentBy: string;

  @ApiPropertyOptional({ description: 'Date when sample was received by lab' })
  @IsOptional()
  @IsDateString()
  receivedAt?: string;

  @ApiPropertyOptional({ description: 'Date when result was received' })
  @IsOptional()
  @IsDateString()
  resultReceivedAt?: string;

  @ApiPropertyOptional({ description: 'Result value from external lab' })
  @IsOptional()
  @IsString()
  resultValue?: string;

  @ApiPropertyOptional({ description: 'Additional remarks' })
  @IsOptional()
  @IsString()
  remarks?: string;

  @ApiPropertyOptional({
    description: 'Status',
    default: 'SENT',
    enum: ['SENT', 'RECEIVED_IN_LAB', 'COMPLETED'],
  })
  @IsOptional()
  @IsString()
  status?: string;
}
