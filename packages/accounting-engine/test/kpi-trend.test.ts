import { describe, expect, it } from 'vitest';
import { kpiTrend } from '../src/kpi-trend';

describe('KPI trend (DS-006)', () => {
  it('compares the latest figure with the one before, in decimals', () => {
    expect(kpiTrend(['100000.00', '80000.00', '92000.00'])).toEqual({ current: '92000.00', previous: '80000.00', change: '12000', percent: '15.0', direction: 'up', good: true });
    expect(kpiTrend(['0.10', '0.30'])).toMatchObject({ change: '0.2', percent: '200.0' });
  });

  it('knows when down is good news', () => {
    expect(kpiTrend(['5000', '4000'], 'down')).toMatchObject({ direction: 'down', good: true, percent: '-20.0' });
    expect(kpiTrend(['5000', '6000'], 'down')).toMatchObject({ direction: 'up', good: false });
  });

  it('measures against a negative or zero base honestly', () => {
    expect(kpiTrend(['-1000', '500'])).toMatchObject({ change: '1500', percent: '150.0', direction: 'up', good: true });
    expect(kpiTrend(['0', '700'])).toMatchObject({ percent: null, direction: 'up' });
    expect(kpiTrend(['700', '700'])).toMatchObject({ direction: 'flat', good: null, percent: '0.0' });
  });

  it('has nothing to compare with one figure or none', () => {
    expect(kpiTrend(['700'])).toEqual({ current: '700', previous: null, change: null, percent: null, direction: null, good: null });
    expect(kpiTrend([])).toMatchObject({ current: null, direction: null });
  });
});
