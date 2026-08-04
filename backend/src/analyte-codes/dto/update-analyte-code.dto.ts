import { PartialType } from '@nestjs/swagger';
import { CreateAnalyteCodeDto } from './create-analyte-code.dto';

export class UpdateAnalyteCodeDto extends PartialType(CreateAnalyteCodeDto) {}
