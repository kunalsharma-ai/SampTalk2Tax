import { D, type Dec } from "./money";

/**
 * Project purchasing, cash flow and closure (PROJ-005, PROJ-006, PROJ-011, PROJ-012, PROJ-019):
 * the share of an invoice or bill that belongs to a project, contractor costs by vendor, the
 * project's cash in and out by month (actual and expected), and the checks before a project is
 * closed.
 */

// The project's share of a document (PROJ-006/012)

export interface ProjectDocumentLine {
  projectId: string | null;
  netAmount: string;
  taxAmount: string;
}

/**
 * The part of a document that belongs to a project: its tagged lines with their tax, and that as a
 * share of all lines. Payments against the document are split by the same share.
 */
export function projectShare(
  lines: readonly ProjectDocumentLine[],
  projectId: string,
): { projectGross: Dec; gross: Dec; share: Dec } {
  let projectGross = new D(0);
  let gross = new D(0);
  for (const l of lines) {
    const g = new D(l.netAmount).plus(l.taxAmount);
    gross = gross.plus(g);
    if (l.projectId === projectId) projectGross = projectGross.plus(g);
  }
  return {
    projectGross,
    gross,
    share: gross.isZero() ? new D(0) : projectGross.div(gross),
  };
}

// Contractor costs (PROJ-011)

export interface ContractorBill {
  vendorId: string;
  vendorName: string;
  /** The project's part of the bill that is subcontracted work. */
  amount: string;
  /** Paid of that part. */
  paid: string;
}

export interface ContractorTotal {
  vendorId: string;
  vendorName: string;
  bills: number;
  amount: Dec;
  paid: Dec;
  outstanding: Dec;
}

/** Subcontracted work on the project by contractor, the largest first. */
export function contractorCosts(
  bills: readonly ContractorBill[],
): ContractorTotal[] {
  const by = new Map<string, ContractorTotal>();
  for (const b of bills) {
    const t = by.get(b.vendorId) ?? {
      vendorId: b.vendorId,
      vendorName: b.vendorName,
      bills: 0,
      amount: new D(0),
      paid: new D(0),
      outstanding: new D(0),
    };
    t.bills += 1;
    t.amount = t.amount.plus(b.amount);
    t.paid = t.paid.plus(b.paid);
    t.outstanding = t.amount.minus(t.paid);
    by.set(b.vendorId, t);
  }
  return [...by.values()].sort(
    (a, b) =>
      b.amount.comparedTo(a.amount) || a.vendorName.localeCompare(b.vendorName),
  );
}

// Project cash flow (PROJ-012)

export type CashDirection = "IN" | "OUT";
export type ExpectedCashSource =
  | "INVOICE"
  | "BILL"
  | "MILESTONE"
  | "PURCHASE_ORDER";

export interface ProjectCashEvent {
  date: string;
  direction: CashDirection;
  amount: string;
}

export interface ExpectedProjectCash extends ProjectCashEvent {
  source: ExpectedCashSource;
}

export interface ProjectCashMonth {
  month: string;
  received: Dec;
  paid: Dec;
  expectedIn: Dec;
  expectedOut: Dec;
  net: Dec;
  /** Cash in less cash out since the project's first movement, actual then expected. */
  cumulative: Dec;
}

export interface ProjectCashFlow {
  months: ProjectCashMonth[];
  received: Dec;
  paid: Dec;
  expectedIn: Dec;
  expectedOut: Dec;
  /** Actual cash position of the project: received less paid. */
  position: Dec;
  /** Lowest point of the cumulative position, and its month (how much funding the project needs). */
  lowest: Dec;
  lowestMonth: string | null;
}

const monthOf = (iso: string) => iso.slice(0, 7);
const nextMonth = (m: string) => {
  const [y, mo] = m.split("-").map(Number) as [number, number];
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
};

/**
 * Cash in and out of a project by month: actual receipts and payments up to today, then what is
 * expected from unpaid invoices and bills, milestones not yet invoiced and purchase orders not
 * yet billed. Expected cash dated before today falls in the current month (it is late, not gone).
 */
export function projectCashFlow(
  i: {
    actual: readonly ProjectCashEvent[];
    expected: readonly ExpectedProjectCash[];
    asOf: string;
    monthsAhead: number;
  },
  scale = 2,
): ProjectCashFlow {
  const current = monthOf(i.asOf);
  const months = new Map<string, ProjectCashMonth>();
  const at = (m: string) => {
    let x = months.get(m);
    if (!x) {
      x = {
        month: m,
        received: new D(0),
        paid: new D(0),
        expectedIn: new D(0),
        expectedOut: new D(0),
        net: new D(0),
        cumulative: new D(0),
      };
      months.set(m, x);
    }
    return x;
  };
  for (const e of i.actual) {
    const x = at(monthOf(e.date));
    if (e.direction === "IN") x.received = x.received.plus(e.amount);
    else x.paid = x.paid.plus(e.amount);
  }
  for (const e of i.expected) {
    const m = monthOf(e.date) < current ? current : monthOf(e.date);
    const x = at(m);
    if (e.direction === "IN") x.expectedIn = x.expectedIn.plus(e.amount);
    else x.expectedOut = x.expectedOut.plus(e.amount);
  }
  // Fill the gaps, from the first month with cash to monthsAhead after today.
  const keys = [...months.keys(), current].sort();
  let last = current;
  for (let k = 0; k < i.monthsAhead; k++) last = nextMonth(last);
  if (keys[keys.length - 1]! > last) last = keys[keys.length - 1]!;
  for (let m = keys[0]!; m <= last; m = nextMonth(m)) at(m);
  const sorted = [...months.values()].sort((a, b) =>
    a.month.localeCompare(b.month),
  );
  let running = new D(0);
  let lowest = new D(0);
  let lowestMonth: string | null = null;
  const sum = {
    received: new D(0),
    paid: new D(0),
    inn: new D(0),
    out: new D(0),
  };
  for (const x of sorted) {
    x.received = x.received.toDecimalPlaces(scale);
    x.paid = x.paid.toDecimalPlaces(scale);
    x.expectedIn = x.expectedIn.toDecimalPlaces(scale);
    x.expectedOut = x.expectedOut.toDecimalPlaces(scale);
    x.net = x.received.plus(x.expectedIn).minus(x.paid).minus(x.expectedOut);
    running = running.plus(x.net);
    x.cumulative = running;
    if (running.lt(lowest)) {
      lowest = running;
      lowestMonth = x.month;
    }
    sum.received = sum.received.plus(x.received);
    sum.paid = sum.paid.plus(x.paid);
    sum.inn = sum.inn.plus(x.expectedIn);
    sum.out = sum.out.plus(x.expectedOut);
  }
  return {
    months: sorted,
    received: sum.received,
    paid: sum.paid,
    expectedIn: sum.inn,
    expectedOut: sum.out,
    position: sum.received.minus(sum.paid),
    lowest,
    lowestMonth,
  };
}

