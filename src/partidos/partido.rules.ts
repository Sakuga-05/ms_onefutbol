import type { Partido } from './entities/partido.entity';

export function isBettingOpen(
  partido: Pick<Partido, 'apuestasAbiertas' | 'estado' | 'fechaHora'>,
  now: Date = new Date(),
): boolean {
  const estado = partido.estado.trim().toUpperCase();
  const fechaHora = new Date(partido.fechaHora).getTime();
  return (
    partido.apuestasAbiertas &&
    estado === 'PROGRAMADO' &&
    Number.isFinite(fechaHora) &&
    fechaHora > now.getTime()
  );
}

export function isTicketSaleOpen(
  partido: Pick<Partido, 'ventaEntradasAbierta' | 'estado' | 'fechaHora'>,
  now: Date = new Date(),
): boolean {
  const estado = partido.estado.trim().toUpperCase();
  const fechaHora = new Date(partido.fechaHora).getTime();
  return (
    partido.ventaEntradasAbierta &&
    estado === 'PROGRAMADO' &&
    Number.isFinite(fechaHora) &&
    fechaHora > now.getTime()
  );
}

export function isMatchCancelled(estado: string): boolean {
  return ['CANCELADO', 'CANCELADA'].includes(estado.trim().toUpperCase());
}

export function isMatchFinished(estado: string): boolean {
  return ['FINALIZADO', 'TERMINADO'].includes(estado.trim().toUpperCase());
}
