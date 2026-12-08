import { isBettingOpen, isTicketSaleOpen } from './partido.rules';

describe('match betting window', () => {
  const future = new Date('2099-01-01T12:00:00.000Z');
  const now = new Date('2099-01-01T10:00:00.000Z');

  it('opens only for scheduled matches before kickoff with the flag enabled', () => {
    expect(
      isBettingOpen(
        {
          apuestasAbiertas: true,
          estado: 'PROGRAMADO',
          fechaHora: future,
        },
        now,
      ),
    ).toBe(true);
  });

  describe('match ticket sale window', () => {
    const future = new Date('2099-01-01T12:00:00.000Z');
    const now = new Date('2099-01-01T10:00:00.000Z');

    it('requires an enabled sale, a scheduled match, and a future kickoff', () => {
      expect(
        isTicketSaleOpen(
          {
            ventaEntradasAbierta: true,
            estado: 'PROGRAMADO',
            fechaHora: future,
          },
          now,
        ),
      ).toBe(true);

      expect(
        isTicketSaleOpen(
          {
            ventaEntradasAbierta: false,
            estado: 'PROGRAMADO',
            fechaHora: future,
          },
          now,
        ),
      ).toBe(false);
      expect(
        isTicketSaleOpen(
          {
            ventaEntradasAbierta: true,
            estado: 'EN PROCESO',
            fechaHora: future,
          },
          now,
        ),
      ).toBe(false);
    });
  });

  it('closes for started, manually closed, or already-started matches', () => {
    expect(
      isBettingOpen(
        {
          apuestasAbiertas: true,
          estado: 'EN PROCESO',
          fechaHora: future,
        },
        now,
      ),
    ).toBe(false);
    expect(
      isBettingOpen(
        {
          apuestasAbiertas: false,
          estado: 'PROGRAMADO',
          fechaHora: future,
        },
        now,
      ),
    ).toBe(false);
    expect(
      isBettingOpen(
        {
          apuestasAbiertas: true,
          estado: 'PROGRAMADO',
          fechaHora: now,
        },
        now,
      ),
    ).toBe(false);
  });
});
