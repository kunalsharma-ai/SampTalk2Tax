import { D, type Dec } from "./money";
import { sameItem } from "./procurement-insights";

/**
 * Savings and repeat purchases from what was billed (PROC-026, PROC-027), without AI.
 *
 * Bill lines of the last year are grouped into items: same account and the same kind of item by
 * description. For each item bought from more than one vendor, the saving is what would have been
 * paid less had every purchase been at the lowest unit price any vendor charged (a guide, not a
 * promise: quality and terms can differ). Items bought at least three times show the usual gap
 * between purchases and when the next one is expected.
 */

export interface BilledLine {
  billId: string;
  vendorId: string;
  vendorName: string;
  date: string;
  description: string;
  accountId: string;
  quantity: string;
  /** In the organisation's currency, before tax. */
  unitPrice: string;
}

export interface VendorPrice {
  vendorId: string;
  vendorName: string;
  purchases: number;
  quantity: string;
  averageUnitPrice: string;
  lastUnitPrice: string;
  lastDate: string;
}

export interface ItemSpend {
  key: string;
  description: string;
  accountId: string;
  purchases: number;
  quantity: string;
  spend: string;
  vendors: VendorPrice[];
  bestUnitPrice: string;
  bestVendor: string;
  /** Paid above the best price; zero when one vendor or one price. */
  saving: string;
  /** Repeat purchases: null under three purchases on different days. */
  repeat: {
    everyDays: number;
    nextExpected: string;
    typicalQuantity: string;
    overdue: boolean;
  } | null;
}

/** Fewest purchases (on different days) before an item counts as bought regularly. */
export const REPEAT_MIN_PURCHASES = 3;

const DAY = 86_400_000;
const days = (a: string, b: string) =>
  Math.round(
    (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY,
  ); // not money
const plus = (iso: string, n: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b); // not money
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2); // not money
};
const medianDec = (xs: Dec[]) => {
  const s = [...xs].sort((a, b) => a.comparedTo(b));
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : s[m - 1]!.plus(s[m]!).div(2);
};

/** Groups bill lines into items and works out vendor prices, savings and repeat purchases. */
export function procurementSavings(
  lines: BilledLine[],
  today: string,
  scale = 2,
): ItemSpend[] {
  const groups: {
    description: string;
    accountId: string;
    lines: BilledLine[];
  }[] = [];
  for (const l of [...lines].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!l.description.trim() || new D(l.quantity).lte(0)) continue;
    const g = groups.find(
      (x) =>
        x.accountId === l.accountId && sameItem(x.description, l.description),
    );
    if (g) g.lines.push(l);
    else
      groups.push({
        description: l.description.trim(),
        accountId: l.accountId,
        lines: [l],
      });
  }
  return groups
    .map((g, i) => {
      const byVendor = new Map<string, BilledLine[]>();
      for (const l of g.lines)
        byVendor.set(l.vendorId, [...(byVendor.get(l.vendorId) ?? []), l]);
      const vendors: VendorPrice[] = [...byVendor].map(([vendorId, ls]) => {
        const qty = ls.reduce((t, l) => t.plus(l.quantity), new D(0));
        const value = ls.reduce(
          (t, l) => t.plus(new D(l.quantity).times(l.unitPrice)),
          new D(0),
        );
        const last = ls[ls.length - 1]!;
        return {
          vendorId,
          vendorName: last.vendorName,
          purchases: ls.length,
          quantity: qty.toFixed(),
          averageUnitPrice: value
            .div(qty)
            .toDecimalPlaces(scale)
            .toFixed(scale),
          lastUnitPrice: new D(last.unitPrice)
            .toDecimalPlaces(scale)
            .toFixed(scale),
          lastDate: last.date,
        };
      });
      const best = g.lines.reduce(
        (b, l) => (new D(l.unitPrice).lt(b.unitPrice) ? l : b),
        g.lines[0]!,
      );
      const saving =
        byVendor.size > 1
          ? g.lines.reduce(
              (t, l) =>
                t.plus(
                  new D(l.unitPrice).minus(best.unitPrice).times(l.quantity),
                ),
              new D(0),
            )
          : new D(0);
      const spend = g.lines.reduce(
        (t, l) => t.plus(new D(l.quantity).times(l.unitPrice)),
        new D(0),
      );
      const dates = [...new Set(g.lines.map((l) => l.date))].sort();
      let repeat: ItemSpend["repeat"] = null;
      if (dates.length >= REPEAT_MIN_PURCHASES) {
        const gaps = dates.slice(1).map((d, j) => days(dates[j]!, d));
        const everyDays = median(gaps);
        const nextExpected = plus(dates[dates.length - 1]!, everyDays);
        const perDay = dates.map((d) =>
          g.lines
            .filter((l) => l.date === d)
            .reduce((t, l) => t.plus(l.quantity), new D(0)),
        );
        repeat = {
          everyDays,
          nextExpected,
          typicalQuantity: medianDec(perDay).toFixed(),
          overdue: nextExpected < today,
        };
      }
      vendors.sort(
        (a, b) =>
          new D(a.averageUnitPrice).comparedTo(b.averageUnitPrice) ||
          a.vendorName.localeCompare(b.vendorName),
      );
      return {
        key: `item-${i + 1}`,
        description: g.description,
        accountId: g.accountId,
        purchases: g.lines.length,
        quantity: g.lines
          .reduce((t, l) => t.plus(l.quantity), new D(0))
          .toFixed(),
        spend: spend.toDecimalPlaces(scale).toFixed(scale),
        vendors,
        bestUnitPrice: new D(best.unitPrice)
          .toDecimalPlaces(scale)
          .toFixed(scale),
        bestVendor: best.vendorName,
        saving: saving.toDecimalPlaces(scale).toFixed(scale),
        repeat,
      };
    })
    .sort(
      (a, b) =>
        new D(b.saving).comparedTo(a.saving) ||
        new D(b.spend).comparedTo(a.spend),
    );
}
