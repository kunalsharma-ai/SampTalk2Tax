import { daysBetween } from "./documents";
import { D, dec, sum, type Dec } from "./money";

/**
 * Investment tracking (TRS-012): mutual funds, listed shares, bonds, treasury bills and other
 * holdings kept at cost, with weighted-average cost per unit, realised gains on sale, income
 * received, the latest market price and the gain or loss not yet realised. Prices are recorded,
 * never fetched, and fair value changes are shown, not posted. Talk2Tax never buys or sells.
 */

export const INVESTMENT_KINDS = [
  "MUTUAL_FUND",
  "LISTED_SHARE",
  "BOND",
  "TREASURY_BILL",
  "COMMERCIAL_PAPER",
  "OTHER",
] as const;
export type InvestmentKind = (typeof INVESTMENT_KINDS)[number];
export const INVESTMENT_KIND_LABELS: Record<InvestmentKind, string> = {
  MUTUAL_FUND: "Mutual fund",
  LISTED_SHARE: "Listed shares",
  BOND: "Bond or debenture",
  TREASURY_BILL: "Treasury bill",
  COMMERCIAL_PAPER: "Commercial paper",
  OTHER: "Other investment",
};

export type InvestmentEventKind = "BUY" | "SELL" | "INCOME" | "PRICE";

export interface InvestmentEvent {
  id: string;
  kind: InvestmentEventKind;
  date: string;
  /** Units bought or sold; null for income and prices. */
  units: string | null;
  /** BUY: total cost including charges. SELL: net proceeds. INCOME: amount received. PRICE: null. */
  amount: string | null;
  /** PRICE: market price per unit. */
  price: string | null;
  reversedOn?: string | null;
}

export interface InvestmentSale {
  eventId: string;
  date: string;
  units: string;
  proceeds: string;
  cost: string;
  gain: string;
}

export interface InvestmentPosition {
  units: string;
  /** Cost of the units held, at weighted-average cost. */
  cost: string;
  /** Cost per unit (null when nothing is held). */
  averageCost: string | null;
  price: { date: string; price: string } | null;
  /** Units × latest price (null without a price). */
  marketValue: string | null;
  unrealised: string | null;
  realised: string;
  income: string;
  sales: InvestmentSale[];
  invested: string;
}

const UNITS = /^\d{1,12}(\.\d{1,6})?$/;
const AMOUNT = /^\d{1,14}(\.\d{1,4})?$/;
const PRICE = /^\d{1,12}(\.\d{1,6})?$/;

