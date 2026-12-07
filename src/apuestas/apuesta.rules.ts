export function normalizeExactScore(value: string): string | null {
  const match = /^\s*(\d{1,3})\s*-\s*(\d{1,3})\s*$/.exec(value);
  if (!match) {
    return null;
  }
  return `${Number(match[1])}-${Number(match[2])}`;
}

export function calculateBetPayout(
  amount: number | string,
  odds: number | string,
): number {
  const amountCents = Math.round(Number(amount) * 100);
  const oddsHundredths = Math.round(Number(odds) * 100);
  const payoutCents = Math.round((amountCents * oddsHundredths) / 100);
  return payoutCents / 100;
}

export function isExactScoreCorrect(
  prediction: string,
  homeGoals: number,
  awayGoals: number,
): boolean {
  return normalizeExactScore(prediction) === `${homeGoals}-${awayGoals}`;
}

export function resolveBetSettlement(
  amount: number | string,
  odds: number | string,
  prediction: string,
  officialScore: { homeGoals: number; awayGoals: number } | null,
  matchCancelled: boolean,
): { estado: 'GANADA' | 'PERDIDA' | 'ANULADA'; valorLiquidado: number } {
  const normalizedPrediction = normalizeExactScore(prediction);
  if (matchCancelled || !normalizedPrediction || !officialScore) {
    return { estado: 'ANULADA', valorLiquidado: Number(amount) };
  }
  if (
    isExactScoreCorrect(
      normalizedPrediction,
      officialScore.homeGoals,
      officialScore.awayGoals,
    )
  ) {
    return {
      estado: 'GANADA',
      valorLiquidado: calculateBetPayout(amount, odds),
    };
  }
  return { estado: 'PERDIDA', valorLiquidado: 0 };
}
