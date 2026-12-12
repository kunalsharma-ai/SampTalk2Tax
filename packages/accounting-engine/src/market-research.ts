import { D, type Dec } from "./money";

/**
 * Market research template (PROJ-020 to PROJ-033), an optional industry template on top of
 * project costing. A research study is quoted bottom-up from its sample (completes bought from
 * sample suppliers at a cost per complete, panel incentives), survey programming, data
 * processing and project management; fieldwork records interviews and completes; costs are read
 * from the project's ledger by research cost type, so the study shows its cost per interview, cost
 * per complete, supplier budgets against bills and payments, margin quoted against actual, and the
 * currency it is exposed to. Nothing here depends on any panel marketplace: it is plain project
 * accounting with research words (PROJ-033).
 */

export const RESEARCH_COST_TYPES = [
  "SAMPLE",
  "INCENTIVES",
  "PROGRAMMING",
  "DATA_PROCESSING",
  "OTHER",
] as const;
export type ResearchCostType = (typeof RESEARCH_COST_TYPES)[number];

/** The accounts the template adds, each with its research cost type and the cost sheet category it counts in. */
export const RESEARCH_ACCOUNTS: readonly {
  code: string;
  name: string;
  costType: Exclude<ResearchCostType, "OTHER">;
  category: "SUBCONTRACT" | "OTHER";
  why: string;
}[] = [
  {
    code: "5310",
    name: "Sample Purchase",
    costType: "SAMPLE",
    category: "SUBCONTRACT",
    why: "Completes bought from sample and panel suppliers, usually the largest cost of a study.",
  },
  {
    code: "5320",
    name: "Panel Incentives",
    costType: "INCENTIVES",
    category: "OTHER",
    why: "Rewards paid to respondents for taking part.",
  },
  {
    code: "5330",
    name: "Survey Programming",
    costType: "PROGRAMMING",
    category: "SUBCONTRACT",
    why: "Scripting and hosting the questionnaire.",
  },
  {
    code: "5340",
    name: "Data Processing",
    costType: "DATA_PROCESSING",
    category: "SUBCONTRACT",
    why: "Cleaning, coding, tables and charts.",
  },
];

// Research quotations (PROJ-020)

export interface ResearchSupplierPlan {
  vendorId: string;
  /** Completes planned from this supplier. */
  completes: string;
  /** Cost per complete agreed with the supplier. */
  costPerComplete: string;
}

export interface ResearchQuoteInput {
  /** Completes the client is buying. */
  completes: string;
  /** Share of people screened who qualify, percent (for the interviews needed). */
  incidencePercent: string;
  /** Length of interview, minutes. */
  lengthMinutes: string;
  suppliers: readonly ResearchSupplierPlan[];
  incentivePerComplete: string;
  programming: string;
  dataProcessing: string;
  otherCosts: string;
  /** Project management as a percent of the direct costs. */
  managementPercent: string;
  /** Target margin, percent of the price. */
  marginPercent: string;
}

const num = (s: string | null | undefined) =>
  /^\d{1,12}(\.\d{1,4})?$/.test(s?.trim() ?? "");

/** Problems with a research quotation, in plain words. */
export function researchQuoteIssues(q: ResearchQuoteInput): string[] {
  const out: string[] = [];
  if (!/^\d{1,7}$/.test(q.completes?.trim() ?? "") || Number(q.completes) < 1)
    // not money
    out.push("Give the number of completes, such as 400");
  if (
    !num(q.incidencePercent) ||
    new D(q.incidencePercent).lte(0) ||
    new D(q.incidencePercent).gt(100)
  )
    out.push("Give the incidence as a percent above 0 and up to 100");
  if (!num(q.lengthMinutes) || new D(q.lengthMinutes).lte(0))
    out.push("Give the length of interview in minutes");
  for (const [k, label] of [
    ["incentivePerComplete", "incentive per complete"],
    ["programming", "programming cost"],
    ["dataProcessing", "data processing cost"],
    ["otherCosts", "other costs"],
    ["managementPercent", "project management percent"],
  ] as const)
    if (!num(q[k])) out.push(`Give the ${label} as a number (0 if none)`);
  if (!num(q.marginPercent) || new D(q.marginPercent).gte(100))
    out.push("Give the target margin as a percent below 100");
  if (!q.suppliers.length) out.push("Add at least one sample supplier");
  const seen = new Set<string>();
  for (const s of q.suppliers) {
    if (seen.has(s.vendorId)) out.push("List each supplier once");
    seen.add(s.vendorId);
    if (!/^\d{1,7}$/.test(s.completes?.trim() ?? "") || Number(s.completes) < 1)
      // not money
      out.push("Give each supplier's completes as a whole number");
    if (!num(s.costPerComplete) || new D(s.costPerComplete).lte(0))
      out.push("Give each supplier's cost per complete");
  }
  if (
    !out.length &&
    q.suppliers.reduce((x, s) => x.plus(s.completes), new D(0)).lt(q.completes)
  )
    out.push("The suppliers' completes do not cover the completes quoted");
  return [...new Set(out)];
}

