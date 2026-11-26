import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  SetMetadata,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ClientsService } from './clients.service';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';
import {
  SuperadminGuard,
  SUPERADMIN_KEY,
} from '../rbac/guards/superadmin.guard';

@ApiTags('Clients')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard('jwt'), SuperadminGuard)
@Controller('clients')
export class ClientsController {
  constructor(private readonly service: ClientsService) {}

  @Get()
  @ApiOperation({ summary: 'List all clients (referring organizations)' })
  findAll() {
    return this.service.findAll();
  }

  @Get('superadmin-summary')
  // SuperadminGuard is opt-in by metadata: without this mark ANY logged-in
  // user could read the cross-client overview.
  @SetMetadata(SUPERADMIN_KEY, ['superadmin'])
  @ApiOperation({
    summary:
      'Superadmin overview: client count, active clients, platform deployment',
  })
  superadminSummary() {
    return this.service.getSuperadminSummary();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a client by ID' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a client' })
  create(@Body() dto: CreateClientDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a client' })
  update(@Param('id') id: string, @Body() dto: UpdateClientDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a client' })
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
