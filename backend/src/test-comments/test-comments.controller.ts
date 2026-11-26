import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TestCommentsService } from './test-comments.service';
import { CreateTestCommentDto } from './dto/create-test-comment.dto';
import { UpdateTestCommentDto } from './dto/update-test-comment.dto';

@ApiTags('Test Comments')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard('jwt'))
@Controller('test-comments')
export class TestCommentsController {
  constructor(private readonly service: TestCommentsService) {}

  @Get()
  @ApiOperation({ summary: 'List all test comments' })
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a test comment by ID' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a test comment' })
  create(@Body() dto: CreateTestCommentDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a test comment' })
  update(@Param('id') id: string, @Body() dto: UpdateTestCommentDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a test comment' })
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
