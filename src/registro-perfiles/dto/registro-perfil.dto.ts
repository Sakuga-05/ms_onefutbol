import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export enum TipoPerfil {
  AFICIONADO = 'AFICIONADO',
  JUGADOR = 'JUGADOR',
  AMBOS = 'AMBOS',
}

const requiresAficionado = (tipoPerfil: TipoPerfil) =>
  tipoPerfil === TipoPerfil.AFICIONADO || tipoPerfil === TipoPerfil.AMBOS;

const requiresJugador = (tipoPerfil: TipoPerfil) =>
  tipoPerfil === TipoPerfil.JUGADOR || tipoPerfil === TipoPerfil.AMBOS;

export class RegistroPerfilDto {
  @IsEnum(TipoPerfil)
  tipoPerfil!: TipoPerfil;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nombres!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  apellidos!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  identificacion!: string;

  @ValidateIf((dto: RegistroPerfilDto) => requiresAficionado(dto.tipoPerfil))
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  tipoDocumento?: string;

  @ValidateIf((dto: RegistroPerfilDto) => requiresAficionado(dto.tipoPerfil))
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  telefono?: string;

  @ValidateIf(
    (dto: RegistroPerfilDto) =>
      requiresJugador(dto.tipoPerfil) && dto.numeroCamiseta !== undefined,
  )
  @IsInt()
  @Min(1)
  numeroCamiseta?: number;

  @ValidateIf(
    (dto: RegistroPerfilDto) =>
      requiresJugador(dto.tipoPerfil) && dto.nacionalidad !== undefined,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  nacionalidad?: string;
}
