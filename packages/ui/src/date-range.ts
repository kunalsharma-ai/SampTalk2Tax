/** Date-range presets for date selectors (DS-011). Pure: dates are ISO YYYY-MM-DD strings. */
export const DATE_PRESETS = ['this_month', 'last_month', 'this_quarter', 'last_quarter', 'this_fiscal_year', 'last_fiscal_year', 'last_30_days', 'last_90_days'] as const;
export type DatePreset = (typeof DATE_PRESETS)[number];
export const DATE_PRESET_LABEL: Record<DatePreset, string> = {
  this_month: 'This month',
  last_month: 'Last month',
  this_quarter: 'This quarter',
  last_quarter: 'Last quarter',
  this_fiscal_year: 'This financial year',
  last_fiscal_year: 'Last financial year',
  last_30_days: 'Last 30 days',
  last_90_days: 'Last 90 days',
};

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
/** Last day of a month (m is 1-12). */
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
/** Month m + k as [year, month 1-12]. */
function shift(y: number, m: number, k: number): [number, number] {
  const i = y * 12 + (m - 1) + k;
  return [Math.floor(i / 12), (i % 12) + 1];
}
function addDays(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function span(y: number, m: number, months: number) {
  const [ey, em] = shift(y, m, months - 1);
  return { from: iso(y, m, 1), to: iso(ey, em, lastDay(ey, em)) };
}

/**
 * The range a preset stands for on `today`. Quarters and financial years follow the organisation's
 * first month of the year (April in India, so Q1 is April to June).
 */
export function presetRange(preset: DatePreset, today: string, fiscalYearStartMonth = 1): { from: string; to: string } {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const start = Math.min(12, Math.max(1, Math.trunc(fiscalYearStartMonth)));
  // Months since the financial year began, 0-11.
  const into = (m - start + 12) % 12;
  const [fy, fm] = shift(y, m, -into);
  const [qy, qm] = shift(y, m, -(into % 3));
  switch (preset) {
    case 'this_month':
      return span(y, m, 1);
    case 'last_month':
      return span(...shift(y, m, -1), 1);
    case 'this_quarter':
      return span(qy, qm, 3);
    case 'last_quarter':
      return span(...shift(qy, qm, -3), 3);
    case 'this_fiscal_year':
      return span(fy, fm, 12);
    case 'last_fiscal_year':
      return span(...shift(fy, fm, -12), 12);
    case 'last_30_days':
      return { from: addDays(today, -29), to: today };
    case 'last_90_days':
      return { from: addDays(today, -89), to: today };
  }
}

/** The preset a range matches on `today`, if any, so a selector can show it as chosen. */
export function presetFor(from: string, to: string, today: string, fiscalYearStartMonth = 1): DatePreset | null {
  return (
    DATE_PRESETS.find((p) => {
      const r = presetRange(p, today, fiscalYearStartMonth);
      return r.from === from && r.to === to;
    }) ?? null
  );
}
