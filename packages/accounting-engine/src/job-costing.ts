import { D, type Dec } from "./money";

/**
 * Job, service, project and contract costing (INV-017 to INV-020). A cost sheet belongs to a
 * project (the PROJECT dimension journal lines are tagged with) and sets a budget by cost
 * category. Actual costs and revenue are the posted journal lines tagged with the project: each
 * expense account falls in a category (by its subtype unless the sheet says otherwise).
 *
 *   job and project   budget against actual by category, overruns, margin
 *   service           cost per unit of service delivered (an hour, a visit, an interview)
 *   contract          revenue earned by stage of completion (cost incurred ÷ estimated total cost),
 *                     posted against billing: earned but not billed is a contract asset, billed
 *                     but not earned a contract liability; an expected loss is flagged at once
 */
export const JOB_COST_CATEGORIES = [
  "MATERIALS",
  "LABOUR",
  "SUBCONTRACT",
  "OVERHEAD",
  "OTHER",
] as const;
export type JobCostCategory = (typeof JOB_COST_CATEGORIES)[number];
export const JOB_COSTING_KINDS = [
  "JOB",
  "SERVICE",
  "PROJECT",
  "CONTRACT",
] as const;
export type JobCostingKind = (typeof JOB_COSTING_KINDS)[number];

/** The category an expense account's costs fall in when the sheet does not say. */
export function defaultCostCategory(
  subtype: string | null | undefined,
): JobCostCategory {
  if (subtype === "COST_OF_SALES") return "MATERIALS";
  if (subtype === "PAYROLL_EXPENSE") return "LABOUR";
  return "OVERHEAD";
}

export interface JobLedgerLine {
  accountId: string;
  type: string;
  subtype: string | null;
  debit: string;
  credit: string;
}

export interface JobSheetInput {
  kind: JobCostingKind;
  budget: Partial<Record<JobCostCategory, string>>;
  /** Accounts whose costs go to another category than their subtype suggests. */
  categoryOf?: Record<string, JobCostCategory>;
  /** SERVICE: the units planned and delivered. */
  plannedUnits?: string | null;
  unitsDelivered?: string | null;
}

export interface JobCategoryLine {
  category: JobCostCategory;
  budget: Dec;
  actual: Dec;
  /** budget − actual: negative is an overrun. */
  remaining: Dec;
  /** actual ÷ budget × 100, or null with no budget. */
  usedPercent: Dec | null;
  over: boolean;
}

export interface JobSheet {
  categories: JobCategoryLine[];
  budget: Dec;
  cost: Dec;
  revenue: Dec;
  margin: Dec;
  marginPercent: Dec | null;
  overruns: JobCostCategory[];
  /** SERVICE: cost per unit delivered, and the budgeted cost per planned unit. */
  unitCost: Dec | null;
  budgetUnitCost: Dec | null;
  byAccount: {
    accountId: string;
    category: JobCostCategory | "REVENUE";
    amount: Dec;
  }[];
}

export function jobCostSheet(
  input: JobSheetInput,
  lines: readonly JobLedgerLine[],
  scale: number,
): JobSheet {
  const actual = new Map<JobCostCategory, Dec>(
    JOB_COST_CATEGORIES.map((c) => [c, new D(0)]),
  );
  const byAccount = new Map<
    string,
    { category: JobCostCategory | "REVENUE"; amount: Dec }
  >();
  let revenue = new D(0);
  for (const l of lines) {
    if (l.type === "REVENUE") {
      const v = new D(l.credit).minus(l.debit);
      revenue = revenue.plus(v);
      const a = byAccount.get(l.accountId) ?? {
        category: "REVENUE" as const,
        amount: new D(0),
      };
      byAccount.set(l.accountId, { ...a, amount: a.amount.plus(v) });
    } else if (l.type === "EXPENSE") {
      const cat =
        input.categoryOf?.[l.accountId] ?? defaultCostCategory(l.subtype);
      const v = new D(l.debit).minus(l.credit);
      actual.set(cat, actual.get(cat)!.plus(v));
      const a = byAccount.get(l.accountId) ?? {
        category: cat,
        amount: new D(0),
      };
      byAccount.set(l.accountId, { ...a, amount: a.amount.plus(v) });
    }
  }
  const categories = JOB_COST_CATEGORIES.map((category) => {
    const budget = new D(input.budget[category] ?? "0");
    const a = actual.get(category)!.toDecimalPlaces(scale);
    return {
      category,
      budget,
      actual: a,
      remaining: budget.minus(a),
      usedPercent: budget.isZero()
        ? null
        : a.dividedBy(budget).times(100).toDecimalPlaces(1),
      over: a.gt(budget) && !(budget.isZero() && a.isZero()),
    };
  });
  const budget = categories.reduce((s, c) => s.plus(c.budget), new D(0));
  const cost = categories.reduce((s, c) => s.plus(c.actual), new D(0));
  revenue = revenue.toDecimalPlaces(scale);
  const margin = revenue.minus(cost);
  const units = new D(input.unitsDelivered?.trim() || "0");
  const planned = new D(input.plannedUnits?.trim() || "0");
  return {
    categories,
    budget,
    cost,
    revenue,
    margin,
    marginPercent: revenue.isZero()
      ? null
      : margin.dividedBy(revenue).times(100).toDecimalPlaces(1),
    overruns: categories
      .filter((c) => c.over && !c.budget.isZero())
      .map((c) => c.category),
    unitCost:
      input.kind === "SERVICE" && units.gt(0)
        ? cost.dividedBy(units).toDecimalPlaces(4)
        : null,
    budgetUnitCost:
      input.kind === "SERVICE" && planned.gt(0)
        ? budget.dividedBy(planned).toDecimalPlaces(4)
        : null,
    byAccount: [...byAccount.entries()].map(([accountId, v]) => ({
      accountId,
      ...v,
      amount: v.amount.toDecimalPlaces(scale),
    })),
  };
}

