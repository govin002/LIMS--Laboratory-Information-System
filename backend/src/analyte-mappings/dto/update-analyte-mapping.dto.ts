import { PartialType } from '@nestjs/swagger';
import { CreateAnalyteMappingDto } from './create-analyte-mapping.dto';

export class UpdateAnalyteMappingDto extends PartialType(
  CreateAnalyteMappingDto,
) {}
