import { D, type Dec } from "./money";

/**
 * Purchase requisitions, requests for quotation and quotation comparison (PROC-001..005).
 *
 * A requisition is someone asking to buy: lines with a quantity and an estimated unit price,
 * needed by a date. Someone else approves it (never the person who asked). Once approved, quotes
 * are requested from vendors and recorded as they come back; the comparison ranks them so the
 * buyer can award one, which becomes a draft purchase order.
 */
export const REQUISITION_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "REJECTED",
  "ORDERED",
  "CANCELLED",
] as const;
export type RequisitionStatus = (typeof REQUISITION_STATUSES)[number];
export type RequisitionAction =
  | "EDIT"
  | "SUBMIT"
  | "DECIDE"
  | "REQUEST_QUOTES"
  | "RECORD_QUOTE"
  | "AWARD"
  | "CANCEL";

const ALLOWED: Record<RequisitionAction, readonly RequisitionStatus[]> = {
  EDIT: ["DRAFT"],
  SUBMIT: ["DRAFT"],
  DECIDE: ["SUBMITTED"],
  REQUEST_QUOTES: ["APPROVED"],
  RECORD_QUOTE: ["APPROVED"],
  AWARD: ["APPROVED"],
  CANCEL: ["DRAFT", "SUBMITTED", "APPROVED"],
};
const STATUS_WORDS: Record<RequisitionStatus, string> = {
  DRAFT: "a draft",
  SUBMITTED: "waiting for approval",
  APPROVED: "approved",
  REJECTED: "rejected",
  ORDERED: "already ordered",
  CANCELLED: "cancelled",
};

/** Why the action cannot be taken in this status, or null when it can. */
export function requisitionRefusal(
  status: RequisitionStatus,
  action: RequisitionAction,
): string | null {
  return ALLOWED[action].includes(status)
    ? null
    : `This requisition is ${STATUS_WORDS[status]}`;
}

export interface RequisitionLineInput {
  description: string;
  quantity: string;
  unit?: string | null;
  estimatedUnitPrice: string;
  accountId: string;
}

const AMOUNT = /^\d{1,12}(\.\d{1,6})?$/;
const QTY = /^\d{1,9}(\.\d{1,3})?$/;

/** Problems with a requisition's content; empty when it can be saved. */
export function requisitionIssues(
  r: {
    title: string;
    neededBy: string;
    lines: readonly RequisitionLineInput[];
  },
  today: string,
): string[] {
  const issues: string[] = [];
  if (!r.title?.trim()) issues.push("Say what is being bought");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.neededBy ?? ""))
    issues.push("Give the date it is needed by");
  else if (r.neededBy < today)
    issues.push("The date it is needed by has passed");
  if (!r.lines?.length) issues.push("Add at least one line");
  if ((r.lines?.length ?? 0) > 100) issues.push("Keep it to 100 lines");
  (r.lines ?? []).forEach((l, i) => {
    const n = `Line ${i + 1}`;
    if (!l.description?.trim())
      issues.push(`${n}: describe the item or service`);
    if (!QTY.test(l.quantity?.trim() ?? "") || new D(l.quantity).isZero())
      issues.push(`${n}: give a quantity above zero, up to three decimals`);
    if (!AMOUNT.test(l.estimatedUnitPrice?.trim() ?? ""))
      issues.push(`${n}: give an estimated unit price like 250.00`);
    if (!l.accountId)
      issues.push(`${n}: choose the account it will be charged to`);
  });
  return issues;
}

/** The estimated cost of each line and in all. */
export function requisitionEstimate(
  lines: readonly Pick<
    RequisitionLineInput,
    "quantity" | "estimatedUnitPrice"
  >[],
  scale: number,
): { lines: Dec[]; total: Dec } {
  const each = lines.map((l) =>
    new D(l.quantity).times(l.estimatedUnitPrice).toDecimalPlaces(scale),
  );
  return { lines: each, total: each.reduce((s, x) => s.plus(x), new D(0)) };
}

/** The person who asked cannot approve or reject their own requisition. */
export function requisitionDeciderIssue(
  requesterId: string,
  deciderId: string,
): string | null {
  return requesterId === deciderId
    ? "Someone other than the person who asked must approve or reject it"
    : null;
}

export interface QuoteForComparison {
  id: string;
  vendorId: string;
  vendorName: string;
  receivedOn: string;
  validUntil: string;
  leadTimeDays: number;
  /** Unit prices by requisition line id; a line left out was not quoted. */
  prices: Readonly<Record<string, string>>;
}

