import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Contrato } from '../contratos/entities/contrato.entity';
import { Jugador } from '../jugadores/entities/jugador.entity';
import { NotificationsService } from '../gateways/notifications/notifications.service';
import {
  SocketPositionResult,
  SocketPositionSubmission,
} from '../gateways/notifications/notifications.gateway';
import { Partido } from '../partidos/entities/partido.entity';
import { Pelota } from '../pelotas/entities/pelota.entity';
import { CreatePosicionEspacialDto } from './dto/create-posicion-espacial.dto';
import { PosicionEspacialResponseDto } from './dto/posicion-espacial-response.dto';
import { UpdatePosicionEspacialDto } from './dto/update-posicion-espacial.dto';
import { PosicionEspacial } from './entities/posicion-espacial.entity';
import { PosicionEspacialMapper } from './mappers/posicion-espacial.mapper';

@Injectable()
export class PosicionesEspacialesService {
  constructor(
    @InjectRepository(PosicionEspacial)
    private readonly repository: Repository<PosicionEspacial>,
    @InjectRepository(Jugador)
    private readonly jugadores: Repository<Jugador>,
    @InjectRepository(Pelota)
    private readonly pelotas: Repository<Pelota>,
    @InjectRepository(Partido)
    private readonly partidos: Repository<Partido>,
    @InjectRepository(Contrato)
    private readonly contratos: Repository<Contrato>,
    private readonly notifications: NotificationsService,
  ) {
    this.notifications.registerPositionSubmissionHandler((payload) =>
      this.createFromSocket(payload),
    );
  }

  async createFromSocket(
    submission: SocketPositionSubmission,
  ): Promise<SocketPositionResult> {
    if (
      submission.partidoId === undefined &&
      (submission.jugadorId !== undefined ||
        submission.pelotaId !== undefined)
    ) {
      throw new BadRequestException(
        'partidoId es requerido al indicar un jugador o una pelota',
      );
    }

    const target =
      submission.partidoId === undefined
        ? await this.findRandomEligibleTarget(submission.pelota !== undefined)
        : {
            partidoId: submission.partidoId,
            jugadorId: submission.jugadorId,
          };
    return this.createSocketPositions(submission, target);
  }

  private async findRandomEligibleTarget(
    requireBall: boolean,
  ): Promise<{ partidoId: number; jugadorId: number }> {
    const partidos = await this.partidos.find({
      where: { estado: 'EN PROCESO' },
      relations: {
        equipoLocal: true,
        equipoVisitante: true,
        pelota: true,
      },
    });
    const partidosElegibles = partidos.filter(
      (partido) =>
        partido.equipoLocal &&
        partido.equipoVisitante &&
        (!requireBall || partido.pelota),
    );
    if (partidosElegibles.length === 0) {
      throw new ConflictException(
        requireBall
          ? 'No hay partidos EN PROCESO elegibles con pelota asignada'
          : 'No hay partidos EN PROCESO con ambos equipos asignados',
      );
    }

    const teamIds = [
      ...new Set(
        partidosElegibles.flatMap((partido) => [
          partido.equipoLocal!.id,
          partido.equipoVisitante!.id,
        ]),
      ),
    ];
    const contratos = await this.contratos.find({
      where: { activo: true, equipo: { id: In(teamIds) } },
      relations: { jugador: true, equipo: true },
    });
    const eligibleTargets = partidosElegibles.flatMap((partido) => {
      const matchTeamIds = new Set([
        partido.equipoLocal!.id,
        partido.equipoVisitante!.id,
      ]);
      const playerIds = [
        ...new Set(
          contratos
            .filter((contract) => matchTeamIds.has(contract.equipo.id))
            .map((contract) => contract.jugador.id),
        ),
      ];
      return playerIds.map((jugadorId) => ({
        partidoId: partido.id,
        jugadorId,
      }));
    });
    if (eligibleTargets.length === 0) {
      throw new ConflictException(
        'No hay jugadores con contrato activo en partidos EN PROCESO elegibles',
      );
    }

    return eligibleTargets[Math.floor(Math.random() * eligibleTargets.length)];
  }

