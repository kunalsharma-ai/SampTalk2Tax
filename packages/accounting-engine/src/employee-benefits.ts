/**
 * Employee benefits accounting (PAY-015): what employer benefits cost each month, accrued in the
 * ledger rather than when cash goes out.
 *
 * - Gratuity: a provision for what would be payable to everyone if they left at the month end,
 *   15/26 of monthly wages (basic and dearness allowance: the WAGES components) for each year of
 *   service, capped at the statutory ceiling. This is the simple statutory estimate, not an
 *   actuarial valuation (AS 15 / Ind AS 19 need one for larger employers); needs review by an
 *   accountant or actuary.
 * - Insurance (group health, term or accident cover): the premium paid up front is spread evenly
 *   over the months it covers.
 * - Monthly benefits (meal cards, employer NPS, allowances not paid through payroll): a fixed
 *   amount per covered employee per month, owed until paid.
 * All money is decimal.
 */
import { D, type Dec } from "./money";

export type BenefitKind = "GRATUITY" | "INSURANCE" | "MONTHLY";
export const BENEFIT_KIND_LABEL: Record<BenefitKind, string> = {
  GRATUITY: "Gratuity provision",
  INSURANCE: "Insurance premium",
  MONTHLY: "Monthly benefit",
};
/** Gratuity ceiling under the Payment of Gratuity Act / Code on Social Security (₹20 lakh since 29 March 2018). */
export const GRATUITY_CEILING = "2000000";

export interface BenefitPlanInput {
  name: string;
  kind: BenefitKind;
  /** INSURANCE: the premium for the whole cover; MONTHLY: the amount per employee a month. */
  amount?: string | null;
  /** INSURANCE and MONTHLY: the first month (YYYY-MM). */
  startMonth?: string | null;
  /** INSURANCE: how many months the premium covers. */
  coverMonths?: number | null;
  /** GRATUITY: the ceiling per employee. */
  ceiling?: string | null;
}

const MONEY = /^\d{1,13}(\.\d{1,2})?$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export function benefitPlanIssues(p: BenefitPlanInput): string[] {
  const issues: string[] = [];
  if (!p.name?.trim()) issues.push("Give the benefit a name");
  if (!["GRATUITY", "INSURANCE", "MONTHLY"].includes(p.kind))
    issues.push("Choose gratuity, insurance or a monthly benefit");
  if (p.kind === "INSURANCE" || p.kind === "MONTHLY") {
    if (!MONEY.test(p.amount ?? "") || new D(p.amount!).lte(0))
      issues.push(
        p.kind === "INSURANCE"
          ? "Enter the premium paid"
          : "Enter the amount per employee a month",
      );
    if (!MONTH.test(p.startMonth ?? ""))
      issues.push("Enter the first month, like 2027-04");
  }
  if (
    p.kind === "INSURANCE" &&
    !(
      Number.isInteger(p.coverMonths) &&
      p.coverMonths! >= 1 &&
      p.coverMonths! <= 60
    )
  )
    issues.push("The premium must cover 1 to 60 months");
  if (
    p.kind === "GRATUITY" &&
    p.ceiling != null &&
    (!MONEY.test(p.ceiling) || new D(p.ceiling).lte(0))
  )
    issues.push("The ceiling must be more than 0");
  return issues;
}

const monthIndex = (ym: string) =>
  Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1; // not money

/** Years of service from joining to a date, as a decimal (whole months / 12). */
export function serviceYears(joined: string, asOf: string): Dec {
  if (asOf < joined) return new D(0);
  let months = monthIndex(asOf.slice(0, 7)) - monthIndex(joined.slice(0, 7)); // not money
  if (Number(asOf.slice(8, 10)) < Number(joined.slice(8, 10))) months -= 1; // not money
  return new D(Math.max(0, months)).div(12);
}

/** The provision for one employee: 15/26 × monthly wages × years of service, capped at the ceiling. */
export function gratuityProvision(
  monthlyWages: string | Dec,
  joined: string,
  asOf: string,
  ceiling: string | Dec = GRATUITY_CEILING,
): Dec {
  const raw = new D(monthlyWages)
    .times(15)
    .div(26)
    .times(serviceYears(joined, asOf));
  return D.min(raw, ceiling).toDecimalPlaces(2);
}

/**
 * What the law would pay if the employee left on that date: 15 days' wages for each completed
 * year, a final part year of more than six months counting as a year, after five years of
 * continuous service (death or disablement aside), capped at the ceiling.
 */
