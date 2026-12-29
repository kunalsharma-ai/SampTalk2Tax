import { D, type Dec } from "@talk2tax/accounting-engine";
import { indiaState } from "./states";
import type { PtSlab } from "./payroll";

/**
 * Professional tax schedules an organisation enters for states Talk2Tax does not build in
 * (PAY-025). Maharashtra is built in; for any other state the organisation copies its slabs from
 * the state's Act, with the source, and they apply from a month onwards. Talk2Tax checks the
 * shape and the constitutional limit, not the rates themselves.
 */

/** Constitution of India, Article 276(2): professional tax is at most Rs 2,500 a year for one person. */
export const PT_ANNUAL_LIMIT = "2500";

/** States whose professional tax is built in; a schedule cannot replace these. */
export const PT_BUILT_IN_STATES = ["27"] as const;

export interface PtScheduleSlabs {
  GENERAL: PtSlab[];
  /** Slabs for women where the state has them; empty means the general slabs apply. */
  WOMAN: PtSlab[];
}

export interface PtScheduleInput {
  stateCode: string;
  /** First month it applies, YYYY-MM. */
  effectiveFrom: string;
  slabs: PtScheduleSlabs;
  /** Where the slabs come from: the Act, schedule entry and amendment. */
  source: string;
}

const money = /^\d{1,6}(\.\d{1,2})?$/;

function slabIssues(label: string, slabs: PtSlab[]): string[] {
  const issues: string[] = [];
  let last: Dec | null = null;
  slabs.forEach((s, i) => {
    const at = `${label} slab ${i + 1}`;
    if (s.above !== null && !money.test(s.above))
      issues.push(
        `${at}: the salary it starts above must be an amount like 10000`,
      );
    if (!money.test(s.monthly))
      issues.push(`${at}: the monthly tax must be an amount like 200`);
    if (s.february !== undefined && !money.test(s.february))
      issues.push(`${at}: the February tax must be an amount like 300`);
    if (s.above === null && i > 0)
      issues.push(`${at}: only the first slab can apply to every salary`);
    if (s.above !== null && money.test(s.above)) {
      const above = new D(s.above);
      if (last && !above.gt(last))
        issues.push(`${at}: slabs must go up in salary`);
      last = above;
    }
    if (money.test(s.monthly) && s.february && money.test(s.february)) {
      const year = new D(s.monthly).times(11).plus(s.february);
      if (year.gt(PT_ANNUAL_LIMIT))
        issues.push(
          `${at}: comes to ${year.toFixed(2)} a year, above the Rs 2,500 limit of Article 276(2)`,
        );
    } else if (
      money.test(s.monthly) &&
      new D(s.monthly).times(12).gt(PT_ANNUAL_LIMIT)
    ) {
      issues.push(
        `${at}: comes to ${new D(s.monthly).times(12).toFixed(2)} a year, above the Rs 2,500 limit of Article 276(2)`,
      );
    }
  });
  return issues;
}

/** What is wrong with a schedule; empty when it can be saved. */
export function ptScheduleIssues(s: PtScheduleInput): string[] {
  const issues: string[] = [];
  const state = indiaState(s.stateCode);
  if (!state)
    issues.push(
      `${s.stateCode} is not an Indian state or union territory code`,
    );
  if ((PT_BUILT_IN_STATES as readonly string[]).includes(s.stateCode))
    issues.push(
      `Professional tax for ${state?.name ?? s.stateCode} is built in and cannot be replaced`,
    );
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(s.effectiveFrom))
    issues.push("The first month must be like 2027-04");
  if (!s.source.trim())
    issues.push("Say where the slabs come from (the Act and schedule entry)");
  if (!s.slabs.GENERAL.length) issues.push("Enter at least one slab");
  issues.push(
    ...slabIssues("General", s.slabs.GENERAL),
    ...slabIssues("Women", s.slabs.WOMAN),
  );
  return issues;
}

/** The schedule in force for a state in a month: the latest that starts on or before it. */
export function ptScheduleFor<
  T extends { stateCode: string; effectiveFrom: string },
>(schedules: readonly T[], stateCode: string | null, period: string): T | null {
  if (!stateCode) return null;
  return (
    schedules
      .filter((s) => s.stateCode === stateCode && s.effectiveFrom <= period)
      .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0] ?? null
  );
}

/** Professional tax for a month under a schedule entered by the organisation. */
export function scheduledProfessionalTax(
  period: string,
  gross: Dec,
  category: "GENERAL" | "WOMAN" | "EXEMPT",
  schedule: PtScheduleInput,
): { amount: Dec; note: string } {
  const name = indiaState(schedule.stateCode)?.name ?? schedule.stateCode;
  if (category === "EXEMPT") return { amount: new D(0), note: "Exempt" };
  const slabs =
    category === "WOMAN" && schedule.slabs.WOMAN.length
      ? schedule.slabs.WOMAN
      : schedule.slabs.GENERAL;
  const slab = [...slabs]
    .reverse()
    .find((s) => s.above === null || gross.gt(s.above));
  const from = `schedule entered by the organisation from ${schedule.effectiveFrom} (${schedule.source.trim()})`;
  if (!slab)
    return { amount: new D(0), note: `${name}: below the first slab, ${from}` };
  const feb = period.slice(5, 7) === "02" && slab.february;
  return {
    amount: new D(feb ? slab.february! : slab.monthly),
    note: `${name}${feb ? ", February" : ""}: ${from}`,
  };
}