  private async createSocketPositions(
    submission: SocketPositionSubmission,
    target: { partidoId: number; jugadorId?: number },
  ): Promise<SocketPositionResult> {
    const partido = await this.findPartido(target.partidoId);
    this.validateMatchInProgress(partido);

    const jugadorId =
      target.jugadorId ??
      (submission.pelotaId === undefined
        ? await this.findRandomPlayerForMatch(partido)
        : undefined);
    const pelotaId = submission.pelotaId ?? partido.pelota?.id;

    if (submission.pelota && pelotaId === undefined) {
      throw new ConflictException(
        `El partido #${partido.id} no tiene una pelota asignada`,
      );
    }

    const posiciones: PosicionEspacialResponseDto[] = [];
    if (jugadorId !== undefined) {
      posiciones.push(
        await this.create({
          x: submission.x,
          y: submission.y,
          partidoId: partido.id,
          jugadorId,
        }),
      );
    }
    if (pelotaId !== undefined) {
      posiciones.push(
        await this.create({
          x: submission.pelota?.x ?? submission.x,
          y: submission.pelota?.y ?? submission.y,
          partidoId: partido.id,
          pelotaId,
        }),
      );
    }
    if (posiciones.length === 0) {
      throw new BadRequestException(
        'La posición debe pertenecer a un jugador o una pelota',
      );
    }

    return { partidoId: partido.id, posiciones };
  }

  private async findRandomPlayerForMatch(partido: Partido): Promise<number> {
    const teamIds = [partido.equipoLocal!.id, partido.equipoVisitante!.id];
    const contratos = await this.contratos.find({
      where: { activo: true, equipo: { id: In(teamIds) } },
      relations: { jugador: true },
    });
    if (contratos.length === 0) {
      throw new ConflictException(
        'No hay jugadores con contrato activo en los equipos del partido',
      );
    }
    return contratos[Math.floor(Math.random() * contratos.length)].jugador.id;
  }

  async create(
    dto: CreatePosicionEspacialDto,
  ): Promise<PosicionEspacialResponseDto> {
    const partido = await this.findPartido(dto.partidoId);
    this.validateMatchInProgress(partido);

    if (dto.jugadorId == null && dto.pelotaId == null) {
      throw new BadRequestException(
        'La posicion debe pertenecer a un jugador, una pelota o ambos',
      );
    }

    const [jugador, pelota] = await Promise.all([
      dto.jugadorId == null ? null : this.findJugador(dto.jugadorId),
      dto.pelotaId == null ? null : this.findPelota(dto.pelotaId),
    ]);
    if (jugador) {
      await this.validatePlayerBelongsToMatch(partido, jugador.id);
    }
    this.validateBallBelongsToMatch(pelota, partido);

    const position = await this.repository.save(
      PosicionEspacialMapper.toEntity(dto, jugador, pelota),
    );
    const response = PosicionEspacialMapper.toResponseDto(position);
    this.notifications.notifyMatchEvent(
      partido.id,
      'posicion_espacial_creada',
      Object.assign({}, response, { partidoId: partido.id }),
    );
    return response;
  }

  async findAll(): Promise<PosicionEspacialResponseDto[]> {
    const positions = await this.repository.find({
      relations: { jugador: true, pelota: true },
      order: { momento: 'DESC', id: 'DESC' },
    });
    return PosicionEspacialMapper.toResponseDtoList(positions);
  }

  async findOne(id: number): Promise<PosicionEspacialResponseDto> {
    return PosicionEspacialMapper.toResponseDto(await this.findPosition(id));
  }

