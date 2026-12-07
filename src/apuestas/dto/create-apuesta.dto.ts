import {
  IsInt,
  IsNotEmpty,
  Matches,
  IsNumber,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateApuestaDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(99999999.99)
  monto!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1.01)
  @Max(999.99)
  cuota!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(15)
  @Matches(/^\s*\d{1,3}\s*-\s*\d{1,3}\s*$/)
  pronostico!: string;

  @IsInt()
  @IsPositive()
  aficionadoId!: number;

  @IsInt()
  @IsPositive()
  partidoId!: number;

  @IsInt()
  @IsPositive()
  metodoPagoAficionadoId!: number;
}

