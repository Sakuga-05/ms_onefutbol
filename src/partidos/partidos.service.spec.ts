import { EntityManager, Repository } from 'typeorm';
import { ApuestasService } from '../apuestas/apuestas.service';
import { Equipo } from '../equipos/entities/equipo.entity';
import { Escenario } from '../escenarios/entities/escenario.entity';
import { Partido } from './entities/partido.entity';
import { PartidosService } from './partidos.service';

describe('PartidosService betting controls', () => {
  let service: PartidosService;
  let partido: Partido;
  let savedPartido: Partido;
  let hasSettledBets: jest.Mock;

  beforeEach(() => {
    partido = {
      id: 1,
      fechaHora: new Date('2099-01-01T12:00:00.000Z'),
      estado: 'PROGRAMADO',
      apuestasAbiertas: true,
      descripcion: null,
      escenario: { id: 1 } as Escenario,
      fase: null,
      equipoLocal: { id: 1, activo: true } as Equipo,
      equipoVisitante: { id: 2, activo: true } as Equipo,
      golesLocal: null,
      golesVisitante: null,
      pelota: undefined,
    } as Partido;

    const manager = {
      save: jest.fn(async (_entity: typeof Partido, entity: Partido) => {
        savedPartido = entity;
        return entity;
      }),
    } as unknown as EntityManager;
    const transaction = jest.fn(
      (callback: (entityManager: EntityManager) => Promise<Partido>) =>
        callback(manager),
    );
    const partidosRepository = {
      findOne: jest.fn().mockResolvedValue(partido),
      manager: { transaction },
    } as unknown as Repository<Partido>;
    hasSettledBets = jest.fn().mockResolvedValue(false);
    const apuestasService = {
      hasSettledBets,
      settleForMatch: jest.fn(),
    } as unknown as ApuestasService;

    service = new PartidosService(
      partidosRepository,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      { notifyMatchFinished: jest.fn() } as never,
      apuestasService,
    );
  });

  it('disables betting when a scheduled match changes to another state', async () => {
    const result = await service.update(1, {
      estado: 'EN PROCESO',
      apuestasAbiertas: true,
    });

    expect(result.estado).toBe('EN PROCESO');
    expect(result.apuestasAbiertas).toBe(false);
    expect(savedPartido.apuestasAbiertas).toBe(false);
  });

  it('allows disabling betting while keeping the match scheduled', async () => {
    const result = await service.update(1, { apuestasAbiertas: false });

    expect(result.estado).toBe('PROGRAMADO');
    expect(result.apuestasAbiertas).toBe(false);
    expect(hasSettledBets).not.toHaveBeenCalled();
  });
});
