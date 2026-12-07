export class ApuestaResponseDto {
  id!: number;
  monto!: number;
  cuota!: number;
  pronostico!: string;
  gananciaPotencial!: number;
  valorLiquidado!: number | null;
  fechaLiquidacion!: string | null;
  estado!: string;
  fechaHora!: string;
  aficionadoId!: number;
  partidoId!: number;
  metodoPagoAficionadoId!: number | null;
}