  async update(
    id: number,
    dto: UpdatePosicionEspacialDto,
  ): Promise<PosicionEspacialResponseDto> {
    const position = await this.findPosition(id);
    if (dto.partidoId === undefined) {
      throw new BadRequestException(
        'partidoId es requerido como contexto para validar la actualización',
      );
    }
    const partido = await this.findPartido(dto.partidoId);

    this.validateMatchInProgress(partido);
    const jugador =
      dto.jugadorId === undefined
        ? position.jugador
        : dto.jugadorId === null
          ? null
          : await this.findJugador(dto.jugadorId);
    const pelota =
      dto.pelotaId === undefined
        ? position.pelota
        : dto.pelotaId === null
          ? null
          : await this.findPelota(dto.pelotaId);

    if (!jugador && !pelota) {
      throw new BadRequestException(
        'La posicion debe pertenecer a un jugador, una pelota o ambos',
      );
    }
    if (jugador) {
      await this.validatePlayerBelongsToMatch(partido, jugador.id);
    }
    this.validateBallBelongsToMatch(pelota, partido);

    const updated = await this.repository.save(
      PosicionEspacialMapper.mergeEntity(
        position,
        dto,
        jugador,
        pelota,
      ),
    );
    const response = PosicionEspacialMapper.toResponseDto(updated);
    this.notifications.notifyMatchEvent(
      partido.id,
      'posicion_espacial_actualizada',
      Object.assign({}, response, { partidoId: partido.id }),
    );
    return response;
  }

  async remove(id: number, partidoId?: number): Promise<{ message: string }> {
    const position = await this.findPosition(id);
    if (partidoId !== undefined) {
      await this.findPartido(partidoId);
    }
    await this.repository.remove(position);
    if (partidoId !== undefined) {
      this.notifications.notifyMatchEvent(
        partidoId,
        'posicion_espacial_eliminada',
        { id, partidoId },
      );
    }
    return { message: `Posicion espacial #${id} eliminada correctamente` };
  }

  private async findPosition(id: number): Promise<PosicionEspacial> {
    const item = await this.repository.findOne({
      where: { id },
      relations: { jugador: true, pelota: true },
    });
    if (!item) {
      throw new NotFoundException(
        `No se encontro la posicion espacial con id ${id}`,
      );
    }
    return item;
  }

  private async findPartido(id: number): Promise<Partido> {
    const item = await this.partidos.findOne({
      where: { id },
      relations: { equipoLocal: true, equipoVisitante: true, pelota: true },
    });
    if (!item) {
      throw new NotFoundException(`No se encontro el partido con id ${id}`);
    }
    return item;
  }

  private async findJugador(id: number): Promise<Jugador> {
    const item = await this.jugadores.findOneBy({ id });
    if (!item) {
      throw new NotFoundException(`No se encontro el jugador con id ${id}`);
    }
    return item;
  }

  private async findPelota(id: number): Promise<Pelota> {
    const item = await this.pelotas.findOne({
      where: { id },
      relations: { partido: true },
    });
    if (!item) {
      throw new NotFoundException(`No se encontro la pelota con id ${id}`);
    }
    return item;
  }

  private validateMatchInProgress(partido: Partido): void {
    if (!partido.equipoLocal || !partido.equipoVisitante) {
      throw new BadRequestException(
        'El partido debe tener ambos equipos participantes asignados',
      );
    }
    if (partido.estado.trim().toUpperCase() !== 'EN PROCESO') {
      throw new ConflictException(
        'Solo se pueden registrar posiciones en partidos EN PROCESO',
      );
    }
  }

  private async validatePlayerBelongsToMatch(
    partido: Partido,
    jugadorId: number,
  ): Promise<void> {
    const teamIds = [partido.equipoLocal?.id, partido.equipoVisitante?.id]
      .filter((id): id is number => id !== undefined && id !== null);
    const activeContract = await this.contratos.findOne({
      where: {
        activo: true,
        jugador: { id: jugadorId },
        equipo: { id: In(teamIds) },
      },
    });
    if (!activeContract) {
      throw new BadRequestException(
        'El jugador debe tener un contrato activo con uno de los equipos del partido',
      );
    }
  }

  private validateBallBelongsToMatch(
    pelota: Pelota | null | undefined,
    partido: Partido,
  ): void {
    if (pelota && pelota.partido?.id !== partido.id) {
      throw new BadRequestException(
        'La pelota debe pertenecer al mismo partido que la posicion espacial',
      );
    }
  }
}
