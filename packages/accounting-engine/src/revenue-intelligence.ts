import { contractPriceKey } from "./contract-compliance";
import { addDays, daysBetween } from "./documents";
import { D, type Dec } from "./money";

/**
 * Revenue intelligence (LEAK-001..015): money the business has earned, or could have earned, that
 * is not reaching the books. Each check here is a pure function over records the API reads; the
 * API also folds in findings from checks that already exist (unbilled revenue, project leakage,
 * vendor contract compliance, customer and project profitability).
 *
 * Every finding (LEAK-015) names the records it rests on and the assumptions behind its estimate,
 * and carries two amounts (LEAK-014): the amount affected, and the estimated recoverable value,
 * which is never more than the amount affected and is zero when nothing can be recovered from the
 * records alone.
 */

export const LEAK_CATEGORIES = [
  "UNBILLED_WORK",
  "MISSED_MILESTONE",
  "UNDERPRICED_CONTRACT",
  "DUPLICATE_DISCOUNT",
  "UNCOLLECTED_CHARGE",
  "EXPIRED_PRICING",
  "INCORRECT_RATE",
  "UNRECOVERED_EXPENSE",
  "SUPPLIER_OVERRUN",
  "LOW_MARGIN_CUSTOMER",
  "UNPROFITABLE_PROJECT",
  "RECOGNITION_MISMATCH",
] as const;
export type LeakCategory = (typeof LEAK_CATEGORIES)[number];

export const LEAK_CATEGORY_LABEL: Record<LeakCategory, string> = {
  UNBILLED_WORK: "Unbilled work",
  MISSED_MILESTONE: "Missed billing milestones",
  UNDERPRICED_CONTRACT: "Underpriced contracts",
  DUPLICATE_DISCOUNT: "Duplicate discounts",
  UNCOLLECTED_CHARGE: "Uncollected charges",
  EXPIRED_PRICING: "Expired pricing agreements",
  INCORRECT_RATE: "Incorrect invoice rates",
  UNRECOVERED_EXPENSE: "Unrecovered project expenses",
  SUPPLIER_OVERRUN: "Supplier cost overruns",
  LOW_MARGIN_CUSTOMER: "Low-margin customers",
  UNPROFITABLE_PROJECT: "Unprofitable projects",
  RECOGNITION_MISMATCH: "Revenue recognition inconsistencies",
};

export type LeakConfidence = "HIGH" | "MEDIUM" | "LOW";
export const LEAK_CONFIDENCE_LABEL: Record<LeakConfidence, string> = {
  HIGH: "Clear from the records",
  MEDIUM: "Likely",
  LOW: "Worth a look",
};

export type LeakSourceKind =
  | "INVOICE"
  | "CREDIT_NOTE"
  | "BILL"
  | "SALES_CONTRACT"
  | "VENDOR_CONTRACT"
  | "ORDER"
  | "PROJECT"
  | "CUSTOMER"
  | "SCHEDULE"
  | "ACCOUNT"
  | "PAYMENT";

/** A record a finding rests on (LEAK-015). */
export interface LeakSource {
  kind: LeakSourceKind;
  id: string;
  label: string;
  date?: string | null;
  amount?: string | null;
  /** Where the record is opened in the app, when its kind alone does not say (e.g. a milestone on an order). */
  path?: string | null;
}

export interface LeakFinding {
  category: LeakCategory;
  /** Stable key for reviews: the same leak gets the same key on every run. */
  key: string;
  title: string;
  detail: string;
  currency: string;
  /** The amount the leak touches. */
  affected: string;
  /** Estimated recoverable value: at most `affected`, zero when the records do not support one. */
  recoverable: string;
  confidence: LeakConfidence;
  sources: LeakSource[];
  assumptions: string[];
}

/** LEAK-015: what is wrong with a finding, so none is shown without its records and assumptions. */
export function leakFindingIssues(f: LeakFinding): string[] {
  const out: string[] = [];
  if (!f.sources.length) out.push("names no source record");
  if (f.sources.some((s) => !s.id || !s.label.trim()))
    out.push("has a source record without an id or label");
  if (!f.assumptions.length || f.assumptions.some((a) => !a.trim()))
    out.push("states no assumption");
  const affected = new D(f.affected);
  const recoverable = new D(f.recoverable);
  if (affected.isNeg()) out.push("has a negative amount affected");
  if (recoverable.isNeg()) out.push("has a negative recoverable value");
  if (recoverable.gt(affected)) out.push("recovers more than it affects");
  return out;
}

