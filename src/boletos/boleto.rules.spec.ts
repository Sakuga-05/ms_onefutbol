import {
  BOLETO_ESTADO_COMPRADO,
  BOLETO_ESTADO_PAGO_EXPIRADO,
  BOLETO_ESTADO_PENDIENTE_PAGO,
  boletoStatusFromEpaycoResponse,
  moneyToMinorUnits,
  reservesLocalityCapacity,
} from './boleto.rules';

describe('ticket sale rules', () => {
  it('reserves locality capacity for paid and pending tickets only', () => {
    expect(reservesLocalityCapacity(BOLETO_ESTADO_COMPRADO)).toBe(true);
    expect(reservesLocalityCapacity(BOLETO_ESTADO_PENDIENTE_PAGO)).toBe(true);
    expect(reservesLocalityCapacity('PAGO_FALLIDO')).toBe(false);
    expect(reservesLocalityCapacity(BOLETO_ESTADO_PAGO_EXPIRADO)).toBe(false);
  });

  it('parses COP amounts exactly to minor units', () => {
    expect(moneyToMinorUnits('1250.50')).toBe(125050);
    expect(moneyToMinorUnits(1250)).toBe(125000);
    expect(moneyToMinorUnits('12.345')).toBeNull();
    expect(moneyToMinorUnits(12.345)).toBeNull();
  });

  it('maps ePayco final and pending responses to ticket states', () => {
    expect(boletoStatusFromEpaycoResponse('Aceptada')).toBe(
      BOLETO_ESTADO_COMPRADO,
    );
    expect(boletoStatusFromEpaycoResponse('Pendiente')).toBe(
      BOLETO_ESTADO_PENDIENTE_PAGO,
    );
    expect(boletoStatusFromEpaycoResponse('unknown')).toBeNull();
  });
});