export interface ResearchQuote {
  costs: Record<ResearchCostType, Dec> & { MANAGEMENT: Dec };
  totalCost: Dec;
  price: Dec;
  margin: Dec;
  costPerComplete: Dec;
  pricePerComplete: Dec;
  /** People to interview (screen) to reach the completes at the incidence. */
  interviewsNeeded: number;
  /** Sample cost spread evenly: the cost per complete across suppliers. */
  blendedSampleCost: Dec;
}

/** A research quotation built bottom-up; the price gives the target margin on price. */
export function researchQuote(q: ResearchQuoteInput, scale = 2): ResearchQuote {
  const r = (x: Dec) => x.toDecimalPlaces(scale);
  const completes = new D(q.completes);
  const plannedCompletes = q.suppliers.reduce(
    (x, s) => x.plus(s.completes),
    new D(0),
  );
  const sample = r(
    q.suppliers.reduce(
      (x, s) => x.plus(new D(s.completes).times(s.costPerComplete)),
      new D(0),
    ),
  );
  const incentives = r(completes.times(q.incentivePerComplete));
  const programming = r(new D(q.programming));
  const dp = r(new D(q.dataProcessing));
  const other = r(new D(q.otherCosts));
  const direct = sample.plus(incentives).plus(programming).plus(dp).plus(other);
  const management = r(direct.times(q.managementPercent).div(100));
  const totalCost = direct.plus(management);
  const price = r(
    totalCost.div(new D(1).minus(new D(q.marginPercent).div(100))),
  );
  return {
    costs: {
      SAMPLE: sample,
      INCENTIVES: incentives,
      PROGRAMMING: programming,
      DATA_PROCESSING: dp,
      OTHER: other,
      MANAGEMENT: management,
    },
    totalCost,
    price,
    margin: price.minus(totalCost),
    costPerComplete: r(totalCost.div(completes)),
    pricePerComplete: r(price.div(completes)),
    interviewsNeeded: Math.ceil(
      completes.times(100).div(q.incidencePercent).toNumber(), // not money
    ),
    blendedSampleCost: plannedCompletes.isZero()
      ? new D(0)
      : r(sample.div(plannedCompletes)),
  };
}

// Cost per interview and per complete (PROJ-022/023), actual against quoted (PROJ-029)

export interface ResearchActualsInput {
  /** Actual costs by research cost type, from the project's ledger. */
  costs: Partial<Record<ResearchCostType, string>>;
  /** Other project costs (labour, overhead) that are not research cost types. */
  otherProjectCost: string;
  revenue: string;
  interviews: string;
  completes: string;
  quote: ResearchQuote | null;
  quotedCompletes: string | null;
}

export interface ResearchLine {
  costType: ResearchCostType | "MANAGEMENT";
  quoted: Dec | null;
  actual: Dec;
  variance: Dec | null;
}

export interface ResearchActuals {
  lines: ResearchLine[];
  totalCost: Dec;
  costPerInterview: Dec | null;
  costPerComplete: Dec | null;
  quotedCostPerComplete: Dec | null;
  /** Completes still to deliver against the quote. */
  completesLeft: Dec | null;
  margin: Dec;
  marginPercent: Dec | null;
  quotedMarginPercent: Dec | null;
}

export function researchActuals(
  i: ResearchActualsInput,
  scale = 2,
): ResearchActuals {
  const a = (t: ResearchCostType) => new D(i.costs[t] ?? "0");
  const lines: ResearchLine[] = RESEARCH_COST_TYPES.map((t) => {
    const actual = a(t);
    const quoted = i.quote ? i.quote.costs[t] : null;
    return {
      costType: t,
      quoted,
      actual,
      variance: quoted ? actual.minus(quoted) : null,
    };
  });
  const mgmt = new D(i.otherProjectCost);
  lines.push({
    costType: "MANAGEMENT",
    quoted: i.quote?.costs.MANAGEMENT ?? null,
    actual: mgmt,
    variance: i.quote ? mgmt.minus(i.quote.costs.MANAGEMENT) : null,
  });
  const totalCost = lines.reduce((x, l) => x.plus(l.actual), new D(0));
  const interviews = new D(i.interviews || "0");
  const completes = new D(i.completes || "0");
  const revenue = new D(i.revenue);
  const margin = revenue.minus(totalCost);
  return {
    lines,
    totalCost,
    costPerInterview: interviews.gt(0)
      ? totalCost.div(interviews).toDecimalPlaces(scale)
      : null,
    costPerComplete: completes.gt(0)
      ? totalCost.div(completes).toDecimalPlaces(scale)
      : null,
    quotedCostPerComplete: i.quote?.costPerComplete ?? null,
    completesLeft: i.quotedCompletes
      ? D.max(new D(i.quotedCompletes).minus(completes), 0)
      : null,
    margin,
    marginPercent: revenue.gt(0)
      ? margin.div(revenue).times(100).toDecimalPlaces(1)
      : null,
    quotedMarginPercent:
      i.quote && i.quote.price.gt(0)
        ? i.quote.margin.div(i.quote.price).times(100).toDecimalPlaces(1)
        : null,
  };
}