const money = (v: Dec, scale: number) =>
  v.toDecimalPlaces(scale, D.ROUND_HALF_UP).toFixed(scale);
const lesser = (a: Dec, b: Dec) => (a.lt(b) ? a : b);

/** The middle price of a list (the lower middle for an even count), or null when empty. */
export function medianPrice(prices: readonly string[]): Dec | null {
  if (!prices.length) return null;
  const sorted = prices.map((p) => new D(p)).sort((a, b) => a.cmp(b));
  return sorted[Math.floor((sorted.length - 1) / 2)]!;
}

// Invoice lines: the facts several checks share.

export interface PricedLine {
  documentId: string;
  number: string;
  contactId: string;
  customer: string;
  issueDate: string;
  currency: string;
  lineNo: number;
  description: string | null;
  hsnCode: string | null;
  quantity: string;
  unitPrice: string;
}

const keyOf = (l: { hsnCode?: string | null; description?: string | null }) =>
  contractPriceKey({
    hsnCode: l.hsnCode ?? null,
    description: l.description ?? null,
  });
const itemName = (l: {
  description?: string | null;
  hsnCode?: string | null;
}) => l.description?.trim() || (l.hsnCode ? `HSN/SAC ${l.hsnCode}` : "Item");

/** Market price per item key and currency: the median unit price charged on posted invoices. */
export function marketPrices(
  lines: readonly PricedLine[],
  opts: { excludeContactId?: string } = {},
): Map<string, { price: Dec; invoices: number }> {
  const by = new Map<string, string[]>();
  for (const l of lines) {
    if (opts.excludeContactId && l.contactId === opts.excludeContactId)
      continue;
    const k = keyOf(l);
    if (!k || new D(l.quantity).lte(0) || new D(l.unitPrice).lte(0)) continue;
    const id = `${l.currency}|${k}`;
    by.set(id, [...(by.get(id) ?? []), l.unitPrice]);
  }
  return new Map(
    [...by].map(([k, prices]) => [
      k,
      { price: medianPrice(prices)!, invoices: prices.length },
    ]),
  );
}

// LEAK-008: incorrect invoice rates.

export interface RateCheckOptions {
  /** A price this far below the customer's own last price counts (percent). */
  tolerancePercent: string;
  scale: number;
}

/**
 * Lines billed to a customer below the price the same customer paid for the same item on their
 * previous invoice. Prices only ever going down a little are left alone (the tolerance).
 */
export function incorrectRates(
  lines: readonly PricedLine[],
  opts: RateCheckOptions,
): LeakFinding[] {
  const out: LeakFinding[] = [];
  const sorted = [...lines].sort(
    (a, b) =>
      a.issueDate.localeCompare(b.issueDate) ||
      a.number.localeCompare(b.number) ||
      a.lineNo - b.lineNo,
  );
  const last = new Map<string, PricedLine>();
  const factor = new D(1).minus(new D(opts.tolerancePercent).div(100));
  for (const l of sorted) {
    const k = keyOf(l);
    if (!k || new D(l.quantity).lte(0)) continue;
    const id = `${l.contactId}|${l.currency}|${k}`;
    const prev = last.get(id);
    last.set(id, l);
    if (!prev || prev.documentId === l.documentId) continue;
    const was = new D(prev.unitPrice);
    const now = new D(l.unitPrice);
    if (!now.lt(was.times(factor))) continue;
    const gap = was.minus(now).times(l.quantity);
    const shown = money(gap, opts.scale);
    if (new D(shown).lte(0)) continue;
    out.push({
      category: "INCORRECT_RATE",
      key: `INCORRECT_RATE:${l.documentId}:${l.lineNo}`,
      title: `${l.number}: ${itemName(l)} billed below ${l.customer}'s last price`,
      detail: `Billed at ${money(now, opts.scale)} a unit; ${prev.number} on ${prev.issueDate} charged ${money(was, opts.scale)}.`,
      currency: l.currency,
      affected: shown,
      recoverable: shown,
      confidence: "MEDIUM",
      sources: [
        {
          kind: "INVOICE",
          id: l.documentId,
          label: l.number,
          date: l.issueDate,
          amount: money(now.times(l.quantity), opts.scale),
        },
        {
          kind: "INVOICE",
          id: prev.documentId,
          label: prev.number,
          date: prev.issueDate,
          amount: money(was.times(prev.quantity), opts.scale),
        },
      ],
      assumptions: [
        `The earlier price of ${money(was, opts.scale)} still applied: no price change was agreed with the customer.`,
        `A drop of more than ${opts.tolerancePercent}% is counted; smaller differences are treated as rounding or negotiated.`,
        "Recoverable by a supplementary invoice or debit note for the difference.",
      ],
    });
  }
  return out;
}

