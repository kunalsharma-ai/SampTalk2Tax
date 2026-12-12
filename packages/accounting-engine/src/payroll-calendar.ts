/**
 * Payroll calendars (PAY-004): when each month's salaries are paid, the cut-off for pay inputs and
 * the date the pay run must be approved by, with weekends moved to the working day before. The
 * Code on Wages, 2019 (s.17) requires monthly wages to be paid before the end of the seventh day of
 * the next month; a pay day after that is flagged. Holidays other than weekends are not known.
 * Needs review by a payroll adviser.
 */
export type PayDayRule =
  | { kind: "LAST_WORKING_DAY" }
  | { kind: "DAY_OF_MONTH"; day: number }
  | { kind: "DAY_OF_NEXT_MONTH"; day: number };

export interface PayCalendarSettings {
  payDay: PayDayRule;
  /** Pay inputs (overtime, commission, attendance) are due this many days before pay day. */
  inputsCutoffDays: number;
  /** The pay run must be approved this many days before pay day. */
  approvalDays: number;
  /** Days of the week that are not working days, 0 = Sunday. */
  weekend: number[];
}

export const DEFAULT_PAY_CALENDAR: PayCalendarSettings = {
  payDay: { kind: "LAST_WORKING_DAY" },
  inputsCutoffDays: 5,
  approvalDays: 2,
  weekend: [0, 6],
};

export function payCalendarIssues(s: PayCalendarSettings): string[] {
  const issues: string[] = [];
  const p = s.payDay;
  if (
    !p ||
    !["LAST_WORKING_DAY", "DAY_OF_MONTH", "DAY_OF_NEXT_MONTH"].includes(p.kind)
  )
    issues.push("Choose when salaries are paid");
  else if (
    p.kind !== "LAST_WORKING_DAY" &&
    !(Number.isInteger(p.day) && p.day >= 1 && p.day <= 28)
  )
    issues.push("The pay day must be the 1st to the 28th");
  if (
    !Number.isInteger(s.inputsCutoffDays) ||
    s.inputsCutoffDays < 0 ||
    s.inputsCutoffDays > 20
  )
    issues.push("The inputs cut-off must be 0 to 20 days before pay day");
  if (
    !Number.isInteger(s.approvalDays) ||
    s.approvalDays < 0 ||
    s.approvalDays > 15
  )
    issues.push("Approval must be 0 to 15 days before pay day");
  if (
    Number.isInteger(s.inputsCutoffDays) &&
    Number.isInteger(s.approvalDays) &&
    s.inputsCutoffDays < s.approvalDays
  )
    issues.push("Inputs must be in before the run is approved");
  if (
    !Array.isArray(s.weekend) ||
    s.weekend.length > 3 ||
    s.weekend.some((d) => !Number.isInteger(d) || d < 0 || d > 6)
  )
    issues.push("Choose up to three weekend days");
  return issues;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const day = (s: string) => new Date(`${s}T00:00:00Z`);
const addDays = (s: string, n: number) => {
  const d = day(s);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const nextPeriod = (ym: string) => {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};
const lastDay = (ym: string) =>
  iso(new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)));

/** The working day on or before a date. */
export function workingDayOnOrBefore(
  date: string,
  weekend: readonly number[] = [0, 6],
): string {
  let d = date;
  for (let i = 0; i < 7 && weekend.includes(day(d).getUTCDay()); i++)
    d = addDays(d, -1);
  return d;
}

/** The working day a number of working days before a date. */
export function workingDaysBefore(
  date: string,
  n: number,
  weekend: readonly number[] = [0, 6],
): string {
  let d = date;
  for (let left = n; left > 0; ) {
    d = addDays(d, -1);
    if (!weekend.includes(day(d).getUTCDay())) left -= 1;
  }
  return workingDayOnOrBefore(d, weekend);
}

/** The pay day for a month's salaries. */
export function payDateFor(
  period: string,
  s: PayCalendarSettings = DEFAULT_PAY_CALENDAR,
): string {
  const p = s.payDay;
  const raw =
    p.kind === "LAST_WORKING_DAY"
      ? lastDay(period)
      : p.kind === "DAY_OF_MONTH"
        ? `${period}-${String(p.day).padStart(2, "0")}`
        : `${nextPeriod(period)}-${String(p.day).padStart(2, "0")}`;
  return workingDayOnOrBefore(raw, s.weekend);
}

export interface PayCalendarRow {
  period: string;
  inputsCutoff: string;
  approveBy: string;
  payDate: string;
  /** Last day wages can lawfully be paid (Code on Wages s.17: before the end of the 7th of next month). */
  latestLawful: string;
  late: boolean;
}

/** A month-by-month payroll calendar. */
export function payrollCalendar(
  from: string,
  months: number,
  s: PayCalendarSettings = DEFAULT_PAY_CALENDAR,
): PayCalendarRow[] {
  const out: PayCalendarRow[] = [];
  let period = from;
  for (let i = 0; i < months; i++) {
    const payDate = payDateFor(period, s);
    const latestLawful = `${nextPeriod(period)}-07`;
    out.push({
      period,
      inputsCutoff: workingDaysBefore(payDate, s.inputsCutoffDays, s.weekend),
      approveBy: workingDaysBefore(payDate, s.approvalDays, s.weekend),
      payDate,
      latestLawful,
      late: payDate > latestLawful,
    });
    period = nextPeriod(period);
  }
  return out;
}