// Project closure (PROJ-019)

export type ClosureCheckKey =
  | "UNBILLED_TIME"
  | "LABOUR_NOT_POSTED"
  | "MILESTONES_NOT_INVOICED"
  | "DRAFT_INVOICES"
  | "OPEN_PURCHASE_ORDERS"
  | "CONTRACT_NOT_RECOGNISED"
  | "UNPAID_INVOICES"
  | "UNPAID_BILLS";

export interface ClosureCheck {
  key: ClosureCheckKey;
  /** Blocking checks stop the close unless a note says why they are left. */
  blocking: boolean;
  amount: Dec;
  detail: string;
}

export interface ClosureInput {
  unbilledTime: string;
  labourNotPosted: string;
  milestonesNotInvoiced: { count: number; amount: string };
  draftInvoices: { count: number; amount: string };
  purchaseOrdersToBill: { count: number; amount: string };
  /** CONTRACT: revenue earned at completion not yet recognised (null for other costing). */
  contractUnrecognised: string | null;
  unpaidInvoices: { count: number; amount: string };
  unpaidBills: { count: number; amount: string };
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** What is left on a project before it is closed. Unpaid invoices and bills are shown, not blocking. */
export function projectClosureChecks(i: ClosureInput): ClosureCheck[] {
  const out: ClosureCheck[] = [];
  const gt0 = (s: string | null) => s !== null && new D(s).gt(0);
  if (gt0(i.unbilledTime))
    out.push({
      key: "UNBILLED_TIME",
      blocking: true,
      amount: new D(i.unbilledTime),
      detail: "Billable time has not been invoiced",
    });
  if (gt0(i.labourNotPosted))
    out.push({
      key: "LABOUR_NOT_POSTED",
      blocking: true,
      amount: new D(i.labourNotPosted),
      detail: "The labour cost of recorded time has not been posted",
    });
  if (i.milestonesNotInvoiced.count)
    out.push({
      key: "MILESTONES_NOT_INVOICED",
      blocking: true,
      amount: new D(i.milestonesNotInvoiced.amount),
      detail: `${plural(i.milestonesNotInvoiced.count, "milestone has", "milestones have")} not been invoiced`,
    });
  if (i.draftInvoices.count)
    out.push({
      key: "DRAFT_INVOICES",
      blocking: true,
      amount: new D(i.draftInvoices.amount),
      detail: `${plural(i.draftInvoices.count, "invoice is", "invoices are")} still a draft`,
    });
  if (i.purchaseOrdersToBill.count)
    out.push({
      key: "OPEN_PURCHASE_ORDERS",
      blocking: true,
      amount: new D(i.purchaseOrdersToBill.amount),
      detail: `${plural(i.purchaseOrdersToBill.count, "purchase order has", "purchase orders have")} value still to be billed; close or bill them`,
    });
  if (gt0(i.contractUnrecognised))
    out.push({
      key: "CONTRACT_NOT_RECOGNISED",
      blocking: true,
      amount: new D(i.contractUnrecognised!),
      detail: "Contract revenue earned to date has not all been recognised",
    });
  if (i.unpaidInvoices.count)
    out.push({
      key: "UNPAID_INVOICES",
      blocking: false,
      amount: new D(i.unpaidInvoices.amount),
      detail: `${plural(i.unpaidInvoices.count, "customer invoice is", "customer invoices are")} not fully paid; collection goes on after closing`,
    });
  if (i.unpaidBills.count)
    out.push({
      key: "UNPAID_BILLS",
      blocking: false,
      amount: new D(i.unpaidBills.amount),
      detail: `${plural(i.unpaidBills.count, "bill is", "bills are")} not fully paid`,
    });
  return out;
}

/** Problems with closing: blocking checks need a note of at least 10 characters saying why. */
export function projectClosureIssues(
  checks: readonly ClosureCheck[],
  note: string | null | undefined,
): string[] {
  const blocking = checks.filter((c) => c.blocking);
  if (!blocking.length) return [];
  if ((note?.trim().length ?? 0) >= 10) return [];
  return [
    `Settle what is left (${blocking.map((c) => c.detail.toLowerCase()).join("; ")}) or say in a note why the project closes anyway`,
  ];
}
