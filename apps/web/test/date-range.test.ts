import { DATE_PRESETS, presetFor, presetRange } from '@talk2tax/ui';
import { describe, expect, it } from 'vitest';

describe('date presets (DS-011)', () => {
  it('follow the calendar for months and rolling days', () => {
    expect(presetRange('this_month', '2026-02-14')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(presetRange('this_month', '2028-02-14')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(presetRange('last_month', '2026-01-10')).toEqual({ from: '2025-12-01', to: '2025-12-31' });
    expect(presetRange('last_30_days', '2026-03-01')).toEqual({ from: '2026-01-31', to: '2026-03-01' });
    expect(presetRange('last_90_days', '2026-03-31')).toEqual({ from: '2026-01-01', to: '2026-03-31' });
  });

  it('follow an April financial year for quarters and years', () => {
    expect(presetRange('this_quarter', '2026-05-20', 4)).toEqual({ from: '2026-04-01', to: '2026-06-30' });
    expect(presetRange('this_quarter', '2026-02-20', 4)).toEqual({ from: '2026-01-01', to: '2026-03-31' });
    expect(presetRange('last_quarter', '2026-04-02', 4)).toEqual({ from: '2026-01-01', to: '2026-03-31' });
    expect(presetRange('this_fiscal_year', '2026-02-20', 4)).toEqual({ from: '2025-04-01', to: '2026-03-31' });
    expect(presetRange('this_fiscal_year', '2026-04-01', 4)).toEqual({ from: '2026-04-01', to: '2027-03-31' });
    expect(presetRange('last_fiscal_year', '2026-12-11', 4)).toEqual({ from: '2025-04-01', to: '2026-03-31' });
  });

  it('follow a January year by default, and odd starts too', () => {
    expect(presetRange('this_fiscal_year', '2026-12-11')).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    expect(presetRange('this_quarter', '2026-12-11')).toEqual({ from: '2026-10-01', to: '2026-12-31' });
    expect(presetRange('this_quarter', '2026-08-01', 7)).toEqual({ from: '2026-07-01', to: '2026-09-30' });
    expect(presetRange('last_fiscal_year', '2026-06-30', 7)).toEqual({ from: '2024-07-01', to: '2025-06-30' });
  });

  it('recognise a range as the preset it matches, and nothing else', () => {
    for (const p of DATE_PRESETS) {
      const r = presetRange(p, '2026-12-11', 4);
      const found = presetFor(r.from, r.to, '2026-12-11', 4);
      // This quarter and last 90 days can coincide; either way the range is the one asked for.
      expect(presetRange(found!, '2026-12-11', 4)).toEqual(r);
    }
    expect(presetFor('2026-01-02', '2026-01-09', '2026-12-11', 4)).toBeNull();
  });
});