export function gratuityPayableOnExit(
  monthlyWages: string | Dec,
  joined: string,
  leftOn: string,
  ceiling: string | Dec = GRATUITY_CEILING,
): { eligible: boolean; years: number; amount: Dec } {
  const months = serviceYears(joined, leftOn).times(12).toNumber(); // not money
  const whole = Math.floor(months / 12); // not money
  const years = months - whole * 12 > 6 ? whole + 1 : whole; // not money
  const eligible = whole >= 5;
  const amount = eligible
    ? D.min(
        new D(monthlyWages).times(15).div(26).times(years),
        ceiling,
      ).toDecimalPlaces(2)
    : new D(0);
  return { eligible, years, amount };
}

/** The share of an insurance premium for a month: equal parts, the last month taking the rounding. */
export function insuranceShare(
  premium: string | Dec,
  startMonth: string,
  coverMonths: number,
  period: string,
): Dec {
  const i = monthIndex(period) - monthIndex(startMonth); // not money
  if (i < 0 || i >= coverMonths) return new D(0);
  const part = new D(premium).div(coverMonths).toDecimalPlaces(2, D.ROUND_DOWN);
  return i === coverMonths - 1
    ? new D(premium).minus(part.times(coverMonths - 1))
    : part; // not money
}

export interface BenefitPlanFacts {
  id: string;
  kind: BenefitKind;
  amount: string | null;
  startMonth: string | null;
  coverMonths: number | null;
  ceiling: string | null;
  /** The last month it applies to (ended plans), or null. */
  endMonth: string | null;
  /** Employees it covers; null = everyone on the payroll that month. */
  employeeIds: string[] | null;
}
export interface BenefitEmployee {
  id: string;
  joined: string;
  left: string | null;
  /** Monthly wages (basic and DA) at the month end. */
  wages: string;
}

export interface BenefitAccrualLine {
  planId: string;
  kind: BenefitKind;
  employeeId: string | null;
  /** Positive = expense; negative = provision released. */
  amount: Dec;
}

/**
 * A month's benefit cost. Gratuity is the change in each employee's provision since what is already
 * provided (`provided`, by employee; leavers release theirs); insurance is the month's share of the
 * premium; monthly benefits are per covered employee on the payroll that month.
 */
export function benefitAccrual(
  plans: readonly BenefitPlanFacts[],
  employees: readonly BenefitEmployee[],
  period: string,
  provided: ReadonlyMap<string, string> = new Map(),
): BenefitAccrualLine[] {
  const end = monthEndOf(period);
  const start = `${period}-01`;
  const onPayroll = employees.filter(
    (e) => e.joined <= end && (!e.left || e.left >= start),
  );
  const out: BenefitAccrualLine[] = [];
  for (const p of plans) {
    if (p.endMonth && p.endMonth < period) continue;
    const covered = (e: BenefitEmployee) =>
      !p.employeeIds || p.employeeIds.includes(e.id);
    if (p.kind === "GRATUITY") {
      const ids = new Set([...employees.map((e) => e.id), ...provided.keys()]);
      for (const id of [...ids].sort()) {
        const e = employees.find((x) => x.id === id);
        const target =
          e && covered(e) && e.joined <= end && (!e.left || e.left >= end)
            ? gratuityProvision(
                e.wages,
                e.joined,
                end,
                p.ceiling ?? GRATUITY_CEILING,
              )
            : new D(0);
        const delta = target.minus(provided.get(id) ?? 0);
        if (!delta.isZero())
          out.push({
            planId: p.id,
            kind: p.kind,
            employeeId: id,
            amount: delta,
          });
      }
    } else if (p.kind === "INSURANCE") {
      const share = insuranceShare(
        p.amount ?? "0",
        p.startMonth ?? period,
        p.coverMonths ?? 12,
        period,
      );
      if (share.gt(0))
        out.push({
          planId: p.id,
          kind: p.kind,
          employeeId: null,
          amount: share,
        });
    } else if (p.startMonth && p.startMonth <= period) {
      for (const e of onPayroll.filter(covered))
        out.push({
          planId: p.id,
          kind: p.kind,
          employeeId: e.id,
          amount: new D(p.amount ?? "0"),
        });
    }
  }
  return out;
}

function monthEndOf(ym: string) {
  return new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0))
    .toISOString()
    .slice(0, 10);
}

/** Totals by kind: what the month's journal posts to each account. */
export function benefitTotals(
  lines: readonly BenefitAccrualLine[],
): Record<BenefitKind, Dec> & { total: Dec } {
  const t = {
    GRATUITY: new D(0),
    INSURANCE: new D(0),
    MONTHLY: new D(0),
    total: new D(0),
  };
  for (const l of lines) {
    t[l.kind] = t[l.kind].plus(l.amount);
    t.total = t.total.plus(l.amount);
  }
  return t;
}
