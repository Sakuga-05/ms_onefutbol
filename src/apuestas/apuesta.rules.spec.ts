import {
  calculateBetPayout,
  isExactScoreCorrect,
  normalizeExactScore,
  resolveBetSettlement,
} from './apuesta.rules';

describe('bet rules', () => {
  it('normalizes exact-score predictions and rejects other markets', () => {
    expect(normalizeExactScore(' 02 - 1 ')).toBe('2-1');
    expect(normalizeExactScore('100 - 100')).toBe('100-100');
    expect(normalizeExactScore('LOCAL')).toBeNull();
  });

  it('calculates the winning payout rounded to cents', () => {
    expect(calculateBetPayout(10.25, 1.9)).toBe(19.48);
  });

  it('compares the prediction with the official score', () => {
    expect(isExactScoreCorrect('2-1', 2, 1)).toBe(true);
    expect(isExactScoreCorrect('2-1', 1, 2)).toBe(false);
  });

  it('settles exact-score win, loss, and cancelled-match refund', () => {
    expect(resolveBetSettlement(10, 2.5, '2-1', { homeGoals: 2, awayGoals: 1 }, false))
      .toEqual({ estado: 'GANADA', valorLiquidado: 25 });
    expect(resolveBetSettlement(10, 2.5, '2-1', { homeGoals: 1, awayGoals: 0 }, false))
      .toEqual({ estado: 'PERDIDA', valorLiquidado: 0 });
    expect(resolveBetSettlement(10, 2.5, '2-1', null, true))
      .toEqual({ estado: 'ANULADA', valorLiquidado: 10 });
  });
});
