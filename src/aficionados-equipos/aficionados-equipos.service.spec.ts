import { ConflictException } from '@nestjs/common';
import { jest } from '@jest/globals';
import type { Repository } from 'typeorm';
import { Aficionado } from '../aficionados/entities/aficionado.entity';
import { Equipo } from '../equipos/entities/equipo.entity';
import { AficionadoEquipo } from './entities/aficionado-equipo.entity';
import { AficionadosEquiposService } from './aficionados-equipos.service';
import { AficionadosEquiposRepository } from './repositories/aficionados-equipos.repository';

describe('AficionadosEquiposService team interest', () => {
  const aficionado = Object.assign(new Aficionado(), {
    id: 7,
    activo: true,
  });
  const equipo = Object.assign(new Equipo(), {
    id: 11,
    nombre: 'Equipo Uno',
    siglas: 'EU',
    fechaFundacion: '2000-01-01',
    ciudad: 'Bogotá',
    pais: 'Colombia',
    escudo: null,
    activo: true,
  });
  const relationRepository = {
    create: jest.fn(() => new AficionadoEquipo()),
    find: jest.fn(async () => [] as AficionadoEquipo[]),
    findOne: jest.fn(async () => null as AficionadoEquipo | null),
    save: jest.fn(async (relation: AficionadoEquipo) => relation),
    remove: jest.fn(async (relation: AficionadoEquipo) => relation),
  };
  const aficionadosRepository = {
    findOneBy: jest.fn(async () => aficionado as Aficionado | null),
  };
  const equiposRepository = {
    findOneBy: jest.fn(async () => equipo as Equipo | null),
  };
  const customRepository = {
    existsByAssociation: jest.fn(async () => false),
  };

  let service: AficionadosEquiposService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AficionadosEquiposService(
      relationRepository as unknown as Repository<AficionadoEquipo>,
      aficionadosRepository as unknown as Repository<Aficionado>,
      equiposRepository as unknown as Repository<Equipo>,
      customRepository as unknown as AficionadosEquiposRepository,
    );
  });

  it('rejects a duplicate follow', async () => {
    relationRepository.findOne.mockResolvedValue(
      Object.assign(new AficionadoEquipo(), {
        id: 4,
        activo: true,
        aficionado,
        equipo,
      }),
    );

    await expect(service.followTeam(aficionado.id, equipo.id)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(relationRepository.save).not.toHaveBeenCalled();
  });

  it('reactivates an existing inactive relation instead of inserting a duplicate', async () => {
    const relation = Object.assign(new AficionadoEquipo(), {
      id: 4,
      activo: false,
      aficionado,
      equipo,
    });
    relationRepository.findOne.mockResolvedValue(relation);

    const result = await service.followTeam(aficionado.id, equipo.id);

    expect(relationRepository.save).toHaveBeenCalledWith(relation);
    expect(relation.activo).toBe(true);
    expect(result.equipoId).toBe(equipo.id);
  });

  it('removes only the relationship scoped to the authenticated fan', async () => {
    const relation = Object.assign(new AficionadoEquipo(), {
      id: 4,
      activo: true,
      aficionado,
      equipo,
    });
    relationRepository.findOne.mockResolvedValue(relation);

    await service.unfollowTeam(aficionado.id, equipo.id);

    expect(relationRepository.findOne).toHaveBeenCalledWith({
      where: {
        aficionado: { id: aficionado.id },
        equipo: { id: equipo.id },
        activo: true,
      },
    });
    expect(relationRepository.remove).toHaveBeenCalledWith(relation);
  });
});
