/**
 * Currency risk (TRS-014, TRS-022): the net foreign-currency position in each currency, what it is
 * worth at the latest rate against what the books carry, how far each rate has moved, what a move
 * of a few percent would do, and the alerts those raise.
 *
 * Positions are the monetary balances in the books (bank, receivables, payables, loans) in each
 * foreign currency. Forecast or contracted flows and hedges are not counted. No floating point.
 */
import { D, Dec, dec, sum } from "./money";

export interface ForeignLine {
  accountId: string;
  code: string;
  name: string;
  currency: string;
  /** In the foreign currency: positive = asset (debit), negative = liability. */
  foreign: string;
  /** What the books carry for it, functional currency. */
  carried: string;
}

export interface RatePoint {
  date: string;
  rate: string;
}

export interface CurrencyPosition {
  currency: string;
  /** Net in the currency. */
  foreign: string;
  assets: string;
  liabilities: string;
  carried: string;
  rate: string | null;
  rateDate: string | null;
  /** At the latest rate (null without one). */
  atRate: string | null;
  /** Gain (positive) or loss a revaluation now would post. */
  unrealised: string | null;
  accounts: number;
}

const daysBetween = (from: string, to: string) =>
  Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  ); // not money

/** The latest rate on or before a date. */
function latest(
  history: readonly RatePoint[],
  onOrBefore: string,
): RatePoint | null {
  return history
    .filter((h) => h.date <= onOrBefore)
    .reduce<RatePoint | null>((w, h) => (!w || h.date > w.date ? h : w), null);
}

export function currencyPositions(
  lines: readonly ForeignLine[],
  history: Readonly<Record<string, readonly RatePoint[]>>,
  today: string,
  scale = 2,
): CurrencyPosition[] {
  const byCurrency = new Map<string, ForeignLine[]>();
  for (const l of lines)
    byCurrency.set(l.currency, [...(byCurrency.get(l.currency) ?? []), l]);
  return [...byCurrency.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, ls]) => {
      const foreign = sum(ls.map((l) => dec(l.foreign)));
      const carried = sum(ls.map((l) => dec(l.carried)));
      const r = latest(history[currency] ?? [], today);
      const atRate = r
        ? foreign.times(r.rate).toDecimalPlaces(scale, D.ROUND_HALF_UP)
        : null;
      return {
        currency,
        foreign: foreign.toFixed(2),
        assets: sum(ls.map((l) => D.max(dec(l.foreign), 0))).toFixed(2),
        liabilities: sum(
          ls.map((l) => D.max(dec(l.foreign).negated(), 0)),
        ).toFixed(2),
        carried: carried.toFixed(scale),
        rate: r?.rate ?? null,
        rateDate: r?.date ?? null,
        atRate: atRate ? atRate.toFixed(scale) : null,
        unrealised: atRate ? atRate.minus(carried).toFixed(scale) : null,
        accounts: ls.length,
      };
    });
}

export interface RateMovement {
  currency: string;
  latest: RatePoint | null;
  /** Change of the latest rate against the rate 30 and 90 days before it, in percent. */
  change30: string | null;
  change90: string | null;
  high90: string | null;
  low90: string | null;
  /** Days since the latest rate. */
  ageDays: number | null;
}

export function rateMovement(
  currency: string,
  history: readonly RatePoint[],
  today: string,
): RateMovement {
  const last = latest(history, today);
  if (!last)
    return {
      currency,
      latest: null,
      change30: null,
      change90: null,
      high90: null,
      low90: null,
      ageDays: null,
    };
  const back = (days: number) =>
    latest(
      history,
      new Date(Date.parse(`${last.date}T00:00:00Z`) - days * 86_400_000)
        .toISOString()
        .slice(0, 10),
    ); // not money
  const pct = (from: RatePoint | null) =>
    from
      ? new D(last.rate)
          .minus(from.rate)
          .dividedBy(from.rate)
          .times(100)
          .toDecimalPlaces(2, D.ROUND_HALF_UP)
          .toFixed(2)
      : null;
  const window = history
    .filter((h) => h.date <= last.date && daysBetween(h.date, last.date) <= 90)
    .map((h) => new D(h.rate));
  return {
    currency,
    latest: last,
    change30: pct(back(30)),
    change90: pct(back(90)),
    high90: D.max(...window).toFixed(),
    low90: D.min(...window).toFixed(),
    ageDays: daysBetween(last.date, today),
  };
}

export const FX_SHOCKS = ["-10", "-5", "5", "10"] as const;

