import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Aficionado } from './entities/aficionado.entity';
import { AficionadosController } from './aficionados.controller';
import { AficionadosRepository } from './repositories/aficionados.repository';
import { AficionadosService } from './aficionados.service';
import { ACTIVE_AFICIONADO_LOOKUP } from './active-aficionado-lookup.interface';
import { AficionadosEquiposModule } from '../aficionados-equipos/aficionados-equipos.module';

@Module({
  imports: [TypeOrmModule.forFeature([Aficionado]), AficionadosEquiposModule],
  controllers: [AficionadosController],
  providers: [
    AficionadosService,
    AficionadosRepository,
    {
      provide: ACTIVE_AFICIONADO_LOOKUP,
      useExisting: AficionadosRepository,
    },
  ],
  exports: [
    AficionadosService,
    AficionadosRepository,
    ACTIVE_AFICIONADO_LOOKUP,
  ],
})
export class AficionadosModule {}
