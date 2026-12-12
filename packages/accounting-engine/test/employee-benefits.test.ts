import { describe, expect, it } from "vitest";
import {
  benefitAccrual,
  benefitPlanIssues,
  benefitTotals,
  gratuityPayableOnExit,
  gratuityProvision,
  insuranceShare,
  serviceYears,
} from "../src/employee-benefits";

describe("employee benefits accounting (PAY-015)", () => {
  it("validates plans", () => {
    expect(benefitPlanIssues({ name: "Gratuity", kind: "GRATUITY" })).toEqual(
      [],
    );
    expect(
      benefitPlanIssues({
        name: "Health cover",
        kind: "INSURANCE",
        amount: "120000",
        startMonth: "2026-04",
        coverMonths: 12,
      }),
    ).toEqual([]);
    expect(
      benefitPlanIssues({
        name: "",
        kind: "INSURANCE",
        amount: "0",
        startMonth: "2026-4",
        coverMonths: 0,
      }),
    ).toHaveLength(4);
    expect(
      benefitPlanIssues({
        name: "Meal card",
        kind: "MONTHLY",
        amount: "2200",
        startMonth: "2026-04",
      }),
    ).toEqual([]);
  });

  it("works out service and the gratuity provision", () => {
    expect(serviceYears("2020-06-15", "2026-06-14").toFixed(4)).toBe("5.9167");
    expect(serviceYears("2020-06-15", "2026-06-15").toFixed(4)).toBe("6.0000");
    // 26,000 a month for 6 years: 26,000 x 15/26 x 6 = 90,000.
    expect(
      gratuityProvision("26000", "2020-06-15", "2026-06-30").toFixed(2),
    ).toBe("90000.00");
    expect(
      gratuityProvision("2600000", "2000-01-01", "2026-06-30").toFixed(2),
    ).toBe("2000000.00");
  });

  it("pays gratuity on leaving only after five years, rounding a part year over six months up", () => {
    expect(
      gratuityPayableOnExit("26000", "2021-01-01", "2025-12-31"),
    ).toMatchObject({ eligible: false });
    const r = gratuityPayableOnExit("26000", "2019-01-01", "2026-08-15");
    expect(r.eligible).toBe(true);
    expect(r.years).toBe(8); // 7 years 7 months
    expect(r.amount.toFixed(2)).toBe("120000.00");
  });

  it("spreads an insurance premium over the cover", () => {
    const shares = Array.from({ length: 12 }, (_, i) =>
      insuranceShare(
        "100000",
        "2026-04",
        12,
        `${i < 9 ? 2026 : 2027}-${String(((i + 3) % 12) + 1).padStart(2, "0")}`,
      ),
    );
    expect(shares[0]!.toFixed(2)).toBe("8333.33");
    expect(shares[11]!.toFixed(2)).toBe("8333.37");
    expect(
      shares
        .reduce((a, s) => a.plus(s), shares[0]!.minus(shares[0]!))
        .toFixed(2),
    ).toBe("100000.00");
    expect(insuranceShare("100000", "2026-04", 12, "2027-04").toFixed(2)).toBe(
      "0.00",
    );
  });

  it("accrues a month: gratuity change, insurance share and monthly benefits; leavers release their provision", () => {
    const plans = [
      {
        id: "g",
        kind: "GRATUITY" as const,
        amount: null,
        startMonth: null,
        coverMonths: null,
        ceiling: null,
        endMonth: null,
        employeeIds: null,
      },
      {
        id: "i",
        kind: "INSURANCE" as const,
        amount: "120000",
        startMonth: "2026-04",
        coverMonths: 12,
        ceiling: null,
        endMonth: null,
        employeeIds: null,
      },
      {
        id: "m",
        kind: "MONTHLY" as const,
        amount: "2200",
        startMonth: "2026-05",
        coverMonths: null,
        ceiling: null,
        endMonth: null,
        employeeIds: ["a"],
      },
    ];
    const employees = [
      { id: "a", joined: "2025-05-01", left: null, wages: "26000" },
      { id: "b", joined: "2024-05-01", left: "2026-05-10", wages: "20800" },
    ];
    const lines = benefitAccrual(
      plans,
      employees,
      "2026-05",
      new Map([
        ["a", "14000"],
        ["b", "20000"],
      ]),
    );
    // a: 26,000 x 15/26 x 1 year = 15,000, less 14,000 provided; b left: release 20,000.
    expect(
      lines
        .filter((l) => l.kind === "GRATUITY")
        .map((l) => [l.employeeId, l.amount.toFixed(2)]),
    ).toEqual([
      ["a", "1000.00"],
      ["b", "-20000.00"],
    ]);
    const t = benefitTotals(lines);
    expect(t.INSURANCE.toFixed(2)).toBe("10000.00");
    expect(t.MONTHLY.toFixed(2)).toBe("2200.00");
    expect(t.total.toFixed(2)).toBe("-6800.00");
  });
});
