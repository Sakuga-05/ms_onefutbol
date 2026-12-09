import { jest } from '@jest/globals';
import type { DataSource, EntityManager } from 'typeorm';
import { Aficionado } from '../aficionados/entities/aficionado.entity';
import { Jugador } from '../jugadores/entities/jugador.entity';
import { RegistroPerfilDto, TipoPerfil } from './dto/registro-perfil.dto';
import { RegistroPerfilesService } from './registro-perfiles.service';

describe('RegistroPerfilesService', () => {
  it('reports whether the authenticated account already has either sports profile', async () => {
    const makeRepository = (profile: { id: number } | null) => {
      const queryBuilder = {
        select: () => queryBuilder,
        where: () => queryBuilder,
        getOne: async () => profile,
      };
      return { createQueryBuilder: () => queryBuilder };
    };
    const dataSource = {
      getRepository: (entity: typeof Aficionado | typeof Jugador) =>
        entity === Aficionado
          ? makeRepository({ id: 8 })
          : makeRepository(null),
    } as unknown as DataSource;
    const service = new RegistroPerfilesService(dataSource);

    await expect(service.getStatus('Fan@Example.com')).resolves.toEqual({
      hasAficionado: true,
      hasJugador: false,
      hasProfile: true,
    });
  });

  it('links an existing player by identification to the authenticated email', async () => {
    const existingPlayer = {
      id: 21,
      nombres: 'Dairo',
      apellidos: 'Moreno',
      identificacion: '12345',
      correoElectronico: null,
      activo: true,
    };
    const repository = {
      createQueryBuilder: () => ({
        where: () => ({ getOne: async () => null }),
      }),
      findOneBy: async (_criteria: { identificacion: string }) =>
        existingPlayer,
      save: jest.fn(async (jugador: typeof existingPlayer) => jugador),
    };
    const manager = {
      getRepository: () => repository,
    };
    const dataSource = {
      transaction: async <T>(
        callback: (manager: EntityManager) => Promise<T>,
      ): Promise<T> => callback(manager as unknown as EntityManager),
    } as unknown as DataSource;
    const service = new RegistroPerfilesService(dataSource);
    const dto: RegistroPerfilDto = {
      tipoPerfil: TipoPerfil.JUGADOR,
      nombres: 'Dairo',
      apellidos: 'Moreno',
      identificacion: '12345',
    };

    const result = await service.register(dto, 'Dairo@Example.com');

    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({ correoElectronico: 'dairo@example.com' }),
    );
    expect(result).toEqual({
      tipoPerfil: TipoPerfil.JUGADOR,
      aficionadoId: null,
      jugadorId: 21,
      jugadorExistenteVinculado: true,
    });
  });
});
