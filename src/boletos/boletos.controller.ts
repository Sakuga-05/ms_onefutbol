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
import { CompraBoletoDto } from './dto/compra-boleto.dto';
import { CreateBoletoDto } from './dto/create-boleto.dto';
import { UpdateBoletoDto } from './dto/update-boleto.dto';
import { BoletosService } from './boletos.service';

@Controller('boletos')
export class BoletosController {
  constructor(private readonly boletosService: BoletosService) {}

  @Get('partidos-disponibles')
  findTicketSaleMatches() {
    return this.boletosService.findTicketSaleMatches();
  }

  @Get('partidos/:partidoId/localidades-disponibles')
  findAvailableLocalities(@Param('partidoId', ParseIntPipe) partidoId: number) {
    return this.boletosService.findAvailableLocalities(partidoId);
  }

  @Get('mis-boletos')
  findMyTickets(@Req() request: AuthenticatedRequest) {
    return this.boletosService.findMyTickets(request.authenticatedEmail);
  }

  @Post('compras')
  purchase(@Req() request: AuthenticatedRequest, @Body() dto: CompraBoletoDto) {
    return this.boletosService.purchase(dto, request.authenticatedEmail);
  }

  @Post('epayco/confirmacion')
  confirmEpaycoPayment(@Body() payload: Record<string, unknown>) {
    return this.boletosService.confirmEpaycoPayment(payload);
  }

  @Post()
  create(@Body() dto: CreateBoletoDto) {
    return this.boletosService.create(dto);
  }

  @Get()
  findAll() {
    return this.boletosService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.boletosService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateBoletoDto) {
    return this.boletosService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.boletosService.remove(id);
  }
}