const AMOUNT = /^\d{1,13}(\.\d{1,4})?$/;

/** Problems with a cost sheet's settings, in plain words. */
export function jobSheetIssues(input: {
  kind: string;
  budget: Partial<Record<string, string>>;
  plannedUnits?: string | null;
  serviceUnit?: string | null;
  contractValue?: string | null;
  estimatedCost?: string | null;
}): string[] {
  const out: string[] = [];
  if (!(JOB_COSTING_KINDS as readonly string[]).includes(input.kind))
    out.push("Choose job, service, project or contract costing");
  for (const [k, v] of Object.entries(input.budget ?? {})) {
    if (!(JOB_COST_CATEGORIES as readonly string[]).includes(k))
      out.push(`${k} is not a cost category`);
    else if (v?.trim() && !AMOUNT.test(v.trim()))
      out.push(`The ${k.toLowerCase()} budget must be an amount like 25000`);
  }
  if (input.kind === "SERVICE") {
    if (!input.serviceUnit?.trim())
      out.push("Name the unit of service, such as hour or interview");
    const p = input.plannedUnits?.trim();
    if (p && (!/^\d{1,12}(\.\d{1,4})?$/.test(p) || new D(p).isZero()))
      out.push("The planned units must be a number above zero");
  }
  if (input.kind === "CONTRACT") {
    const v = input.contractValue?.trim() ?? "";
    if (!AMOUNT.test(v) || new D(v).isZero())
      out.push("Give the contract value, above zero");
    const e = input.estimatedCost?.trim();
    if (e && !AMOUNT.test(e))
      out.push("The estimated total cost must be an amount like 80000");
  }
  return out;
}

export interface ContractPosition {
  contractValue: string;
  /** Estimated total cost to finish the contract; the budget when not revised. */
  estimatedCost: string;
  costToDate: string;
  /** Revenue posted to the project so far, earlier adjustments included. */
  revenueToDate: string;
  /** What earlier adjustments left as contract asset and contract liability. */
  assetBalance: string;
  liabilityBalance: string;
}

export interface ContractRecognition {
  /** Cost incurred ÷ estimated total cost, capped at 100, to 2 places. */
  percentComplete: Dec;
  /** Contract value × stage of completion. */
  earned: Dec;
  /** earned − revenue posted: what to post to revenue now (negative takes revenue back). */
  adjustment: Dec;
  /** Changes to the contract asset (Dr when positive) and contract liability (Cr when positive). */
  assetChange: Dec;
  liabilityChange: Dec;
  assetAfter: Dec;
  liabilityAfter: Dec;
  /** Estimated total cost above the contract value: the whole loss is expected. */
  expectedLoss: Dec | null;
  issues: string[];
}

/** Revenue to recognise on a contract by stage of completion (cost to cost). */
export function contractRecognition(
  p: ContractPosition,
  scale: number,
): ContractRecognition {
  const value = new D(p.contractValue);
  const cost = new D(p.costToDate);
  const est = D.max(new D(p.estimatedCost), cost);
  const issues: string[] = [];
  if (est.isZero())
    issues.push(
      "Set a budget or estimated total cost first: the stage of completion is cost incurred against it",
    );
  const pct = est.isZero() ? new D(0) : D.min(cost.dividedBy(est), 1);
  const earned = value.times(pct).toDecimalPlaces(scale);
  const adjustment = earned.minus(p.revenueToDate);
  const asset = new D(p.assetBalance);
  const liability = new D(p.liabilityBalance);
  const net = asset.minus(liability).plus(adjustment);
  const assetAfter = D.max(net, 0);
  const liabilityAfter = D.max(net.negated(), 0);
  if (adjustment.isZero() && !issues.length)
    issues.push("Revenue posted already matches the stage of completion");
  return {
    percentComplete: pct.times(100).toDecimalPlaces(2),
    earned,
    adjustment,
    assetChange: assetAfter.minus(asset),
    liabilityChange: liabilityAfter.minus(liability),
    assetAfter,
    liabilityAfter,
    expectedLoss: est.gt(value) ? est.minus(value) : null,
    issues,
  };
}
