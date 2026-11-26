import { PartialType } from '@nestjs/swagger';
import { CreateOutsourceSampleDto } from './create-outsource-sample.dto';

export class UpdateOutsourceSampleDto extends PartialType(
  CreateOutsourceSampleDto,
) {}