function live(events: readonly InvestmentEvent[], asOf: string) {
  return events
    .filter((e) => e.date <= asOf && !(e.reversedOn && e.reversedOn <= asOf))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** The holding on a date, from its events in date order (weighted-average cost). */
export function investmentPosition(
  events: readonly InvestmentEvent[],
  asOf: string,
  scale = 2,
  since?: string,
): InvestmentPosition {
  let units = new D(0);
  let cost = new D(0);
  let invested = new D(0);
  const sales: InvestmentSale[] = [];
  let income = new D(0);
  let price: InvestmentPosition["price"] = null;
  for (const e of live(events, asOf)) {
    if (e.kind === "BUY") {
      units = units.plus(e.units!);
      cost = cost.plus(e.amount!);
      invested = invested.plus(e.amount!);
    } else if (e.kind === "SELL") {
      const u = dec(e.units!);
      const share = units.isZero()
        ? new D(0)
        : cost
            .times(u)
            .dividedBy(units)
            .toDecimalPlaces(scale, D.ROUND_HALF_UP);
      units = units.minus(u);
      cost = units.isZero() ? new D(0) : cost.minus(share);
      if (!since || e.date >= since)
        sales.push({
          eventId: e.id,
          date: e.date,
          units: u.toFixed(),
          proceeds: dec(e.amount!).toFixed(scale),
          cost: share.toFixed(scale),
          gain: dec(e.amount!).minus(share).toFixed(scale),
        });
    } else if (e.kind === "INCOME") {
      if (!since || e.date >= since) income = income.plus(e.amount!);
    } else if (e.kind === "PRICE") {
      price = { date: e.date, price: dec(e.price!).toFixed() };
    }
  }
  const market =
    price && !units.isZero()
      ? units.times(price.price).toDecimalPlaces(scale, D.ROUND_HALF_UP)
      : price
        ? new D(0)
        : null;
  return {
    units: units.toFixed(),
    cost: cost.toFixed(scale),
    averageCost: units.isZero()
      ? null
      : cost.dividedBy(units).toDecimalPlaces(6, D.ROUND_HALF_UP).toFixed(),
    price,
    marketValue: market === null ? null : market.toFixed(scale),
    unrealised: market === null ? null : market.minus(cost).toFixed(scale),
    realised: sum(sales.map((s) => dec(s.gain))).toFixed(scale),
    income: income.toFixed(scale),
    sales,
    invested: invested.toFixed(scale),
  };
}

/** Problems with a new event, against the holding on its date. */
export function investmentEventIssues(
  events: readonly InvestmentEvent[],
  next: {
    kind: InvestmentEventKind;
    date: string;
    units?: string | null;
    amount?: string | null;
    price?: string | null;
  },
  scale = 2,
): string[] {
  const issues: string[] = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(next.date)) issues.push("Enter the date");
  const needUnits = next.kind === "BUY" || next.kind === "SELL";
  if (
    needUnits &&
    (!next.units || !UNITS.test(next.units) || new D(next.units).lte(0))
  )
    issues.push("Enter the number of units, above zero, with up to 6 decimals");
  if (
    next.kind !== "PRICE" &&
    (!next.amount || !AMOUNT.test(next.amount) || new D(next.amount).lte(0))
  )
    issues.push("Enter the amount, above zero");
  else if (next.kind !== "PRICE" && new D(next.amount!).decimalPlaces() > scale)
    issues.push("The amount has more decimals than the currency allows");
  if (
    next.kind === "PRICE" &&
    (!next.price || !PRICE.test(next.price) || new D(next.price).lte(0))
  )
    issues.push("Enter the price per unit, above zero");
  if (issues.length) return issues;
  if (
    next.kind !== "PRICE" &&
    live(events, "9999-12-31").some(
      (e) => e.kind !== "PRICE" && e.date > next.date,
    )
  )
    issues.push(
      "Record trades in date order: a later trade is already recorded",
    );
  const held = new D(investmentPosition(events, next.date, scale).units);
  if (next.kind === "SELL" && new D(next.units!).gt(held))
    issues.push("You cannot sell more units than are held on that date");
  if (
    next.kind === "INCOME" &&
    held.isZero() &&
    !live(events, next.date).some((e) => e.kind === "SELL")
  )
    issues.push("Nothing was held before that date");
  return issues;
}

export type InvestmentFlagKind =
  | "STALE_PRICE"
  | "NO_PRICE"
  | "UNREALISED_LOSS"
  | "MATURING"
  | "MATURED"
  | "CONCENTRATION";

export interface InvestmentFlag {
  kind: InvestmentFlagKind;
  severity: "INFO" | "WARNING";
  detail: string;
}

/** What needs attention on one holding today. */
export function investmentFlags(
  p: InvestmentPosition,
  info: { maturityDate: string | null },
  today: string,
  opts: { staleDays?: number; lossPercent?: string } = {},
): InvestmentFlag[] {
  const out: InvestmentFlag[] = [];
  const held = !new D(p.units).isZero();
  if (!held) return out;
  if (!p.price)
    out.push({
      kind: "NO_PRICE",
      severity: "WARNING",
      detail: "No market price recorded, so its value today is not known.",
    });
  else if (daysBetween(p.price.date, today) > (opts.staleDays ?? 30))
    out.push({
      kind: "STALE_PRICE",
      severity: "INFO",
      detail: `The last price is ${daysBetween(p.price.date, today)} days old.`,
    });
  if (
    p.unrealised !== null &&
    new D(p.cost).gt(0) &&
    new D(p.unrealised)
      .negated()
      .dividedBy(p.cost)
      .times(100)
      .gte(opts.lossPercent ?? "10")
  )
    out.push({
      kind: "UNREALISED_LOSS",
      severity: "WARNING",
      detail: `Worth ${new D(p.unrealised).negated().dividedBy(p.cost).times(100).toDecimalPlaces(1, D.ROUND_HALF_UP).toFixed(1)}% less than it cost.`,
    });
  if (info.maturityDate) {
    const d = daysBetween(today, info.maturityDate);
    if (d < 0)
      out.push({
        kind: "MATURED",
        severity: "WARNING",
        detail: "Past its maturity date and still held: record the redemption.",
      });
    else if (d <= 30)
      out.push({
        kind: "MATURING",
        severity: "INFO",
        detail: `Matures in ${d} days.`,
      });
  }
  return out;
}

