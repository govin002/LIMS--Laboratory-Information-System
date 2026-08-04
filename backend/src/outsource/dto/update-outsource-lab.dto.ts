import { PartialType } from '@nestjs/swagger';
import { CreateOutsourceLabDto } from './create-outsource-lab.dto';

export class UpdateOutsourceLabDto extends PartialType(CreateOutsourceLabDto) {}
