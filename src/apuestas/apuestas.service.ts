import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { Aficionado } from '../aficionados/entities/aficionado.entity';
import { AficionadosRepository } from '../aficionados/repositories/aficionados.repository';
import { NotificationsService } from '../gateways/notifications/notifications.service';
import { MetodoPagoAficionado } from '../metodos-pago-aficionados/entities/metodo-pago-aficionado.entity';
import { Partido } from '../partidos/entities/partido.entity';
import {
  isBettingOpen,
  isMatchCancelled,
  isMatchFinished,
} from '../partidos/partido.rules';
import { PartidoMapper } from '../partidos/mappers/partido.mapper';
import { CreateApuestaDto } from './dto/create-apuesta.dto';
import { ApuestaResponseDto } from './dto/apuesta-response.dto';
import { UpdateApuestaDto } from './dto/update-apuesta.dto';
import { Apuesta } from './entities/apuesta.entity';
import { ApuestaMapper } from './mappers/apuesta.mapper';
import { ApuestasRepository } from './repositories/apuestas.repository';
import { normalizeExactScore, resolveBetSettlement } from './apuesta.rules';

@Injectable()
export class ApuestasService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @InjectRepository(Apuesta)
    private readonly apuestasRepository: Repository<Apuesta>,
    @InjectRepository(Aficionado)
    private readonly aficionadosRepository: Repository<Aficionado>,
    @InjectRepository(Partido)
    private readonly partidosRepository: Repository<Partido>,
    private readonly customAficionadosRepository: AficionadosRepository,
    private readonly customApuestasRepository: ApuestasRepository,
    private readonly notifications: NotificationsService,
  ) {}

  async create(
    dto: CreateApuestaDto,
    authenticatedEmail: string,
  ): Promise<ApuestaResponseDto> {
    const pronostico = normalizeExactScore(dto.pronostico);
    if (!pronostico) {
      throw new BadRequestException(
        'El pronóstico debe tener formato de marcador exacto, por ejemplo 2-1',
      );
    }

    const saved = await this.dataSource.transaction(async (manager) => {
      const partido = await manager.findOne(Partido, {
        where: { id: dto.partidoId },
        relations: { equipoLocal: true, equipoVisitante: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!partido) {
        throw new NotFoundException(
          `No se encontró el partido con id ${dto.partidoId}`,
        );
      }
      this.assertBettingOpen(partido);

      const aficionado = await this.findActiveAficionadoByEmail(
        authenticatedEmail,
        manager.getRepository(Aficionado),
      );
      this.assertAficionadoId(aficionado, dto.aficionadoId);
      const metodoPagoAficionado = await manager.findOne(MetodoPagoAficionado, {
        where: { id: dto.metodoPagoAficionadoId },
        relations: { aficionado: true },
      });
      if (!metodoPagoAficionado) {
        throw new NotFoundException(
          `No se encontró el método de pago de aficionado con id ${dto.metodoPagoAficionadoId}`,
        );
      }
      if (
        !metodoPagoAficionado.activo ||
        metodoPagoAficionado.aficionado.id !== aficionado.id
      ) {
        throw new BadRequestException(
          'El método de pago debe estar activo y pertenecer al aficionado',
        );
      }

      const bet = await manager.save(
        Apuesta,
        ApuestaMapper.toEntity(
          dto,
          aficionado,
          partido,
          metodoPagoAficionado,
          pronostico,
        ),
      );
      return ApuestaMapper.toResponseDto(bet);
    });

    this.notifications.notifyBetPlaced(saved);
    return saved;
  }

  async findAvailableMatches() {
    const partidos = await this.partidosRepository.find({
      where: { apuestasAbiertas: true },
      relations: {
        escenario: true,
        fase: true,
        equipoLocal: true,
        equipoVisitante: true,
      },
      order: { fechaHora: 'ASC' },
    });
    return PartidoMapper.toResponseDtoList(
      partidos.filter(
        (partido) =>
          isBettingOpen(partido) &&
          partido.equipoLocal?.activo &&
          partido.equipoVisitante?.activo,
      ),
    );
  }

  async findAll(): Promise<ApuestaResponseDto[]> {
    const apuestas = await this.apuestasRepository.find({
      relations: {
        aficionado: true,
        partido: true,
        metodoPagoAficionado: true,
      },
      order: { id: 'DESC' },
    });
    return ApuestaMapper.toResponseDtoList(apuestas);
  }

  async findByAficionado(
    aficionadoId: number,
    authenticatedEmail: string,
  ): Promise<ApuestaResponseDto[]> {
    const aficionado =
      await this.findActiveAficionadoByEmail(authenticatedEmail);
    this.assertAficionadoId(aficionado, aficionadoId);
    const apuestas =
      await this.customApuestasRepository.findByAficionado(aficionadoId);
    return ApuestaMapper.toResponseDtoList(apuestas);
  }

  async findOne(
    id: number,
    authenticatedEmail: string,
  ): Promise<ApuestaResponseDto> {
    const aficionado =
      await this.findActiveAficionadoByEmail(authenticatedEmail);
    const apuesta = await this.findApuesta(id);
    this.assertApuestaOwner(apuesta, aficionado);
    return ApuestaMapper.toResponseDto(apuesta);
  }

  async update(
    id: number,
    dto: UpdateApuestaDto,
    authenticatedEmail: string,
  ): Promise<ApuestaResponseDto> {
    const existing = await this.findApuesta(id);
    const saved = await this.dataSource.transaction(async (manager) => {
      const partido = await manager.findOne(Partido, {
        where: { id: existing.partido.id },
        relations: { equipoLocal: true, equipoVisitante: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!partido) {
        throw new NotFoundException(
          `No se encontró el partido con id ${existing.partido.id}`,
        );
      }
      this.assertBettingOpen(partido);

      const apuesta = await manager.findOne(Apuesta, {
        where: { id },
        relations: {
          aficionado: true,
          partido: true,
          metodoPagoAficionado: true,
        },
        lock: { mode: 'pessimistic_write' },
      });
      if (!apuesta) {
        throw new NotFoundException(`No se encontró la apuesta con id ${id}`);
      }
      const aficionado = await this.findActiveAficionadoByEmail(
        authenticatedEmail,
        manager.getRepository(Aficionado),
      );
      this.assertApuestaOwner(apuesta, aficionado);
      if (apuesta.estado !== 'PENDIENTE') {
        throw new ConflictException(
          'Solo se pueden modificar apuestas pendientes antes del inicio',
        );
      }
      let updatedPronostico: string | undefined;
      if (dto.pronostico !== undefined) {
        const pronostico = normalizeExactScore(dto.pronostico);
        if (pronostico === null) {
          throw new BadRequestException(
            'El pronóstico debe tener formato de marcador exacto, por ejemplo 2-1',
          );
        }
        updatedPronostico = pronostico;
      }
      const updated = ApuestaMapper.mergeEntity(
        apuesta,
        dto,
        updatedPronostico,
      );
      return ApuestaMapper.toResponseDto(await manager.save(Apuesta, updated));
    });
    return saved;
  }

  async cancel(
    id: number,
    authenticatedEmail: string,
  ): Promise<ApuestaResponseDto> {
    const existing = await this.findApuesta(id);
    return this.dataSource.transaction(async (manager) => {
      const partido = await manager.findOne(Partido, {
        where: { id: existing.partido.id },
        relations: { equipoLocal: true, equipoVisitante: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!partido) {
        throw new NotFoundException(
          `No se encontró el partido con id ${existing.partido.id}`,
        );
      }
      this.assertBettingOpen(partido);

      const apuesta = await manager.findOne(Apuesta, {
        where: { id },
        relations: {
          aficionado: true,
          partido: true,
          metodoPagoAficionado: true,
        },
        lock: { mode: 'pessimistic_write' },
      });
      if (!apuesta) {
        throw new NotFoundException(`No se encontró la apuesta con id ${id}`);
      }
      const aficionado = await this.findActiveAficionadoByEmail(
        authenticatedEmail,
        manager.getRepository(Aficionado),
      );
      this.assertApuestaOwner(apuesta, aficionado);
      if (apuesta.estado !== 'PENDIENTE') {
        throw new ConflictException(
          'Solo se pueden cancelar apuestas pendientes',
        );
      }

      apuesta.estado = 'CANCELADA';
      apuesta.valorLiquidado = Number(apuesta.monto);
      apuesta.fechaLiquidacion = new Date();
      return ApuestaMapper.toResponseDto(await manager.save(Apuesta, apuesta));
    });
  }

  async settleForMatch(partidoId: number): Promise<ApuestaResponseDto[]> {
    const settled = await this.dataSource.transaction(async (manager) => {
      const partido = await manager.findOne(Partido, {
        where: { id: partidoId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!partido) {
        throw new NotFoundException(
          `No se encontró el partido con id ${partidoId}`,
        );
      }

      const anulada = isMatchCancelled(partido.estado);
      const finalizado = isMatchFinished(partido.estado);
      if (!anulada && !finalizado) {
        throw new ConflictException(
          'La apuesta solo puede liquidarse al finalizar o cancelar el partido',
        );
      }
      if (
        finalizado &&
        (partido.golesLocal === null ||
          partido.golesLocal === undefined ||
          partido.golesVisitante === null ||
          partido.golesVisitante === undefined)
      ) {
        throw new ConflictException(
          'El partido debe tener un resultado oficial para liquidar apuestas',
        );
      }

      const apuestas = await manager.find(Apuesta, {
        where: { partido: { id: partidoId } },
        relations: {
          aficionado: true,
          partido: true,
          metodoPagoAficionado: true,
        },
        lock: { mode: 'pessimistic_write' },
      });
      const results: Apuesta[] = [];
      for (const apuesta of apuestas) {
        if (apuesta.estado !== 'PENDIENTE') {
          continue;
        }

        const settlement = resolveBetSettlement(
          apuesta.monto,
          apuesta.cuota,
          apuesta.pronostico,
          finalizado
            ? {
                homeGoals: Number(partido.golesLocal),
                awayGoals: Number(partido.golesVisitante),
              }
            : null,
          anulada,
        );
        apuesta.estado = settlement.estado;
        apuesta.valorLiquidado = settlement.valorLiquidado;
        apuesta.fechaLiquidacion = new Date();
        results.push(await manager.save(Apuesta, apuesta));
      }
      return ApuestaMapper.toResponseDtoList(results);
    });

    for (const apuesta of settled) {
      this.notifications.notifyBetSettled(apuesta);
    }
    return settled;
  }

  async hasSettledBets(partidoId: number): Promise<boolean> {
    return (
      (await this.apuestasRepository.count({
        where: {
          partido: { id: partidoId },
          estado: In(['GANADA', 'PERDIDA', 'ANULADA']),
        },
      })) > 0
    );
  }

  private assertBettingOpen(partido: Partido): void {
    if (
      !isBettingOpen(partido) ||
      !partido.equipoLocal?.activo ||
      !partido.equipoVisitante?.activo
    ) {
      throw new ConflictException(
        'El partido no está habilitado para recibir apuestas o le faltan equipos activos',
      );
    }
  }

  private async findApuesta(id: number): Promise<Apuesta> {
    const apuesta = await this.apuestasRepository.findOne({
      where: { id },
      relations: {
        aficionado: true,
        partido: true,
        metodoPagoAficionado: true,
      },
    });
    if (!apuesta) {
      throw new NotFoundException(`No se encontró la apuesta con id ${id}`);
    }
    return apuesta;
  }

  private async findActiveAficionadoByEmail(
    authenticatedEmail: string,
    repository: Repository<Aficionado> = this.aficionadosRepository,
  ): Promise<Aficionado> {
    const aficionado = await this.customAficionadosRepository.findActiveByEmail(
      authenticatedEmail,
      repository,
    );
    if (!aficionado) {
      throw new ForbiddenException(
        'La cuenta autenticada no tiene un perfil de aficionado activo asociado',
      );
    }
    return aficionado;
  }

  private assertAficionadoId(
    authenticatedAficionado: Aficionado,
    requestedAficionadoId: number,
  ): void {
    if (authenticatedAficionado.id !== requestedAficionadoId) {
      throw new ForbiddenException(
        'Solo puede operar sobre el perfil de aficionado asociado a su correo',
      );
    }
  }

  private assertApuestaOwner(
    apuesta: Apuesta,
    authenticatedAficionado: Aficionado,
  ): void {
    this.assertAficionadoId(authenticatedAficionado, apuesta.aficionado.id);
  }
}