// LEAK-004: underpriced contracts. LEAK-007: expired pricing agreements.

export interface ContractFact {
  id: string;
  number: string;
  contactId: string;
  customer: string;
  status: string;
  currency: string;
  startDate: string;
  endDate: string | null;
  /** Billing periods a year (12 monthly, 4 quarterly, ...). */
  periodsPerYear: number;
  lines: {
    lineNo: number;
    description: string | null;
    hsnCode: string | null;
    quantity: string;
    unitPrice: string;
  }[];
}

export interface PricingCheckOptions {
  /** A contract price this far below the market price counts (percent). */
  gapPercent: string;
  /** At least this many other invoices must set the market price. */
  minInvoices: number;
  scale: number;
}

/**
 * Active contract lines priced below what other customers pay for the same item (the median on
 * their posted invoices). The recoverable value is a year of the gap at the contract's quantity.
 */
export function underpricedContracts(
  contracts: readonly ContractFact[],
  lines: readonly PricedLine[],
  opts: PricingCheckOptions,
): LeakFinding[] {
  const out: LeakFinding[] = [];
  for (const c of contracts) {
    if (c.status !== "ACTIVE") continue;
    const market = marketPrices(lines, { excludeContactId: c.contactId });
    for (const l of c.lines) {
      const k = keyOf(l);
      const m = k ? market.get(`${c.currency}|${k}`) : undefined;
      if (!m || m.invoices < opts.minInvoices) continue;
      const price = new D(l.unitPrice);
      const floor = m.price.times(
        new D(1).minus(new D(opts.gapPercent).div(100)),
      );
      if (!price.lt(floor)) continue;
      const yearly = m.price
        .minus(price)
        .times(l.quantity)
        .times(c.periodsPerYear);
      const shown = money(yearly, opts.scale);
      if (new D(shown).lte(0)) continue;
      out.push({
        category: "UNDERPRICED_CONTRACT",
        key: `UNDERPRICED_CONTRACT:${c.id}:${l.lineNo}`,
        title: `${c.number} (${c.customer}): ${itemName(l)} below the usual price`,
        detail: `The contract charges ${money(price, opts.scale)} a unit; other customers paid a median of ${money(m.price, opts.scale)} on ${m.invoices} invoices.`,
        currency: c.currency,
        affected: shown,
        recoverable: shown,
        confidence: "LOW",
        sources: [
          {
            kind: "SALES_CONTRACT",
            id: c.id,
            label: c.number,
            date: c.startDate,
            amount: money(price.times(l.quantity), opts.scale),
          },
        ],
        assumptions: [
          `The median price other customers paid in the period looked at (${money(m.price, opts.scale)}) is what this customer could pay.`,
          `A year of billing at the contract's quantity (${new D(l.quantity).toFixed()} × ${c.periodsPerYear} periods).`,
          "Recoverable only from the next renewal or a price review the contract allows.",
        ],
      });
    }
  }
  return out;
}

/**
 * Invoices raised after a pricing agreement ended that still charge the agreed price, where other
 * customers pay more. The agreed price should have stopped with the agreement.
 */
