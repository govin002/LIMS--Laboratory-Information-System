import { PartialType } from '@nestjs/swagger';
import { CreateOrganismDto } from './create-organism.dto';

export class UpdateOrganismDto extends PartialType(CreateOrganismDto) {}
