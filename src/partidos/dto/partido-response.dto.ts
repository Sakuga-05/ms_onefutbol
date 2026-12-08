export class PartidoResponseDto {
  id!: number;
  fechaHora!: string;
  estado!: string;
  apuestasAbiertas!: boolean;
  ventaEntradasAbierta!: boolean;
  descripcion!: string | null;
  escenarioId!: number;
  pelotaId!: number | null;
  faseId!: number | null;
  equipoLocalId!: number | null;
  equipoVisitanteId!: number | null;
  golesLocal!: number | null;
  golesVisitante!: number | null;
}
