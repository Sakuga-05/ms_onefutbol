import { jest } from '@jest/globals';
import type { DataSource, EntityManager } from 'typeorm';
import { RegistroPerfilDto, TipoPerfil } from './dto/registro-perfil.dto';
import { RegistroPerfilesService } from './registro-perfiles.service';

describe('RegistroPerfilesService', () => {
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
