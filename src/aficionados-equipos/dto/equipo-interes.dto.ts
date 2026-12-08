import { IsInt, IsPositive } from 'class-validator';

export class EquipoInteresDto {
  @IsInt()
  @IsPositive()
  equipoId!: number;
}
