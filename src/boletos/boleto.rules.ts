export const BOLETO_ESTADO_PENDIENTE_PAGO = 'PENDIENTE_PAGO';
export const BOLETO_ESTADO_COMPRADO = 'COMPRADO';
export const BOLETO_ESTADO_PAGO_FALLIDO = 'PAGO_FALLIDO';
export const BOLETO_ESTADO_ANULADO = 'ANULADO';
export const BOLETO_ESTADO_PAGO_EXPIRADO = 'PAGO_EXPIRADO';
export const BOLETO_PENDING_PAYMENT_TTL_MINUTES = 10;

export function reservesLocalityCapacity(estado: string): boolean {
  return [BOLETO_ESTADO_PENDIENTE_PAGO, BOLETO_ESTADO_COMPRADO].includes(
    estado.trim().toUpperCase(),
  );
}

export function moneyToMinorUnits(value: string | number): number | null {
  if (typeof value === 'number' && !Number.isFinite(value)) return null;
  const normalized = String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ''] = normalized.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

export function boletoStatusFromEpaycoResponse(
  response: string,
): string | null {
  switch (response.trim().toUpperCase()) {
    case 'ACEPTADA':
      return BOLETO_ESTADO_COMPRADO;
    case 'PENDIENTE':
    case 'INICIADA':
      return BOLETO_ESTADO_PENDIENTE_PAGO;
    case 'REVERSADA':
      return BOLETO_ESTADO_ANULADO;
    case 'RECHAZADA':
    case 'FALLIDA':
    case 'ABANDONADA':
    case 'EXPIRADA':
    case 'CANCELADA':
      return BOLETO_ESTADO_PAGO_FALLIDO;
    default:
      return null;
  }
}
