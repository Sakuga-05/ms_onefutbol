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
import { EquipoInteresDto } from '../aficionados-equipos/dto/equipo-interes.dto';
import { AficionadosEquiposService } from '../aficionados-equipos/aficionados-equipos.service';
import { CreateAficionadoDto } from './dto/create-aficionado.dto';
import { UpdateAficionadoDto } from './dto/update-aficionado.dto';
import { AficionadosService } from './aficionados.service';

@Controller('aficionados')
export class AficionadosController {
  constructor(
    private readonly aficionadosService: AficionadosService,
    private readonly aficionadosEquiposService: AficionadosEquiposService,
  ) {}

  @Post()
  create(@Body() dto: CreateAficionadoDto) {
    return this.aficionadosService.create(dto);
  }

  @Get()
  findAll() {
    return this.aficionadosService.findAll();
  }

  @Get('me')
  findMe(@Req() request: AuthenticatedRequest) {
    return this.aficionadosService.findMe(request.authenticatedEmail);
  }

  @Get('me/equipos')
  async findMyTeams(@Req() request: AuthenticatedRequest) {
    const aficionado = await this.aficionadosService.findMe(
      request.authenticatedEmail,
    );
    return this.aficionadosEquiposService.findTeamsByAficionado(aficionado.id);
  }

  @Post('me/equipos')
  async followTeam(
    @Req() request: AuthenticatedRequest,
    @Body() dto: EquipoInteresDto,
  ) {
    const aficionado = await this.aficionadosService.findMe(
      request.authenticatedEmail,
    );
    return this.aficionadosEquiposService.followTeam(
      aficionado.id,
      dto.equipoId,
    );
  }

  @Delete('me/equipos/:equipoId')
  async unfollowTeam(
    @Req() request: AuthenticatedRequest,
    @Param('equipoId', ParseIntPipe) equipoId: number,
  ) {
    const aficionado = await this.aficionadosService.findMe(
      request.authenticatedEmail,
    );
    return this.aficionadosEquiposService.unfollowTeam(
      aficionado.id,
      equipoId,
    );
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.aficionadosService.findOne(id);
  }

  @Get(':id/boletos')
  findBoletos(@Param('id', ParseIntPipe) id: number) {
    return this.aficionadosService.findBoletos(id);
  }

  @Get(':id/metodos-pago')
  findMetodosPago(@Param('id', ParseIntPipe) id: number) {
    return this.aficionadosService.findMetodosPago(id);
  }

  @Get(':id/apuestas')
  findApuestas(@Param('id', ParseIntPipe) id: number) {
    return this.aficionadosService.findApuestas(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAficionadoDto,
  ) {
    return this.aficionadosService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.aficionadosService.remove(id);
  }
}