/** What a move of each shock (percent of the rate) would change in the books, per currency and in total. */
export function fxSensitivity(
  positions: readonly CurrencyPosition[],
  shocks: readonly string[] = FX_SHOCKS,
  scale = 2,
) {
  const rows = positions
    .filter((p) => p.atRate !== null)
    .map((p) => ({
      currency: p.currency,
      effects: shocks.map((s) => ({
        shock: s,
        change: dec(p.atRate!)
          .times(s)
          .dividedBy(100)
          .toDecimalPlaces(scale, D.ROUND_HALF_UP)
          .toFixed(scale),
      })),
    }));
  return {
    rows,
    totals: shocks.map((s, i) => ({
      shock: s,
      change: sum(rows.map((r) => dec(r.effects[i].change))).toFixed(scale),
    })),
  };
}

export type FxRiskKind =
  | "OVER_LIMIT"
  | "RATE_MOVED"
  | "UNREALISED_LOSS"
  | "STALE_RATE"
  | "NO_RATE";

export interface FxRiskFinding {
  kind: FxRiskKind;
  currency: string;
  severity: "WARNING" | "CRITICAL";
  title: string;
  detail: string;
  amount: string | null;
}

/**
 * FX exposure alerts (TRS-022): an open position over the limit (0 = no limit), a rate that moved
 * more than `movePercent` in 30 days on an open position, a revaluation loss over `lossAmount`
 * (0 = off), and a missing or stale rate (older than `staleDays`) on an open position.
 */
export function fxRiskFindings(input: {
  positions: readonly CurrencyPosition[];
  moves: readonly RateMovement[];
  maxOpen: string | Dec;
  movePercent: string | Dec;
  lossAmount: string | Dec;
  staleDays?: number;
}): FxRiskFinding[] {
  const out: FxRiskFinding[] = [];
  const maxOpen = dec(input.maxOpen);
  const move = dec(input.movePercent);
  const loss = dec(input.lossAmount);
  const stale = input.staleDays ?? 7;
  for (const p of input.positions) {
    if (dec(p.foreign).isZero()) continue;
    const m = input.moves.find((x) => x.currency === p.currency);
    if (!p.rate) {
      out.push({
        kind: "NO_RATE",
        currency: p.currency,
        severity: "WARNING",
        title: `No ${p.currency} rate recorded`,
        detail: `Balances are held in ${p.currency} but no exchange rate is recorded, so their value today is unknown.`,
        amount: null,
      });
      continue;
    }
    const value = dec(p.atRate!).abs();
    if (maxOpen.greaterThan(0) && value.greaterThan(maxOpen))
      out.push({
        kind: "OVER_LIMIT",
        currency: p.currency,
        severity: value.greaterThan(maxOpen.times(1.5))
          ? "CRITICAL"
          : "WARNING",
        title: `${p.currency} position over the limit`,
        detail: `The net ${p.currency} position is worth more than the limit set for one currency.`,
        amount: value.minus(maxOpen).toFixed(2),
      });
    if (
      m?.change30 &&
      new D(m.change30).abs().greaterThanOrEqualTo(move) &&
      move.greaterThan(0)
    ) {
      const against =
        (dec(p.foreign).greaterThan(0) && new D(m.change30).isNegative()) ||
        (dec(p.foreign).isNegative() && new D(m.change30).greaterThan(0));
      out.push({
        kind: "RATE_MOVED",
        currency: p.currency,
        severity:
          against && new D(m.change30).abs().greaterThanOrEqualTo(move.times(2))
            ? "CRITICAL"
            : "WARNING",
        title: `${p.currency} moved ${m.change30}% in 30 days`,
        detail: against
          ? `The move is against the ${dec(p.foreign).greaterThan(0) ? "asset" : "liability"} position.`
          : `The move is in favour of the position.`,
        amount: null,
      });
    }
    if (
      loss.greaterThan(0) &&
      p.unrealised &&
      new D(p.unrealised).negated().greaterThan(loss)
    )
      out.push({
        kind: "UNREALISED_LOSS",
        currency: p.currency,
        severity: "WARNING",
        title: `Unrealised ${p.currency} loss`,
        detail: `Revaluing ${p.currency} balances at today's rate would post a loss above the alert amount.`,
        amount: new D(p.unrealised).negated().toFixed(2),
      });
    if (m?.ageDays !== null && m?.ageDays !== undefined && m.ageDays > stale)
      out.push({
        kind: "STALE_RATE",
        currency: p.currency,
        severity: "WARNING",
        title: `${p.currency} rate is ${m.ageDays} days old`,
        detail: `Record a current ${p.currency} rate so the position is valued today.`,
        amount: null,
      });
  }
  return out;
}
