import {
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateApuestaDto {
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(99999999.99)
  monto?: number;

  @IsOptional()
  @IsString()
  @MaxLength(15)
  @Matches(/^\s*\d{1,3}\s*-\s*\d{1,3}\s*$/)
  pronostico?: string;
}