export interface PortfolioHolding {
  id: string;
  name: string;
  kind: InvestmentKind | "FIXED_DEPOSIT";
  issuer: string;
  maturityDate: string | null;
  /** At cost (fixed deposits: principal). */
  cost: string;
  /** Market value, or cost when no price is known (fixed deposits: principal plus interest earned). */
  value: string;
  priced: boolean;
  /** Income received in the last 12 months (fixed deposits: interest earned in that time is not split out, so 0). */
  income12m: string;
}

export const MATURITY_BUCKETS = [
  ["UP_TO_30", "Within 30 days", 0, 30],
  ["UP_TO_90", "31 to 90 days", 31, 90],
  ["UP_TO_365", "91 days to a year", 91, 365],
  ["OVER_365", "Over a year", 366, Infinity],
] as const;

/**
 * The portfolio: totals at cost and value, by kind, by issuer with a concentration warning above
 * `concentrationPercent` of the value, and a maturity ladder (holdings with no maturity, such as
 * shares and most funds, are shown apart).
 */
export function investmentPortfolio(
  holdings: readonly PortfolioHolding[],
  today: string,
  scale = 2,
  concentrationPercent = "25",
) {
  const total = sum(holdings.map((h) => dec(h.value)));
  const share = (v: Dec) =>
    total.isZero()
      ? "0.0"
      : v
          .dividedBy(total)
          .times(100)
          .toDecimalPlaces(1, D.ROUND_HALF_UP)
          .toFixed(1);
  const group = (key: (h: PortfolioHolding) => string) => {
    const m = new Map<string, Dec>();
    for (const h of holdings)
      m.set(key(h), (m.get(key(h)) ?? new D(0)).plus(h.value));
    return [...m.entries()]
      .sort((a, b) => b[1].comparedTo(a[1]))
      .map(([k, v]) => ({ key: k, value: v.toFixed(scale), share: share(v) }));
  };
  const byIssuer = group((h) => h.issuer.trim() || "Not given").map((r) => ({
    ...r,
    concentrated:
      holdings.length > 1 && new D(r.share).gt(concentrationPercent),
  }));
  const ladder = MATURITY_BUCKETS.map(([key, label, from, to]) => {
    const hs = holdings.filter(
      (h) =>
        h.maturityDate &&
        daysBetween(today, h.maturityDate) >= from &&
        daysBetween(today, h.maturityDate) <= to,
    );
    return {
      key,
      label,
      value: sum(hs.map((h) => dec(h.value))).toFixed(scale),
      count: hs.length,
    };
  });
  const cost = sum(holdings.map((h) => dec(h.cost)));
  const income = sum(holdings.map((h) => dec(h.income12m)));
  return {
    cost: cost.toFixed(scale),
    value: total.toFixed(scale),
    gain: total.minus(cost).toFixed(scale),
    income12m: income.toFixed(scale),
    /** Income in 12 months on cost, %; fixed deposits' interest is not counted. */
    incomeYield: cost.isZero()
      ? null
      : income
          .dividedBy(cost)
          .times(100)
          .toDecimalPlaces(2, D.ROUND_HALF_UP)
          .toFixed(2),
    unpriced: holdings.filter((h) => !h.priced).length,
    byKind: group((h) => h.kind),
    byIssuer,
    ladder,
    noMaturity: sum(
      holdings.filter((h) => !h.maturityDate).map((h) => dec(h.value)),
    ).toFixed(scale),
  };
}
