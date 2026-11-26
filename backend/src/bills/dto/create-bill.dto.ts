import {
  IsString,
  IsNumber,
  IsOptional,
  IsArray,
  ValidateNested,
  IsNotEmpty,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  ApiProperty,
  ApiPropertyOptional,
  ApiExtraModels,
} from '@nestjs/swagger';

export class BillItemDto {
  @ApiProperty({ description: 'Test ID (UUID)', example: 'uuid-here' })
  @IsString()
  @IsNotEmpty()
  testId: string;

  @ApiProperty({ description: 'Price per test in NPR', example: 350 })
  @IsNumber()
  @IsNotEmpty()
  price: number;

  @ApiPropertyOptional({ description: 'Discount on this item', example: 50 })
  @IsNumber()
  @IsOptional()
  discount?: number;

  @ApiProperty({ description: 'Net amount (price - discount)', example: 300 })
  @IsNumber()
  @IsNotEmpty()
  netAmount: number;
}

export class InitialPaymentDto {
  @ApiProperty({ description: 'Payment amount', example: 1250 })
  @IsNumber()
  @IsNotEmpty()
  amount: number;

  @ApiPropertyOptional({
    description: 'Payment mode',
    example: 'Cash',
    default: 'Cash',
  })
  @IsString()
  @IsOptional()
  paymentMode?: string;

  @ApiPropertyOptional({
    description: 'Transaction ID (for card/QR/online)',
    example: 'TXN12345',
  })
  @IsString()
  @IsOptional()
  transactionId?: string;

  @ApiPropertyOptional({ description: 'Collected by', example: 'Staff Name' })
  @IsString()
  @IsOptional()
  collectedBy?: string;
}

@ApiExtraModels(BillItemDto, InitialPaymentDto)
export class CreateBillDto {
  @ApiProperty({ description: 'Patient UUID', example: 'patient-uuid' })
  @IsString()
  @IsNotEmpty()
  patientId: string;

  @ApiPropertyOptional({
    description: 'Subtotal before discounts',
    example: 1350,
  })
  @IsNumber()
  @IsOptional()
  subTotal?: number;

  @ApiPropertyOptional({ description: 'Total discount applied', example: 100 })
  @IsNumber()
  @IsOptional()
  discount?: number;

  @ApiPropertyOptional({
    description: 'Final total after discount',
    example: 1250,
  })
  @IsNumber()
  @IsOptional()
  totalAmount?: number;

  @ApiPropertyOptional({ description: 'Payment status', example: 'PAID' })
  @IsString()
  @IsOptional()
  status?: string;

  @ApiPropertyOptional({
    description: 'Payment records (replaces legacy paidAmount)',
    type: [InitialPaymentDto],
    example: [
      { amount: 1000, paymentMode: 'Cash' },
      { amount: 500, paymentMode: 'Online' },
    ],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InitialPaymentDto)
  @IsOptional()
  payments?: InitialPaymentDto[];

  @ApiPropertyOptional({
    description: 'Billing date (ISO 8601). Defaults to now if not set.',
    example: '2026-07-26T10:30:00.000Z',
  })
  @IsString()
  @IsOptional()
  billedAt?: string;

  @ApiPropertyOptional({
    description: 'Billing date in BS (Nepali), YYYY-MM-DD format',
    example: '2083-04-11',
  })
  @IsString()
  @IsOptional()
  billedAtBS?: string;

  @ApiProperty({ description: 'Bill line items', type: [BillItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BillItemDto)
  items: BillItemDto[];
}
