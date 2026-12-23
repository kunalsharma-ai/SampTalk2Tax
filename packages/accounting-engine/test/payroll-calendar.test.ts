import { describe, expect, it } from "vitest";
import {
  payCalendarIssues,
  payDateFor,
  payrollCalendar,
  workingDayOnOrBefore,
  workingDaysBefore,
  DEFAULT_PAY_CALENDAR,
} from "../src/payroll-calendar";

describe("payroll calendars (PAY-004)", () => {
  it("validates settings", () => {
    expect(payCalendarIssues(DEFAULT_PAY_CALENDAR)).toEqual([]);
    expect(
      payCalendarIssues({
        payDay: { kind: "DAY_OF_MONTH", day: 31 },
        inputsCutoffDays: 1,
        approvalDays: 3,
        weekend: [7],
      }),
    ).toEqual([
      "The pay day must be the 1st to the 28th",
      "Inputs must be in before the run is approved",
      "Choose up to three weekend days",
    ]);
  });

  it("moves a pay day off the weekend to the working day before", () => {
    // 31 May 2026 is a Sunday.
    expect(workingDayOnOrBefore("2026-05-31")).toBe("2026-05-29");
    expect(payDateFor("2026-05")).toBe("2026-05-29");
    expect(
      payDateFor("2026-05", { ...DEFAULT_PAY_CALENDAR, weekend: [0] }),
    ).toBe("2026-05-30");
    // 7 June 2026 is a Sunday too.
    expect(
      payDateFor("2026-05", {
        ...DEFAULT_PAY_CALENDAR,
        payDay: { kind: "DAY_OF_NEXT_MONTH", day: 7 },
      }),
    ).toBe("2026-06-05");
    expect(workingDaysBefore("2026-06-01", 2)).toBe("2026-05-28");
  });

  it("builds the calendar and flags a pay day after the 7th of the next month", () => {
    const rows = payrollCalendar("2026-11", 3, {
      ...DEFAULT_PAY_CALENDAR,
      payDay: { kind: "DAY_OF_NEXT_MONTH", day: 10 },
    });
    expect(rows.map((r) => [r.period, r.payDate, r.late])).toEqual([
      ["2026-11", "2026-12-10", true],
      ["2026-12", "2027-01-08", true],
      ["2027-01", "2027-02-10", true],
    ]);
    const ok = payrollCalendar("2026-11", 1)[0]!;
    expect(ok).toEqual({
      period: "2026-11",
      inputsCutoff: "2026-11-23",
      approveBy: "2026-11-26",
      payDate: "2026-11-30",
      latestLawful: "2026-12-07",
      late: false,
    });
  });
});
