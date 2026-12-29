import { D } from "@talk2tax/accounting-engine";
import { describe, expect, it } from "vitest";
import {
  computePayslip,
  ptScheduleFor,
  ptScheduleIssues,
  scheduledProfessionalTax,
  type PtScheduleInput,
} from "../src";

// Synthetic slabs for the tests, not any state's real rates.
const schedule: PtScheduleInput = {
  stateCode: "29",
  effectiveFrom: "2026-04",
  slabs: {
    GENERAL: [
      { above: "15000", monthly: "150" },
      { above: "25000", monthly: "200", february: "300" },
    ],
    WOMAN: [],
  },
  source: "Test schedule, not real rates",
};

describe("professional tax schedules entered by the organisation (PAY-025)", () => {
  it("accepts a well-formed schedule", () => {
    expect(ptScheduleIssues(schedule)).toEqual([]);
  });

  it("refuses built-in states, unknown states, slabs out of order and amounts above the Article 276(2) limit", () => {
    expect(ptScheduleIssues({ ...schedule, stateCode: "27" })).toContain(
      "Professional tax for Maharashtra is built in and cannot be replaced",
    );
    expect(ptScheduleIssues({ ...schedule, stateCode: "99" })[0]).toMatch(
      /not an Indian state/,
    );
    expect(
      ptScheduleIssues({
        ...schedule,
        slabs: {
          GENERAL: [
            { above: "25000", monthly: "200" },
            { above: "15000", monthly: "150" },
          ],
          WOMAN: [],
        },
      }),
    ).toEqual(["General slab 2: slabs must go up in salary"]);
    expect(
      ptScheduleIssues({
        ...schedule,
        slabs: { GENERAL: [{ above: "10000", monthly: "250" }], WOMAN: [] },
      }),
    ).toEqual([
      "General slab 1: comes to 3000.00 a year, above the Rs 2,500 limit of Article 276(2)",
    ]);
    expect(
      ptScheduleIssues({
        ...schedule,
        source: " ",
        effectiveFrom: "2026-13",
        slabs: { GENERAL: [], WOMAN: [] },
      }),
    ).toEqual([
      "The first month must be like 2027-04",
      "Say where the slabs come from (the Act and schedule entry)",
      "Enter at least one slab",
    ]);
  });

  it("works out the month's tax, February included, and picks the schedule in force", () => {
    expect(
      scheduledProfessionalTax(
        "2026-10",
        new D(20000),
        "GENERAL",
        schedule,
      ).amount.toFixed(0),
    ).toBe("150");
    expect(
      scheduledProfessionalTax(
        "2027-02",
        new D(30000),
        "GENERAL",
        schedule,
      ).amount.toFixed(0),
    ).toBe("300");
    expect(
      scheduledProfessionalTax(
        "2026-10",
        new D(12000),
        "GENERAL",
        schedule,
      ).amount.toFixed(0),
    ).toBe("0");
    expect(
      scheduledProfessionalTax("2026-10", new D(30000), "EXEMPT", schedule)
        .note,
    ).toBe("Exempt");
    const later = { ...schedule, effectiveFrom: "2027-01" };
    expect(ptScheduleFor([schedule, later], "29", "2026-12")).toBe(schedule);
    expect(ptScheduleFor([schedule, later], "29", "2027-03")).toBe(later);
    expect(ptScheduleFor([schedule], "29", "2026-03")).toBeNull();
    expect(ptScheduleFor([schedule], "33", "2026-10")).toBeNull();
  });

  it("deducts it on the payslip for an employee working in that state", () => {
    const base = {
      period: "2026-10",
      paidDays: "31",
      components: [
        {
          code: "BASIC",
          name: "Basic",
          kind: "WAGES" as const,
          monthly: "30000",
        },
      ],
      pf: { member: false, eps: false, onFullWages: false },
      esiCoveredForPeriod: false,
      tax: { incomeBefore: "0", tdsBefore: "0", futureMonths: 5 },
    };
    const with_ = computePayslip({
      ...base,
      pt: { stateCode: "29", category: "GENERAL", schedule },
    });
    expect(with_.pt.amount).toBe("200.00");
    expect(with_.pt.note).toMatch(
      /Karnataka: schedule entered by the organisation from 2026-04/,
    );
    const without = computePayslip({
      ...base,
      pt: { stateCode: "29", category: "GENERAL" },
    });
    expect(without.pt.amount).toBe("0.00");
    expect(new D(without.net).minus(with_.net).toFixed(2)).toBe("200.00");
  });
});