export function expiredPricing(
  contracts: readonly ContractFact[],
  lines: readonly PricedLine[],
  opts: PricingCheckOptions,
): LeakFinding[] {
  const out: LeakFinding[] = [];
  for (const c of contracts) {
    if (!c.endDate) continue;
    const market = marketPrices(lines, { excludeContactId: c.contactId });
    const agreed = new Map(
      c.lines.flatMap((l) => {
        const k = keyOf(l);
        return k ? [[k, l] as const] : [];
      }),
    );
    for (const l of lines) {
      if (
        l.contactId !== c.contactId ||
        l.currency !== c.currency ||
        l.issueDate <= c.endDate
      )
        continue;
      const k = keyOf(l);
      const a = k ? agreed.get(k) : undefined;
      const m = k ? market.get(`${c.currency}|${k}`) : undefined;
      if (!a || !m || m.invoices < opts.minInvoices) continue;
      const price = new D(l.unitPrice);
      if (price.gt(a.unitPrice) || !price.lt(m.price)) continue;
      const gap = m.price.minus(price).times(l.quantity);
      const shown = money(gap, opts.scale);
      if (new D(shown).lte(0)) continue;
      out.push({
        category: "EXPIRED_PRICING",
        key: `EXPIRED_PRICING:${l.documentId}:${l.lineNo}`,
        title: `${l.number}: ${c.customer} still on the price agreed in ${c.number}`,
        detail: `${c.number} ended on ${c.endDate}; ${l.number} on ${l.issueDate} still charges ${money(price, opts.scale)} against a usual ${money(m.price, opts.scale)}.`,
        currency: l.currency,
        affected: shown,
        recoverable: shown,
        confidence: "MEDIUM",
        sources: [
          {
            kind: "SALES_CONTRACT",
            id: c.id,
            label: c.number,
            date: c.endDate,
            amount: money(new D(a.unitPrice).times(a.quantity), opts.scale),
          },
          {
            kind: "INVOICE",
            id: l.documentId,
            label: l.number,
            date: l.issueDate,
            amount: money(price.times(l.quantity), opts.scale),
          },
        ],
        assumptions: [
          `The agreed price stopped when ${c.number} ended; no new agreement keeps it.`,
          `The usual price is the median other customers paid (${m.invoices} invoices).`,
          "Recoverable by a supplementary invoice if the customer accepts; otherwise reprice from the next invoice.",
        ],
      });
    }
  }
  return out;
}

// LEAK-005: duplicate discounts.

export interface DiscountDocument {
  id: string;
  number: string;
  kind: "INVOICE" | "CREDIT_NOTE";
  contactId: string;
  customer: string;
  issueDate: string;
  currency: string;
  lines: { lineNo: number; description: string | null; netAmount: string }[];
  /** Credit notes: the invoices they were applied to. */
  appliedTo?: { invoiceId: string; amount: string }[];
}

const DISCOUNT_WORDS = /\b(discount|rebate|promo|promotion|coupon|loyalty)\b/i;
const isDiscountLine = (l: { description: string | null; netAmount: string }) =>
  new D(l.netAmount).isNeg() || DISCOUNT_WORDS.test(l.description ?? "");
