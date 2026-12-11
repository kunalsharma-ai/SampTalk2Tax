import { D } from './money';

/**
 * Financial KPI cards (DS-006): how the latest figure in a series compares with the one before,
 * in decimals, and whether the move is good news for this measure.
 */
export type KpiBetter = 'up' | 'down';
export interface KpiTrend {
  current: string | null;
  previous: string | null;
  /** current - previous, signed; null without two figures. */
  change: string | null;
  /** Change as a percentage of |previous|, to one decimal place; null when previous is zero or missing. */
  percent: string | null;
  direction: 'up' | 'down' | 'flat' | null;
  /** True when the move is in the better direction, false when worse, null when flat or unknown. */
  good: boolean | null;
}

export function kpiTrend(series: readonly string[], better: KpiBetter = 'up'): KpiTrend {
  const current = series.length ? series[series.length - 1] : null;
  const previous = series.length > 1 ? series[series.length - 2] : null;
  if (current === null || previous === null) return { current, previous, change: null, percent: null, direction: null, good: null };
  const c = new D(current);
  const p = new D(previous);
  const change = c.minus(p);
  const direction = change.isZero() ? 'flat' : change.isPositive() ? 'up' : 'down';
  const percent = p.isZero() ? null : change.div(p.abs()).times(100).toDecimalPlaces(1).toFixed(1);
  const good = direction === 'flat' ? null : (direction === 'up') === (better === 'up');
  return { current, previous, change: change.toFixed(), percent, direction, good };
}
