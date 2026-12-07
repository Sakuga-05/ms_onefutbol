import { CreateApuestaDto } from '../dto/create-apuesta.dto';
import { ApuestaResponseDto } from '../dto/apuesta-response.dto';
import { UpdateApuestaDto } from '../dto/update-apuesta.dto';
import { Apuesta } from '../entities/apuesta.entity';
import { calculateBetPayout } from '../apuesta.rules';
import { Aficionado } from '../../aficionados/entities/aficionado.entity';
import { MetodoPagoAficionado } from '../../metodos-pago-aficionados/entities/metodo-pago-aficionado.entity';
import { Partido } from '../../partidos/entities/partido.entity';

export class ApuestaMapper {
  static toEntity(
    dto: CreateApuestaDto,
    aficionado: Aficionado,
    partido: Partido,
    metodoPagoAficionado: MetodoPagoAficionado,
    pronostico: string,
  ): Partial<Apuesta> {
    const gananciaPotencial = calculateBetPayout(dto.monto, dto.cuota);
    return {
      monto: dto.monto,
      cuota: dto.cuota,
      pronostico,
      gananciaPotencial,
      valorLiquidado: null,
      fechaLiquidacion: null,
      estado: 'PENDIENTE',
      fechaHora: new Date(),
      aficionado,
      partido,
      metodoPagoAficionado,
    };
  }

  static mergeEntity(
    entity: Apuesta,
    dto: UpdateApuestaDto,
    pronostico?: string,
  ): Apuesta {
    if (dto.monto !== undefined) entity.monto = dto.monto;
    if (dto.monto !== undefined) {
      entity.gananciaPotencial = calculateBetPayout(
        dto.monto,
        entity.cuota,
      );
    }
    if (dto.pronostico !== undefined) {
      entity.pronostico = pronostico ?? dto.pronostico.trim();
    }
    return entity;
  }

  static toResponseDto(entity: Apuesta): ApuestaResponseDto {
    return {
      id: entity.id,
      monto: Number(entity.monto),
      cuota: Number(entity.cuota),
      pronostico: entity.pronostico,
      gananciaPotencial: Number(entity.gananciaPotencial),
      valorLiquidado:
        entity.valorLiquidado === null ? null : Number(entity.valorLiquidado),
      fechaLiquidacion:
        entity.fechaLiquidacion instanceof Date
          ? entity.fechaLiquidacion.toISOString()
          : entity.fechaLiquidacion === null
            ? null
            : String(entity.fechaLiquidacion),
      estado: entity.estado,
      fechaHora:
        entity.fechaHora instanceof Date
          ? entity.fechaHora.toISOString()
          : String(entity.fechaHora),
      aficionadoId: entity.aficionado?.id,
      partidoId: entity.partido?.id,
      metodoPagoAficionadoId: entity.metodoPagoAficionado?.id ?? null,
    };
  }

  static toResponseDtoList(entities: Apuesta[]): ApuestaResponseDto[] {
    return entities.map((entity) => this.toResponseDto(entity));
  }
}