const discountLabel = (d: string | null) =>
  (d ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/**
 * The same discount given twice: an invoice with two discount lines of the same name or amount,
 * or a credit note for a discount applied to an invoice that already carried one.
 */
export function duplicateDiscounts(
  docs: readonly DiscountDocument[],
  scale: number,
): LeakFinding[] {
  const out: LeakFinding[] = [];
  const invoices = new Map(
    docs.filter((d) => d.kind === "INVOICE").map((d) => [d.id, d]),
  );
  for (const inv of invoices.values()) {
    const seen = new Map<string, { lineNo: number; amount: Dec }>();
    for (const l of inv.lines) {
      const amount = new D(l.netAmount);
      if (!amount.isNeg()) continue;
      const byName = discountLabel(l.description);
      const keys = [
        byName ? `name:${byName}` : null,
        `amount:${amount.abs().toFixed()}`,
      ].filter((k): k is string => !!k);
      const first = keys.map((k) => seen.get(k)).find((x) => x);
      if (first) {
        const shown = money(amount.abs(), scale);
        out.push({
          category: "DUPLICATE_DISCOUNT",
          key: `DUPLICATE_DISCOUNT:${inv.id}:${l.lineNo}`,
          title: `${inv.number}: discount given twice`,
          detail: `Line ${l.lineNo} (${l.description?.trim() || "no description"}) repeats the discount on line ${first.lineNo}.`,
          currency: inv.currency,
          affected: shown,
          recoverable: shown,
          confidence: "HIGH",
          sources: [
            {
              kind: "INVOICE",
              id: inv.id,
              label: inv.number,
              date: inv.issueDate,
              amount: shown,
            },
          ],
          assumptions: [
            "Only one discount was agreed for this sale; two lines with the same name or amount are the same discount entered twice.",
            "Recoverable by a supplementary invoice or by correcting the invoice if it is not yet paid.",
          ],
        });
      } else for (const k of keys) seen.set(k, { lineNo: l.lineNo, amount });
    }
  }
  for (const cn of docs.filter((d) => d.kind === "CREDIT_NOTE")) {
    if (!cn.lines.some((l) => DISCOUNT_WORDS.test(l.description ?? "")))
      continue;
    for (const a of cn.appliedTo ?? []) {
      const inv = invoices.get(a.invoiceId);
      if (!inv || !inv.lines.some(isDiscountLine)) continue;
      const given = inv.lines
        .filter(isDiscountLine)
        .reduce((s, l) => s.plus(new D(l.netAmount).abs()), new D(0));
      const amount = lesser(new D(a.amount), given);
      const shown = money(amount, scale);
      if (new D(shown).lte(0)) continue;
      out.push({
        category: "DUPLICATE_DISCOUNT",
        key: `DUPLICATE_DISCOUNT:${cn.id}:${inv.id}`,
        title: `${cn.number}: a discount credit on ${inv.number}, which already had a discount`,
        detail: `${inv.number} gave ${money(given, scale)} of discount on the invoice, and ${cn.number} credited ${money(new D(a.amount), scale)} more as a discount.`,
        currency: cn.currency,
        affected: shown,
        recoverable: shown,
        confidence: "MEDIUM",
        sources: [
          {
            kind: "INVOICE",
            id: inv.id,
            label: inv.number,
            date: inv.issueDate,
            amount: money(given, scale),
          },
          {
            kind: "CREDIT_NOTE",
            id: cn.id,
            label: cn.number,
            date: cn.issueDate,
            amount: money(new D(a.amount), scale),
          },
        ],
        assumptions: [
          "The credit note gives the same discount the invoice already gave, not a second one that was agreed.",
          "At most the smaller of the two is counted.",
        ],
      });
    }
  }
  return out;
}

// LEAK-006: uncollected charges (short payments left open).

export interface ShortPaidInvoice {
  id: string;
  number: string;
  customer: string;
  issueDate: string;
  currency: string;
  total: string;
  /** Applied by payments and credits, not write-offs. */
  paid: string;
  /** Still open. */
  open: string;
  lastPaymentDate: string | null;
  lastPaymentId: string | null;
}

/**
 * Invoices the customer paid in part, with the rest left open long after the last payment: a
 * deduction the customer took (bank charges, a disputed item, a withheld amount) that nobody
 * chased or settled.
 */
export function uncollectedCharges(
  invoices: readonly ShortPaidInvoice[],
  opts: { asOf: string; quietDays: number; scale: number },
): LeakFinding[] {
  const out: LeakFinding[] = [];
  for (const i of invoices) {
    const paid = new D(i.paid);
    const open = new D(i.open);
    if (!paid.gt(0) || !open.gt(0) || !i.lastPaymentDate) continue;
    const quiet = daysBetween(i.lastPaymentDate, opts.asOf);
    if (quiet < opts.quietDays) continue;
    const shown = money(open, opts.scale);
    const share = open.div(i.total).times(100).toDecimalPlaces(1);
    out.push({
      category: "UNCOLLECTED_CHARGE",
      key: `UNCOLLECTED_CHARGE:${i.id}`,
      title: `${i.number}: ${shown} left unpaid after a part payment`,
      detail: `${i.customer} paid ${money(paid, opts.scale)} of ${money(new D(i.total), opts.scale)}; the remaining ${share.toFixed()}% has been open ${quiet} days since the last payment.`,
      currency: i.currency,
      affected: shown,
      recoverable: shown,
      confidence: share.lte(5) ? "MEDIUM" : "LOW",
      sources: [
        {
          kind: "INVOICE",
          id: i.id,
          label: i.number,
          date: i.issueDate,
          amount: money(new D(i.total), opts.scale),
        },
        ...(i.lastPaymentId
          ? [
              {
                kind: "PAYMENT" as const,
                id: i.lastPaymentId,
                label: "Last payment",
                date: i.lastPaymentDate,
                amount: null,
              },
            ]
          : []),
      ],
      assumptions: [
        "The customer deducted the difference rather than paying it later; the full invoice amount is owed.",
        `Counted once nothing has been received for ${opts.quietDays} days.`,
        "Recoverable by asking for the balance, or settled by a credit note if the deduction was agreed.",
      ],
    });
  }
  return out;
}

// LEAK-009: unrecovered project expenses.

export interface ProjectCostLine {
  billId: string;
  billNumber: string;
  vendor: string;
  date: string;
  currency: string;
  projectId: string;
  project: string;
  /** Functional-currency net amount of the line. */
  amount: string;
}

/**
 * Costs bought for a project billed by time or at cost that have not been followed by any invoice
 * to the project since they were incurred, once older than the grace period.
 */
export function unrecoveredExpenses(
  costs: readonly ProjectCostLine[],
  lastInvoiced: ReadonlyMap<string, string>,
  opts: { asOf: string; graceDays: number; scale: number },
): LeakFinding[] {
  const out: LeakFinding[] = [];
  const by = new Map<string, ProjectCostLine[]>();
  for (const c of costs) {
    if (daysBetween(c.date, opts.asOf) <= opts.graceDays) continue;
    const last = lastInvoiced.get(c.projectId);
    if (last && last >= c.date) continue;
    by.set(c.projectId, [...(by.get(c.projectId) ?? []), c]);
  }
  for (const [projectId, list] of by) {
    const total = list.reduce((s, c) => s.plus(c.amount), new D(0));
    const shown = money(total, opts.scale);
    if (new D(shown).lte(0)) continue;
    const first = list.map((c) => c.date).sort()[0]!;
    const last = lastInvoiced.get(projectId);
    const bills = [...new Map(list.map((c) => [c.billId, c])).values()];
    out.push({
      category: "UNRECOVERED_EXPENSE",
      key: `UNRECOVERED_EXPENSE:${projectId}:${first}`,
      title: `${list[0]!.project}: ${shown} of costs not billed on`,
      detail: `${bills.length} bill${bills.length === 1 ? "" : "s"} since ${first} charged to the project, ${last ? `and the last invoice to it was on ${last}` : "and it has never been invoiced"}.`,
      currency: list[0]!.currency,
      affected: shown,
      recoverable: shown,
      confidence: "MEDIUM",
      sources: [
        { kind: "PROJECT", id: projectId, label: list[0]!.project },
        ...bills.slice(0, 20).map((b) => ({
          kind: "BILL" as const,
          id: b.billId,
          label: `${b.billNumber} (${b.vendor})`,
          date: b.date,
          amount: money(
            list
              .filter((c) => c.billId === b.billId)
              .reduce((s, c) => s.plus(c.amount), new D(0)),
            opts.scale,
          ),
        })),
      ],
      assumptions: [
        "The project is billed to the customer by time or at cost, so its purchases are passed on at cost (no mark-up counted).",
        `Costs older than ${opts.graceDays} days with no invoice to the project since are counted.`,
      ],
    });
  }
  return out;
}

// LEAK-011: low-margin customers.

export interface CustomerMargin {
  contactId: string;
  name: string;
  revenue: string;
  cost: string;
  /** Revenue of the last twelve months. */
  trailingRevenue: string;
}

/**
 * Customers whose gross margin (revenue less the costs of their projects) is below the target.
 * The recoverable value is a year of the price rise that would bring them to the target.
 */
export function lowMarginCustomers(
  rows: readonly CustomerMargin[],
  opts: { targetPercent: string; currency: string; scale: number },
): LeakFinding[] {
  const target = new D(opts.targetPercent).div(100);
  const out: LeakFinding[] = [];
  for (const r of rows) {
    const revenue = new D(r.revenue);
    const cost = new D(r.cost);
    if (!revenue.gt(0) || !cost.gt(0)) continue;
    const margin = revenue.minus(cost).div(revenue);
    if (!margin.lt(target)) continue;
    const shortfall = revenue.times(target).minus(revenue.minus(cost));
    const yearly = new D(r.trailingRevenue).times(target.minus(margin));
    const affected = money(shortfall, opts.scale);
    const recoverable = money(
      lesser(yearly.gt(0) ? yearly : new D(0), shortfall),
      opts.scale,
    );
    out.push({
      category: "LOW_MARGIN_CUSTOMER",
      key: `LOW_MARGIN_CUSTOMER:${r.contactId}`,
      title: `${r.name}: ${margin.times(100).toDecimalPlaces(1).toFixed()}% gross margin`,
      detail: `Revenue ${money(revenue, opts.scale)} against direct costs ${money(cost, opts.scale)}; at ${opts.targetPercent}% the profit would be ${affected} higher.`,
      currency: opts.currency,
      affected,
      recoverable,
      confidence: "LOW",
      sources: [
        {
          kind: "CUSTOMER",
          id: r.contactId,
          label: r.name,
          amount: money(revenue, opts.scale),
        },
      ],
      assumptions: [
        "Direct costs are the expenses posted to the customer's projects; costs not tagged to a project are not counted.",
        `The target gross margin is ${opts.targetPercent}%.`,
        "Recoverable is a year of the price rise needed to reach the target on the last twelve months' revenue, and only if the customer accepts it.",
      ],
    });
  }
  return out;
}

// LEAK-012: unprofitable projects.

export interface ProjectResult {
  sheetId: string;
  projectId: string;
  name: string;
  kind: string;
  status: string;
  revenue: string;
  cost: string;
}

/**
 * Projects whose costs are above their revenue. Projects billed by time or at cost can usually bill
 * the gap; a fixed-price contract cannot, so nothing is counted as recoverable for those.
 */
export function unprofitableProjects(
  rows: readonly ProjectResult[],
  opts: { currency: string; scale: number },
): LeakFinding[] {
  const out: LeakFinding[] = [];
  for (const p of rows) {
    const loss = new D(p.cost).minus(p.revenue);
    if (!loss.gt(0) || !new D(p.cost).gt(0)) continue;
    const affected = money(loss, opts.scale);
    const fixed = p.kind === "CONTRACT";
    out.push({
      category: "UNPROFITABLE_PROJECT",
      key: `UNPROFITABLE_PROJECT:${p.sheetId}`,
      title: `${p.name}: costs ${affected} above revenue`,
      detail: `Revenue ${money(new D(p.revenue), opts.scale)} against costs ${money(new D(p.cost), opts.scale)} so far.`,
      currency: opts.currency,
      affected,
      recoverable: fixed ? money(new D(0), opts.scale) : affected,
      confidence: fixed ? "LOW" : "MEDIUM",
      sources: [
        { kind: "PROJECT", id: p.sheetId, label: p.name, amount: affected },
      ],
      assumptions: fixed
        ? [
            "A fixed-price contract: the loss cannot be billed unless the customer agrees a change order, so nothing is counted as recoverable.",
            "Revenue and costs are what is posted to the project so far; work still to bill is not counted.",
          ]
        : [
            "The project is billed by time or at cost, so costs above revenue are work not yet billed.",
            "Revenue and costs are what is posted to the project so far.",
          ],
    });
  }
  return out;
}

// LEAK-013: revenue recognition inconsistencies.

export interface RecognitionLine {
  documentId: string;
  invoice: string;
  invoiceStatus: string;
  issueDate: string;
  lineNo: number;
  scheduleId: string;
  scheduleRef: string;
  scheduleStatus: string;
  deferred: string;
}

export interface PeriodRevenueLine {
  documentId: string;
  invoice: string;
  issueDate: string;
  currency: string;
  lineNo: number;
  description: string | null;
  /** Functional-currency net. */
  net: string;
}

const PERIOD_WORDS =
  /\b(annual|yearly|per year|per annum|12[- ]months?|twelve months|subscription|retainer|amc|maintenance contract|support contract|licen[cs]e (for|term))\b/i;

export function recognitionMismatches(input: {
  currency: string;
  scale: number;
  /** Lines with a recognition schedule. */
  scheduled: readonly RecognitionLine[];
  /** Posted invoice lines to revenue without a schedule. */
  unscheduled: readonly PeriodRevenueLine[];
  /** The deferred revenue account and its balance in the ledger (credit positive), if chosen. */
  deferredAccount: { id: string; label: string; balance: string } | null;
}): LeakFinding[] {
  const s = input.scale;
  const out: LeakFinding[] = [];
  for (const l of input.scheduled) {
    if (
      l.invoiceStatus !== "VOIDED" ||
      l.scheduleStatus !== "ACTIVE" ||
      !new D(l.deferred).gt(0)
    )
      continue;
    const shown = money(new D(l.deferred), s);
    out.push({
      category: "RECOGNITION_MISMATCH",
      key: `RECOGNITION_MISMATCH:void:${l.scheduleId}`,
      title: `${l.scheduleRef} still releasing revenue for voided ${l.invoice}`,
      detail: `${l.invoice} was voided, but its schedule is active with ${shown} still to release.`,
      currency: input.currency,
      affected: shown,
      recoverable: money(new D(0), s),
      confidence: "HIGH",
      sources: [
        {
          kind: "INVOICE",
          id: l.documentId,
          label: l.invoice,
          date: l.issueDate,
        },
        {
          kind: "SCHEDULE",
          id: l.scheduleId,
          label: l.scheduleRef,
          amount: shown,
        },
      ],
      assumptions: [
        "A voided invoice earns no revenue, so its schedule should have ended with it.",
        "A reporting error, not cash: nothing to recover, but revenue is overstated until it is fixed.",
      ],
    });
  }
  if (input.deferredAccount) {
    const open = input.scheduled
      .filter((l) => l.scheduleStatus === "ACTIVE")
      .reduce((t, l) => t.plus(l.deferred), new D(0));
    const gap = new D(input.deferredAccount.balance).minus(open);
    if (!new D(money(gap.abs(), s)).isZero()) {
      const shown = money(gap.abs(), s);
      out.push({
        category: "RECOGNITION_MISMATCH",
        key: `RECOGNITION_MISMATCH:balance:${input.deferredAccount.id}`,
        title: `${input.deferredAccount.label} differs from the open schedules by ${shown}`,
        detail: `The ledger shows ${money(new D(input.deferredAccount.balance), s)} deferred; the open schedules add up to ${money(open, s)}.`,
        currency: input.currency,
        affected: shown,
        recoverable: money(gap.gt(0) ? gap : new D(0), s),
        confidence: "MEDIUM",
        sources: [
          {
            kind: "ACCOUNT",
            id: input.deferredAccount.id,
            label: input.deferredAccount.label,
            amount: money(new D(input.deferredAccount.balance), s),
          },
        ],
        assumptions: [
          "Every amount in the deferred revenue account belongs to an open schedule; manual journals to it are the usual cause of a difference.",
          "Where the ledger holds more than the schedules, that much revenue has been earned but not released; where it holds less, revenue was released twice.",
        ],
      });
    }
  }
  for (const l of input.unscheduled) {
    if (!PERIOD_WORDS.test(l.description ?? "") || !new D(l.net).gt(0))
      continue;
    const shown = money(new D(l.net), s);
    out.push({
      category: "RECOGNITION_MISMATCH",
      key: `RECOGNITION_MISMATCH:upfront:${l.documentId}:${l.lineNo}`,
      title: `${l.invoice}: "${(l.description ?? "").trim()}" taken to revenue at once`,
      detail: `The line reads like a service over a period, but it has no recognition schedule, so all of it counted as revenue on ${l.issueDate}.`,
      currency: input.currency,
      affected: shown,
      recoverable: money(new D(0), s),
      confidence: "LOW",
      sources: [
        {
          kind: "INVOICE",
          id: l.documentId,
          label: l.invoice,
          date: l.issueDate,
          amount: shown,
        },
      ],
      assumptions: [
        "The words on the line (annual, subscription, maintenance, licence term...) mean the service is delivered over time.",
        "A timing difference, not lost money: nothing to recover, but revenue is early until it is spread.",
      ],
    });
  }
  return out;
}

// LEAK-001 / LEAK-014: the report.

export interface LeakTotals {
  currency: string;
  affected: string;
  recoverable: string;
  count: number;
  byCategory: Partial<
    Record<
      LeakCategory,
      { count: number; affected: string; recoverable: string }
    >
  >;
}

/** Totals per currency, by category. */
export function leakTotals(
  findings: readonly LeakFinding[],
  scaleOf: (currency: string) => number,
): LeakTotals[] {
  const by = new Map<string, LeakFinding[]>();
  for (const f of findings)
    by.set(f.currency, [...(by.get(f.currency) ?? []), f]);
  return [...by]
    .map(([currency, list]) => {
      const s = scaleOf(currency);
      const sum = (xs: readonly LeakFinding[], k: "affected" | "recoverable") =>
        xs.reduce((t, f) => t.plus(f[k]), new D(0)).toFixed(s);
      const byCategory: LeakTotals["byCategory"] = {};
      for (const c of LEAK_CATEGORIES) {
        const xs = list.filter((f) => f.category === c);
        if (xs.length)
          byCategory[c] = {
            count: xs.length,
            affected: sum(xs, "affected"),
            recoverable: sum(xs, "recoverable"),
          };
      }
      return {
        currency,
        affected: sum(list, "affected"),
        recoverable: sum(list, "recoverable"),
        count: list.length,
        byCategory,
      };
    })
    .sort(
      (a, b) =>
        new D(b.recoverable).cmp(a.recoverable) ||
        a.currency.localeCompare(b.currency),
    );
}

export type LeakReviewAction = "DISMISS" | "RECOVERED" | "REOPEN";

/** Whether a reviewed finding stays closed: reviewed, and its amount has not grown since. */
export function leakStillClosed(
  f: Pick<LeakFinding, "affected">,
  review: { action: LeakReviewAction; affected: string } | null,
): boolean {
  if (!review || review.action === "REOPEN") return false;
  return new D(f.affected).lte(review.affected);
}

/** Order findings: recoverable value, then amount affected, then key, so a run is repeatable. */
export function sortLeaks(findings: LeakFinding[]): LeakFinding[] {
  return findings.sort(
    (a, b) =>
      new D(b.recoverable).cmp(a.recoverable) ||
      new D(b.affected).cmp(a.affected) ||
      a.key.localeCompare(b.key),
  );
}

/** The date a quiet period started: `days` before `asOf`. */
export const leakSince = (asOf: string, days: number) => addDays(asOf, -days);
