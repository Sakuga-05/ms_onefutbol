import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CreatePosicionEspacialDto } from './dto/create-posicion-espacial.dto';
import { UpdatePosicionEspacialDto } from './dto/update-posicion-espacial.dto';
import { PosicionesEspacialesService } from './posiciones-espaciales.service';
@Controller('posiciones-espaciales')
export class PosicionesEspacialesController {
  constructor(private readonly service: PosicionesEspacialesService) {}

  @Post() create(@Body() dto: CreatePosicionEspacialDto) { return this.service.create(dto); }

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Patch(':id') update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdatePosicionEspacialDto) { return this.service.update(id, dto); }

  @Delete(':id')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Query('partidoId') partidoId?: string,
  ) {
    const parsedPartidoId =
      partidoId === undefined ? undefined : Number(partidoId);
    if (
      parsedPartidoId !== undefined &&
      (!Number.isSafeInteger(parsedPartidoId) || parsedPartidoId <= 0)
    ) {
      throw new BadRequestException('partidoId debe ser un entero positivo');
    }
    return this.service.remove(id, parsedPartidoId);
  }
}
