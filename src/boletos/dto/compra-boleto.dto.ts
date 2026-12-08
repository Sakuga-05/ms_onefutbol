import { IsInt, IsPositive } from 'class-validator';

export class CompraBoletoDto {
  @IsInt()
  @IsPositive()
  partidoId!: number;

  @IsInt()
  @IsPositive()
  localidadId!: number;
}
