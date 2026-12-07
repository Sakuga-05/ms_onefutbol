import { Apuesta } from './entities/apuesta.entity';
import { ApuestaMapper } from './mappers/apuesta.mapper';

describe('ApuestaMapper', () => {
  it('represents a deleted payment method as null in the bet history', () => {
    const response = ApuestaMapper.toResponseDto({
      id: 1,
      monto: 10,
      cuota: 2,
      pronostico: 'LOCAL',
      gananciaPotencial: 20,
      valorLiquidado: null,
      fechaLiquidacion: null,
      estado: 'PENDIENTE',
      fechaHora: new Date('2026-01-01T12:00:00.000Z'),
      aficionado: { id: 1 },
      partido: { id: 2 },
      metodoPagoAficionado: null,
    } as Apuesta);

    expect(response.metodoPagoAficionadoId).toBeNull();
  });
});
