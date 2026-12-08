import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Aficionado } from '../aficionados/entities/aficionado.entity';
import { Equipo } from '../equipos/entities/equipo.entity';
import { CreateAficionadoEquipoDto } from './dto/create-aficionado-equipo.dto';
import { AficionadoEquipoResponseDto } from './dto/aficionado-equipo-response.dto';
import { UpdateAficionadoEquipoDto } from './dto/update-aficionado-equipo.dto';
import { AficionadoEquipo } from './entities/aficionado-equipo.entity';
import { AficionadoEquipoMapper } from './mappers/aficionado-equipo.mapper';
import { AficionadosEquiposRepository } from './repositories/aficionados-equipos.repository';

export interface EquipoInteresResponse {
  id: number;
  fechaAsociacion: string;
  equipoId: number;
  equipo: {
    id: number;
    nombre: string;
    siglas: string;
    fechaFundacion: string;
    ciudad: string;
    pais: string;
    escudo: string | null;
    activo: boolean;
  };
}

export interface AficionadoEquipoFollowerResponse {
  id: number;
  nombres: string;
  apellidos: string;
  fechaAsociacion: string;
}

@Injectable()
export class AficionadosEquiposService {
  constructor(
    @InjectRepository(AficionadoEquipo) private readonly repository: Repository<AficionadoEquipo>,
    @InjectRepository(Aficionado) private readonly aficionados: Repository<Aficionado>,
    @InjectRepository(Equipo) private readonly equipos: Repository<Equipo>,
    private readonly custom: AficionadosEquiposRepository,
  ) {}
  async create(dto: CreateAficionadoEquipoDto): Promise<AficionadoEquipoResponseDto> {
    const [aficionado, equipo] = await Promise.all([this.findAficionado(dto.aficionadoId), this.findEquipo(dto.equipoId)]);
    await this.validateDuplicate(dto.aficionadoId, dto.equipoId);
    return AficionadoEquipoMapper.toResponseDto(await this.repository.save(AficionadoEquipoMapper.toEntity(dto, aficionado, equipo)));
  }
  async findAll(): Promise<AficionadoEquipoResponseDto[]> {
    return AficionadoEquipoMapper.toResponseDtoList(await this.repository.find({ relations: { aficionado: true, equipo: true }, order: { id: 'ASC' } }));
  }
  async findOne(id: number): Promise<AficionadoEquipoResponseDto> { return AficionadoEquipoMapper.toResponseDto(await this.findRelation(id)); }
  async update(id: number, dto: UpdateAficionadoEquipoDto): Promise<AficionadoEquipoResponseDto> {
    const relation = await this.findRelation(id);
    const aficionado = dto.aficionadoId !== undefined ? await this.findAficionado(dto.aficionadoId) : undefined;
    const equipo = dto.equipoId !== undefined ? await this.findEquipo(dto.equipoId) : undefined;
    await this.validateDuplicate(aficionado?.id ?? relation.aficionado.id, equipo?.id ?? relation.equipo.id, id);
    return AficionadoEquipoMapper.toResponseDto(await this.repository.save(AficionadoEquipoMapper.mergeEntity(relation, dto, aficionado, equipo)));
  }
  async remove(id: number): Promise<{ message: string }> {
    const relation = await this.findRelation(id);
    await this.repository.remove(relation);
    return { message: `Relacion aficionado-equipo #${id} eliminada correctamente` };
  }
  async findTeamsByAficionado(aficionadoId: number): Promise<EquipoInteresResponse[]> {
    await this.findActiveAficionado(aficionadoId);
    const relations = await this.repository.find({
      where: { aficionado: { id: aficionadoId }, activo: true },
      relations: { equipo: true },
      order: { id: 'ASC' },
    });
    return relations.map((relation) => this.toEquipoInteresResponse(relation));
  }
  async followTeam(aficionadoId: number, equipoId: number): Promise<EquipoInteresResponse> {
    const [aficionado, equipo] = await Promise.all([
      this.findActiveAficionado(aficionadoId),
      this.findEquipo(equipoId),
    ]);
    if (!equipo.activo) {
      throw new ConflictException('No se puede seguir un equipo inactivo');
    }

    const existing = await this.repository.findOne({
      where: { aficionado: { id: aficionadoId }, equipo: { id: equipoId } },
      relations: { equipo: true },
    });
    if (existing?.activo) {
      throw new ConflictException('Ya sigues este equipo');
    }

    const relation = existing ?? this.repository.create();
    relation.aficionado = aficionado;
    relation.equipo = equipo;
    relation.fechaAsociacion = new Date().toISOString().slice(0, 10);
    relation.activo = true;
    return this.toEquipoInteresResponse(await this.repository.save(relation));
  }
  async unfollowTeam(aficionadoId: number, equipoId: number): Promise<{ message: string }> {
    await this.findActiveAficionado(aficionadoId);
    const relation = await this.repository.findOne({
      where: {
        aficionado: { id: aficionadoId },
        equipo: { id: equipoId },
        activo: true,
      },
    });
    if (!relation) {
      throw new NotFoundException('No sigues este equipo');
    }

    await this.repository.remove(relation);
    return { message: `Se retiró la asociación con el equipo #${equipoId}` };
  }
  async findAficionadosByEquipo(equipoId: number): Promise<AficionadoEquipoFollowerResponse[]> {
    await this.findEquipo(equipoId);
    const relations = await this.repository.find({
      where: {
        equipo: { id: equipoId },
        aficionado: { activo: true },
        activo: true,
      },
      relations: { aficionado: true },
      order: { fechaAsociacion: 'ASC' },
    });
    return relations.map(({ aficionado, fechaAsociacion }) => ({
      id: aficionado.id,
      nombres: aficionado.nombres,
      apellidos: aficionado.apellidos,
      fechaAsociacion,
    }));
  }
  private async findRelation(id: number): Promise<AficionadoEquipo> {
    const item = await this.repository.findOne({ where: { id }, relations: { aficionado: true, equipo: true } });
    if (!item) throw new NotFoundException(`No se encontro la relacion aficionado-equipo con id ${id}`);
    return item;
  }
  private async findActiveAficionado(id: number): Promise<Aficionado> {
    const aficionado = await this.findAficionado(id);
    if (!aficionado.activo) {
      throw new NotFoundException(`No se encontro un aficionado activo con id ${id}`);
    }
    return aficionado;
  }
  private async findAficionado(id: number): Promise<Aficionado> { const item = await this.aficionados.findOneBy({ id }); if (!item) throw new NotFoundException(`No se encontro el aficionado con id ${id}`); return item; }
  private async findEquipo(id: number): Promise<Equipo> { const item = await this.equipos.findOneBy({ id }); if (!item) throw new NotFoundException(`No se encontro el equipo con id ${id}`); return item; }
  private async validateDuplicate(aficionadoId: number, equipoId: number, excludeId?: number) {
    if (await this.custom.existsByAssociation(aficionadoId, equipoId, excludeId)) throw new ConflictException('Ya existe una relacion entre ese aficionado y equipo');
  }
  private toEquipoInteresResponse(relation: AficionadoEquipo): EquipoInteresResponse {
    const { equipo } = relation;
    return {
      id: relation.id,
      fechaAsociacion: relation.fechaAsociacion,
      equipoId: equipo.id,
      equipo: {
        id: equipo.id,
        nombre: equipo.nombre,
        siglas: equipo.siglas,
        fechaFundacion: equipo.fechaFundacion,
        ciudad: equipo.ciudad,
        pais: equipo.pais,
        escudo: equipo.escudo,
        activo: equipo.activo,
      },
    };
  }
}
