export class PosicionEspacialResponseDto {
  id!: number;
  x!: string;
  y!: string;
  z!: string | null;
  momento!: string;
  jugadorId!: number | null;
  pelotaId!: number | null;
}
