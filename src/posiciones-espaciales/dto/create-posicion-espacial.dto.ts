import {
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
} from 'class-validator';

export class CreatePosicionEspacialDto {
  @IsNumber() x!: number;
  @IsNumber() y!: number;
  @IsOptional() @IsNumber() z?: number;
  @IsOptional() @IsDateString() momento?: string;
  @IsOptional() @IsInt() @IsPositive() jugadorId?: number | null;
  @IsOptional() @IsInt() @IsPositive() pelotaId?: number | null;
  @IsInt() @IsPositive() partidoId!: number;
}
