import { D, type Dec } from "./money";

/**
 * Checks on a requisition before anything is ordered (PROC-028, PROC-021), worked out from the
 * organisation's own records, without AI:
 *
 * - Possible duplicate purchases: the same kind of item, charged to the same account, already asked
 *   for, ordered or billed recently.
 * - Suggested vendors: vendors who billed similar items before, ranked by how much of the
 *   requisition they have supplied, then their price, then how recently.
 */

/** How far back duplicates are looked for. */
export const DUPLICATE_WINDOW_DAYS = 90;
/** How far back past bills are read for suggested vendors. */
export const SUPPLIER_HISTORY_DAYS = 365;
/** Share of words two descriptions must have in common to count as the same kind of item. */
export const ITEM_MATCH_SHARE = 0.5;

const STOP = new Set([
  "a",
  "an",
  "and",
  "the",
  "of",
  "for",
  "to",
  "in",
  "with",
  "x",
  "nos",
  "no",
  "pcs",
  "pc",
  "unit",
  "units",
  "set",
  "sets",
  "per",
]);

/** The words that describe an item, lower case, without filler words or bare numbers of one digit. */
export function itemWords(description: string): Set<string> {
  const words = description
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
  return new Set(
    words.map((w) =>
      w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w,
    ),
  );
}

/** Words in common over all words used (0 to 1). */
export function itemSimilarity(a: string, b: string): number {
  const x = itemWords(a);
  const y = itemWords(b);
  if (!x.size || !y.size) return 0;
  let common = 0;
  for (const w of x) if (y.has(w)) common += 1;
  return common / (x.size + y.size - common); // not money
}

export const sameItem = (a: string, b: string) =>
  itemSimilarity(a, b) >= ITEM_MATCH_SHARE;

export interface RequisitionItem {
  lineId: string;
  description: string;
  accountId: string;
}

export interface ProcurementRecord {
  kind: "REQUISITION" | "ORDER" | "BILL";
  id: string;
  reference: string;
  /** Asked for, ordered or billed on. */
  date: string;
  status: string;
  description: string;
  accountId: string;
  quantity: string;
  amount: string;
  vendor: string | null;
}

export interface DuplicateMatch extends ProcurementRecord {
  lineId: string;
  similarity: number;
}

const KIND_WORDS = {
  REQUISITION: "requisition",
  ORDER: "purchase order",
  BILL: "bill",
} as const;

/**
 * Records that look like the same purchase as a line: same account, similar description, dated in
 * the window before today (or later, for orders and requisitions still open). Most similar first.
 */
export function possibleDuplicates(
  lines: RequisitionItem[],
  records: ProcurementRecord[],
  today: string,
  windowDays = DUPLICATE_WINDOW_DAYS,
) {
  const from = new Date(
    Date.parse(`${today}T00:00:00Z`) - windowDays * 86_400_000,
  )
    .toISOString()
    .slice(0, 10);
  const matches: DuplicateMatch[] = [];
  for (const l of lines) {
    for (const r of records) {
      if (r.accountId !== l.accountId || r.date < from) continue;
      const similarity = itemSimilarity(l.description, r.description);
      if (similarity >= ITEM_MATCH_SHARE)
        matches.push({
          ...r,
          lineId: l.lineId,
          similarity: Math.round(similarity * 100) / 100,
        }); // not money
    }
  }
  matches.sort(
    (a, b) => b.similarity - a.similarity || b.date.localeCompare(a.date),
  );
  const summary = matches.length
    ? `${matches.length === 1 ? "One recent record looks" : `${matches.length} recent records look`} like the same purchase: check it is not bought twice.`
    : `Nothing like this was asked for, ordered or billed in the last ${windowDays} days.`;
  return {
    matches,
    summary,
    describe: (m: DuplicateMatch) =>
      `${KIND_WORDS[m.kind]} ${m.reference}${m.vendor ? ` from ${m.vendor}` : ""} on ${m.date}`,
  };
}

export interface SupplyRecord {
  vendorId: string;
  vendorName: string;
  date: string;
  description: string;
  accountId: string;
  unitPrice: string;
}

export interface SuggestedVendor {
  vendorId: string;
  vendorName: string;
  /** Requisition lines this vendor has supplied something similar for. */
  lineIds: string[];
  /** Their latest unit price for each of those lines. */
  lastPrices: {
    lineId: string;
    unitPrice: string;
    date: string;
    description: string;
  }[];
  lastSupplied: string;
  reasons: string[];
}

/** Vendors who billed similar items before, best first; at most `limit`. */
export function suggestVendors(
  lines: RequisitionItem[],
  history: SupplyRecord[],
  limit = 5,
): SuggestedVendor[] {
  const byVendor = new Map<
    string,
    { name: string; prices: Map<string, SupplyRecord> }
  >();
  for (const h of history) {
    for (const l of lines) {
      if (!sameItem(l.description, h.description)) continue;
      const v = byVendor.get(h.vendorId) ?? {
        name: h.vendorName,
        prices: new Map<string, SupplyRecord>(),
      };
      const prev = v.prices.get(l.lineId);
      if (!prev || h.date > prev.date) v.prices.set(l.lineId, h);
      byVendor.set(h.vendorId, v);
    }
  }
  // Cheapest supplier of each line, to say so.
  const cheapest = new Map<string, { vendorId: string; price: Dec }>();
  for (const [vendorId, v] of byVendor) {
    for (const [lineId, h] of v.prices) {
      const c = cheapest.get(lineId);
      if (!c || new D(h.unitPrice).lt(c.price))
        cheapest.set(lineId, { vendorId, price: new D(h.unitPrice) });
    }
  }
  const out: SuggestedVendor[] = [...byVendor].map(([vendorId, v]) => {
    const lastPrices = [...v.prices].map(([lineId, h]) => ({
      lineId,
      unitPrice: new D(h.unitPrice).toFixed(),
      date: h.date,
      description: h.description,
    }));
    const lastSupplied = lastPrices.reduce(
      (m, p) => (p.date > m ? p.date : m),
      "",
    );
    const cheapestFor = lastPrices.filter(
      (p) => cheapest.get(p.lineId)?.vendorId === vendorId,
    ).length;
    const reasons = [
      lines.length > 1
        ? `Supplied ${lastPrices.length} of the ${lines.length} items before`
        : "Supplied this before",
      ...(cheapestFor && byVendor.size > 1
        ? [
            cheapestFor === lastPrices.length
              ? "Lowest last price"
              : `Lowest last price on ${cheapestFor} of them`,
          ]
        : []),
      `Last billed on ${lastSupplied}`,
    ];
    return {
      vendorId,
      vendorName: v.name,
      lineIds: lastPrices.map((p) => p.lineId),
      lastPrices,
      lastSupplied,
      reasons,
    };
  });
  const rankPrice = (s: SuggestedVendor) =>
    s.lastPrices.filter((p) => cheapest.get(p.lineId)?.vendorId === s.vendorId)
      .length;
  out.sort(
    (a, b) =>
      b.lineIds.length - a.lineIds.length ||
      rankPrice(b) - rankPrice(a) ||
      b.lastSupplied.localeCompare(a.lastSupplied) ||
      a.vendorName.localeCompare(b.vendorName),
  );
  return out.slice(0, limit);
}
