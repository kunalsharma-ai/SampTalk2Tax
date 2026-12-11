import { describe, expect, it } from "vitest";
import {
  contractRecognition,
  defaultCostCategory,
  jobCostSheet,
  jobSheetIssues,
} from "../src/job-costing";

const L = (
  accountId: string,
  type: string,
  subtype: string | null,
  debit: string,
  credit = "0",
) => ({ accountId, type, subtype, debit, credit });

describe("job cost sheets", () => {
  const lines = [
    L("cos", "EXPENSE", "COST_OF_SALES", "4200"),
    L("cos", "EXPENSE", "COST_OF_SALES", "0", "200"),
    L("wages", "EXPENSE", "PAYROLL_EXPENSE", "3000"),
    L("fees", "EXPENSE", "OPERATING_EXPENSE", "1500"),
    L("rent", "EXPENSE", "OPERATING_EXPENSE", "500"),
    L("sales", "REVENUE", "OPERATING_REVENUE", "0", "12000"),
    L("bank", "ASSET", "BANK", "12000"),
  ];

  it("sets actual costs by category against the budget", () => {
    expect(defaultCostCategory("PAYROLL_EXPENSE")).toBe("LABOUR");
    const s = jobCostSheet(
      {
        kind: "JOB",
        budget: {
          MATERIALS: "5000",
          LABOUR: "2500",
          SUBCONTRACT: "2000",
          OVERHEAD: "400",
        },
        categoryOf: { fees: "SUBCONTRACT" },
      },
      lines,
      2,
    );
    expect(
      s.categories.map((c) => [
        c.category,
        c.actual.toFixed(2),
        c.remaining.toFixed(2),
        c.usedPercent?.toFixed(1) ?? null,
        c.over,
      ]),
    ).toEqual([
      ["MATERIALS", "4000.00", "1000.00", "80.0", false],
      ["LABOUR", "3000.00", "-500.00", "120.0", true],
      ["SUBCONTRACT", "1500.00", "500.00", "75.0", false],
      ["OVERHEAD", "500.00", "-100.00", "125.0", true],
      ["OTHER", "0.00", "0.00", null, false],
    ]);
    expect([
      s.budget.toFixed(2),
      s.cost.toFixed(2),
      s.revenue.toFixed(2),
      s.margin.toFixed(2),
      s.marginPercent?.toFixed(1),
    ]).toEqual(["9900.00", "9000.00", "12000.00", "3000.00", "25.0"]);
    expect(s.overruns).toEqual(["LABOUR", "OVERHEAD"]);
    expect(s.unitCost).toBeNull();
  });

  it("costs a unit of service", () => {
    const s = jobCostSheet(
      {
        kind: "SERVICE",
        budget: { LABOUR: "10000" },
        plannedUnits: "400",
        unitsDelivered: "300",
      },
      lines,
      2,
    );
    expect(s.unitCost?.toFixed()).toBe("30");
    expect(s.budgetUnitCost?.toFixed()).toBe("25");
  });

  it("checks the settings in plain words", () => {
    expect(
      jobSheetIssues({
        kind: "SERVICE",
        budget: { LABOUR: "abc", TRAVEL: "1" },
        plannedUnits: "0",
      }),
    ).toEqual([
      "The labour budget must be an amount like 25000",
      "TRAVEL is not a cost category",
      "Name the unit of service, such as hour or interview",
      "The planned units must be a number above zero",
    ]);
    expect(
      jobSheetIssues({ kind: "CONTRACT", budget: {}, contractValue: "" }),
    ).toEqual(["Give the contract value, above zero"]);
    expect(
      jobSheetIssues({ kind: "JOB", budget: { MATERIALS: "100" } }),
    ).toEqual([]);
  });
});

describe("contract costing", () => {
  it("earns revenue by stage of completion and carries unbilled revenue as a contract asset", () => {
    const r = contractRecognition(
      {
        contractValue: "100000",
        estimatedCost: "80000",
        costToDate: "20000",
        revenueToDate: "10000",
        assetBalance: "0",
        liabilityBalance: "0",
      },
      2,
    );
    expect([
      r.percentComplete.toFixed(),
      r.earned.toFixed(2),
      r.adjustment.toFixed(2),
    ]).toEqual(["25", "25000.00", "15000.00"]);
    expect([
      r.assetChange.toFixed(2),
      r.liabilityChange.toFixed(2),
      r.assetAfter.toFixed(2),
    ]).toEqual(["15000.00", "0.00", "15000.00"]);
    expect(r.expectedLoss).toBeNull();
  });

  it("moves to a contract liability when billing runs ahead", () => {
    // Later: 50% done, earned 50,000; billed 70,000 more, so revenue posted is 95,000 (incl. the 15,000 adjustment).
    const r = contractRecognition(
      {
        contractValue: "100000",
        estimatedCost: "80000",
        costToDate: "40000",
        revenueToDate: "95000",
        assetBalance: "15000",
        liabilityBalance: "0",
      },
      2,
    );
    expect(r.adjustment.toFixed(2)).toBe("-45000.00");
    expect([
      r.assetChange.toFixed(2),
      r.liabilityChange.toFixed(2),
      r.liabilityAfter.toFixed(2),
    ]).toEqual(["-15000.00", "30000.00", "30000.00"]);
    // Balanced: asset change − liability change = adjustment.
    expect(r.assetChange.minus(r.liabilityChange).toFixed(2)).toBe(
      r.adjustment.toFixed(2),
    );
  });

  it("flags an expected loss and needs an estimate", () => {
    const r = contractRecognition(
      {
        contractValue: "100000",
        estimatedCost: "90000",
        costToDate: "110000",
        revenueToDate: "0",
        assetBalance: "0",
        liabilityBalance: "0",
      },
      2,
    );
    expect(r.percentComplete.toFixed()).toBe("100");
    expect(r.expectedLoss?.toFixed()).toBe("10000");
    expect(
      contractRecognition(
        {
          contractValue: "1",
          estimatedCost: "0",
          costToDate: "0",
          revenueToDate: "0",
          assetBalance: "0",
          liabilityBalance: "0",
        },
        2,
      ).issues[0],
    ).toMatch(/Set a budget/);
  });
});
