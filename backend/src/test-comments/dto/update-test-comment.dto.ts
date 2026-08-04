import { PartialType } from '@nestjs/swagger';
import { CreateTestCommentDto } from './create-test-comment.dto';

export class UpdateTestCommentDto extends PartialType(CreateTestCommentDto) {}