export interface ComparedQuote {
  id: string;
  vendorId: string;
  vendorName: string;
  total: string;
  /** Requisition lines the vendor did not price. */
  missingLines: string[];
  complete: boolean;
  expired: boolean;
  leadTimeDays: number;
  /** Arrives by the needed-by date when ordered today. */
  onTime: boolean;
  /** Against the requisition's estimate: positive is dearer. */
  versusEstimatePercent: string | null;
  rank: number;
}

export interface QuoteComparison {
  quotes: ComparedQuote[];
  /** The cheapest valid price for each line, and who offered it. */
  bestByLine: { lineId: string; unitPrice: string; vendorName: string }[];
  recommendedId: string | null;
  reasons: string[];
}

const addDays = (iso: string, days: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);

/**
 * Ranks the quotes for a requisition: complete and still valid quotes first, then those that
 * arrive in time, then the lowest total, then the shortest lead time. The first is recommended
 * only when it is complete and valid; the reasons say why, in words.
 */
export function compareQuotations(
  lines: readonly { id: string; quantity: string }[],
  estimate: string,
  neededBy: string,
  quotes: readonly QuoteForComparison[],
  today: string,
  scale: number,
): QuoteComparison {
  const compared = quotes.map((q) => {
    const missingLines = lines
      .filter((l) => q.prices[l.id] == null)
      .map((l) => l.id);
    const total = lines.reduce(
      (s, l) =>
        q.prices[l.id] == null
          ? s
          : s.plus(
              new D(q.prices[l.id]).times(l.quantity).toDecimalPlaces(scale),
            ),
      new D(0),
    );
    const est = new D(estimate);
    return {
      id: q.id,
      vendorId: q.vendorId,
      vendorName: q.vendorName,
      total: total.toFixed(scale),
      missingLines,
      complete: missingLines.length === 0,
      expired: q.validUntil < today,
      leadTimeDays: q.leadTimeDays,
      onTime: addDays(today, q.leadTimeDays) <= neededBy,
      versusEstimatePercent:
        missingLines.length === 0 && est.gt(0)
          ? total.minus(est).dividedBy(est).times(100).toFixed(1)
          : null,
      rank: 0,
    };
  });
  const score = (c: (typeof compared)[number]) => [
    c.complete && !c.expired ? 0 : 1,
    c.onTime ? 0 : 1,
  ];
  compared.sort((a, b) => {
    const [x1, y1] = score(a);
    const [x2, y2] = score(b);
    return (
      x1 - x2 ||
      y1 - y2 ||
      new D(a.total).comparedTo(b.total) ||
      a.leadTimeDays - b.leadTimeDays ||
      a.vendorName.localeCompare(b.vendorName)
    );
  });
  compared.forEach((c, i) => (c.rank = i + 1));

  const bestByLine = lines.flatMap((l) => {
    const offers = quotes
      .filter((q) => q.prices[l.id] != null && q.validUntil >= today)
      .sort((a, b) => new D(a.prices[l.id]).comparedTo(b.prices[l.id]));
    return offers.length
      ? [
          {
            lineId: l.id,
            unitPrice: new D(offers[0].prices[l.id]).toFixed(),
            vendorName: offers[0].vendorName,
          },
        ]
      : [];
  });

  const top = compared[0];
  const reasons: string[] = [];
  let recommendedId: string | null = null;
  if (!top) reasons.push("No quotes recorded yet");
  else if (!top.complete || top.expired)
    reasons.push(
      "No quote prices every line and is still valid: ask for complete or renewed quotes",
    );
  else {
    recommendedId = top.id;
    const others = compared.filter(
      (c) => c.id !== top.id && c.complete && !c.expired,
    );
    reasons.push(
      others.length
        ? `${top.vendorName} is the lowest complete, valid quote${top.onTime ? " that arrives in time" : ""}`
        : `${top.vendorName} is the only complete, valid quote`,
    );
    if (!top.onTime)
      reasons.push(
        `It takes ${top.leadTimeDays} days, so it arrives after the date needed`,
      );
    const next = others[0];
    if (next)
      reasons.push(
        `${new D(next.total).minus(top.total).toFixed(scale)} less than ${next.vendorName}`,
      );
    if (top.versusEstimatePercent && new D(top.versusEstimatePercent).gt(10))
      reasons.push(
        `${top.versusEstimatePercent}% above the estimate: check the budget before ordering`,
      );
    if (quotes.length < 3)
      reasons.push(
        `Only ${quotes.length} ${quotes.length === 1 ? "quote" : "quotes"}: three are usual for a fair comparison`,
      );
  }
  return { quotes: compared, bestByLine, recommendedId, reasons };
}
