import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { Aficionado } from '../aficionados/entities/aficionado.entity';
import { Jugador } from '../jugadores/entities/jugador.entity';
import { RegistroPerfilDto, TipoPerfil } from './dto/registro-perfil.dto';

export interface RegistroPerfilResponse {
  tipoPerfil: TipoPerfil;
  aficionadoId: number | null;
  jugadorId: number | null;
  jugadorExistenteVinculado: boolean;
}

export interface RegistroPerfilStatus {
  hasAficionado: boolean;
  hasJugador: boolean;
  hasProfile: boolean;
}

@Injectable()
export class RegistroPerfilesService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async getStatus(authenticatedEmail: string): Promise<RegistroPerfilStatus> {
    const email = authenticatedEmail.trim().toLowerCase();
    const [aficionado, jugador] = await Promise.all([
      this.dataSource
        .getRepository(Aficionado)
        .createQueryBuilder('aficionado')
        .select('aficionado.id')
        .where('LOWER(TRIM(aficionado.correoElectronico)) = :email', { email })
        .getOne(),
      this.dataSource
        .getRepository(Jugador)
        .createQueryBuilder('jugador')
        .select('jugador.id')
        .where('LOWER(TRIM(jugador.correoElectronico)) = :email', { email })
        .getOne(),
    ]);
    const hasAficionado = Boolean(aficionado);
    const hasJugador = Boolean(jugador);

    return {
      hasAficionado,
      hasJugador,
      hasProfile: hasAficionado || hasJugador,
    };
  }

  async register(
    dto: RegistroPerfilDto,
    authenticatedEmail: string,
  ): Promise<RegistroPerfilResponse> {
    const email = authenticatedEmail.trim().toLowerCase();
    const nombres = dto.nombres.trim();
    const apellidos = dto.apellidos.trim();
    const identificacion = dto.identificacion.trim();
    if (!email || !nombres || !apellidos || !identificacion) {
      throw new BadRequestException('Completa los datos de identificación requeridos');
    }
    if (email.length > 150) {
      throw new BadRequestException('El correo supera la longitud permitida');
    }

    return this.dataSource.transaction(async (manager) => {
      let aficionado: Aficionado | null = null;
      let jugador: Jugador | null = null;
      let jugadorExistenteVinculado = false;

      if (dto.tipoPerfil !== TipoPerfil.JUGADOR) {
        aficionado = await this.registerAficionado(
          manager,
          dto,
          email,
          nombres,
          apellidos,
          identificacion,
        );
      }

      if (dto.tipoPerfil !== TipoPerfil.AFICIONADO) {
        const result = await this.registerJugador(
          manager,
          dto,
          email,
          nombres,
          apellidos,
          identificacion,
        );
        jugador = result.jugador;
        jugadorExistenteVinculado = result.vinculado;
      }

      return {
        tipoPerfil: dto.tipoPerfil,
        aficionadoId: aficionado?.id ?? null,
        jugadorId: jugador?.id ?? null,
        jugadorExistenteVinculado,
      };
    });
  }

  private async registerAficionado(
    manager: EntityManager,
    dto: RegistroPerfilDto,
    email: string,
    nombres: string,
    apellidos: string,
    identificacion: string,
  ): Promise<Aficionado> {
    const repository = manager.getRepository(Aficionado);
    const existingByEmail = await repository
      .createQueryBuilder('aficionado')
      .where('LOWER(TRIM(aficionado.correoElectronico)) = :email', { email })
      .getOne();

    if (existingByEmail) {
      this.assertMatchingIdentity(existingByEmail, nombres, apellidos);
      if (existingByEmail.numeroDocumento !== identificacion) {
        throw new ConflictException(
          'El correo ya está asociado a un perfil de aficionado con otra identificación',
        );
      }
      if (!existingByEmail.activo) {
        throw new ConflictException(
          'El perfil de aficionado asociado a este correo está inactivo',
        );
      }
      return existingByEmail;
    }

    const existingByDocument = await repository.findOneBy({
      numeroDocumento: identificacion,
    });
    if (existingByDocument) {
      throw new ConflictException(
        'La identificación ya está asociada a otro perfil de aficionado',
      );
    }

    const tipoDocumento = dto.tipoDocumento?.trim();
    const telefono = dto.telefono?.trim();
    if (!tipoDocumento || !telefono) {
      throw new BadRequestException(
        'El tipo de documento y el teléfono son obligatorios para el perfil de aficionado',
      );
    }

    return repository.save(
      repository.create({
        nombres,
        apellidos,
        tipoDocumento,
        numeroDocumento: identificacion,
        correoElectronico: email,
        telefono,
        activo: true,
      }),
    );
  }

  private async registerJugador(
    manager: EntityManager,
    dto: RegistroPerfilDto,
    email: string,
    nombres: string,
    apellidos: string,
    identificacion: string,
  ): Promise<{ jugador: Jugador; vinculado: boolean }> {
    const repository = manager.getRepository(Jugador);
    const existingByEmail = await repository
      .createQueryBuilder('jugador')
      .where('LOWER(TRIM(jugador.correoElectronico)) = :email', { email })
      .getOne();

    if (existingByEmail) {
      this.assertMatchingIdentity(existingByEmail, nombres, apellidos);
      if (existingByEmail.identificacion !== identificacion) {
        throw new ConflictException(
          'El correo ya está asociado a una ficha de jugador con otra identificación',
        );
      }
      if (!existingByEmail.activo) {
        throw new ConflictException(
          'La ficha de jugador asociada a este correo está inactiva',
        );
      }
      return { jugador: existingByEmail, vinculado: false };
    }

    const existingByIdentification = await repository.findOneBy({
      identificacion,
    });
    if (existingByIdentification) {
      this.assertMatchingIdentity(existingByIdentification, nombres, apellidos);
      if (!existingByIdentification.activo) {
        throw new ConflictException(
          'La ficha de jugador está inactiva y no puede vincularse durante el registro',
        );
      }
      if (
        existingByIdentification.correoElectronico &&
        this.normalize(existingByIdentification.correoElectronico) !== email
      ) {
        throw new ConflictException(
          'La ficha de jugador ya está vinculada a otra cuenta',
        );
      }

      existingByIdentification.correoElectronico = email;
      return {
        jugador: await repository.save(existingByIdentification),
        vinculado: true,
      };
    }

    const numeroCamiseta = dto.numeroCamiseta;
    const nacionalidad = dto.nacionalidad?.trim();
    if (!numeroCamiseta || !nacionalidad) {
      throw new BadRequestException(
        'El número de camiseta y la nacionalidad son obligatorios para el perfil de jugador',
      );
    }

    const jugador = repository.create({
      nombres,
      apellidos,
      identificacion,
      correoElectronico: email,
      numeroCamiseta,
      nacionalidad,
      activo: true,
    });
    return { jugador: await repository.save(jugador), vinculado: false };
  }

  private assertMatchingIdentity(
    existing: Pick<Aficionado | Jugador, 'nombres' | 'apellidos'>,
    nombres: string,
    apellidos: string,
  ): void {
    if (
      this.normalize(existing.nombres) !== this.normalize(nombres) ||
      this.normalize(existing.apellidos) !== this.normalize(apellidos)
    ) {
      throw new ConflictException(
        'Los nombres no coinciden con el perfil existente para esa identificación',
      );
    }
  }

  private normalize(value: string): string {
    return value.trim().toLowerCase();
  }
}
