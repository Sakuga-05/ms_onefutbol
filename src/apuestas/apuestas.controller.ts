import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../common/interfaces/authenticated-request.interface';
import { CreateApuestaDto } from './dto/create-apuesta.dto';
import { UpdateApuestaDto } from './dto/update-apuesta.dto';
import { ApuestasService } from './apuestas.service';

@Controller('apuestas')
export class ApuestasController {
  constructor(private readonly apuestasService: ApuestasService) {}

  @Post()
  create(@Req() request: AuthenticatedRequest, @Body() dto: CreateApuestaDto) {
    return this.apuestasService.create(dto, request.authenticatedEmail);
  }

  @Get('disponibles')
  findAvailableMatches() {
    return this.apuestasService.findAvailableMatches();
  }

  @Get('aficionado/:aficionadoId')
  findByAficionado(
    @Req() request: AuthenticatedRequest,
    @Param('aficionadoId', ParseIntPipe) aficionadoId: number,
  ) {
    return this.apuestasService.findByAficionado(
      aficionadoId,
      request.authenticatedEmail,
    );
  }

  @Get()
  findAll() {
    return this.apuestasService.findAll();
  }

  @Get(':id')
  findOne(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.apuestasService.findOne(id, request.authenticatedEmail);
  }

  @Patch(':id')
  update(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateApuestaDto,
  ) {
    return this.apuestasService.update(id, dto, request.authenticatedEmail);
  }

  @Delete(':id')
  cancel(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.apuestasService.cancel(id, request.authenticatedEmail);
  }
}