// Sample supplier budgets, allocations and payments (PROJ-021, 027, 031)

export interface SupplierActual {
  vendorId: string;
  /** Completes the supplier delivered to this project. */
  completes: string;
  billed: string;
  paid: string;
}

export interface SupplierRow {
  vendorId: string;
  plannedCompletes: Dec;
  costPerComplete: Dec;
  budget: Dec;
  completes: Dec;
  billed: Dec;
  paid: Dec;
  outstanding: Dec;
  /** Budget left: budget less billed. */
  remaining: Dec;
  over: boolean;
  /** Completes delivered at the agreed cost per complete, less billed: positive = not yet billed. */
  toBill: Dec;
}

/** Each sample supplier's budget against completes delivered, bills and payments. */
export function supplierBudgets(
  plans: readonly ResearchSupplierPlan[],
  actuals: readonly SupplierActual[],
  scale = 2,
): SupplierRow[] {
  const ids = [
    ...new Set([
      ...plans.map((p) => p.vendorId),
      ...actuals.map((a) => a.vendorId),
    ]),
  ];
  return ids.map((id) => {
    const p = plans.find((x) => x.vendorId === id);
    const a = actuals.find((x) => x.vendorId === id);
    const cpc = new D(p?.costPerComplete ?? "0");
    const budget = new D(p?.completes ?? "0").times(cpc).toDecimalPlaces(scale);
    const billed = new D(a?.billed ?? "0");
    const paid = new D(a?.paid ?? "0");
    const completes = new D(a?.completes ?? "0");
    return {
      vendorId: id,
      plannedCompletes: new D(p?.completes ?? "0"),
      costPerComplete: cpc,
      budget,
      completes,
      billed,
      paid,
      outstanding: billed.minus(paid),
      remaining: budget.minus(billed),
      over: billed.gt(budget),
      toBill: completes.times(cpc).toDecimalPlaces(scale).minus(billed),
    };
  });
}

// Currency exposure (PROJ-030)

export interface ForeignItem {
  currency: string;
  direction: "RECEIVABLE" | "PAYABLE";
  /** Still open, in the document's currency. */
  open: string;
  /** The rate it was booked at (functional per unit). */
  bookedRate: string;
}

export interface CurrencyExposure {
  currency: string;
  receivable: Dec;
  payable: Dec;
  net: Dec;
  booked: Dec;
  currentRate: Dec | null;
  current: Dec | null;
  /** Gain (positive) or loss if settled at the current rate. */
  unrealised: Dec | null;
}

/**
 * Open foreign-currency amounts on the project by currency, valued at the rates they were booked
 * at and at the latest rate: a receivable gains when the rate rises, a payable loses.
 */
export function currencyExposure(
  items: readonly ForeignItem[],
  rates: ReadonlyMap<string, string>,
  scale = 2,
): CurrencyExposure[] {
  const by = new Map<string, ForeignItem[]>();
  for (const i of items) by.set(i.currency, [...(by.get(i.currency) ?? []), i]);
  return [...by.entries()]
    .map(([currency, list]) => {
      const sign = (i: ForeignItem) => (i.direction === "RECEIVABLE" ? 1 : -1);
      const receivable = list
        .filter((i) => i.direction === "RECEIVABLE")
        .reduce((x, i) => x.plus(i.open), new D(0));
      const payable = list
        .filter((i) => i.direction === "PAYABLE")
        .reduce((x, i) => x.plus(i.open), new D(0));
      const booked = list
        .reduce(
          (x, i) => x.plus(new D(i.open).times(i.bookedRate).times(sign(i))),
          new D(0),
        )
        .toDecimalPlaces(scale);
      const rate = rates.get(currency);
      const net = receivable.minus(payable);
      const current = rate ? net.times(rate).toDecimalPlaces(scale) : null;
      return {
        currency,
        receivable,
        payable,
        net,
        booked,
        currentRate: rate ? new D(rate) : null,
        current,
        unrealised: current ? current.minus(booked) : null,
      };
    })
    .sort((a, b) => a.currency.localeCompare(b.currency));
}

// Fieldwork (PROJ-022/023)

/** Problems with a fieldwork entry: interviews and completes as whole numbers, completes within interviews. */
export function fieldworkIssues(
  e: { date: string; interviews: string; completes: string },
  today: string,
): string[] {
  const out: string[] = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date ?? ""))
    out.push("Use a date like 2026-04-01");
  else if (e.date > today)
    out.push("Fieldwork cannot be recorded for a future date");
  const whole = (s: string) => /^-?\d{1,7}$/.test(s?.trim() ?? "");
  if (!whole(e.interviews) || !whole(e.completes))
    out.push(
      "Give interviews and completes as whole numbers (negative corrects an earlier entry)",
    );
  else if (Number(e.interviews) === 0 && Number(e.completes) === 0)
    // not money
    out.push("Record at least one interview or complete");
  else if (
    Number(e.completes) > 0 && // not money
    Number(e.completes) > Number(e.interviews) // not money
  )
    out.push("Completes cannot be more than the interviews they came from");
  return out;
}
