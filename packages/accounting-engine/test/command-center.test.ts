import { describe, expect, it } from "vitest";
import {
  cashRunway,
  commandBalances,
  commandFigures,
  customerSegments,
  explainMetric,
  periodChange,
  previousPeriodOf,
  trendForecast,
} from "../src";

const pl = [
  {
    type: "REVENUE",
    subtype: "OPERATING_REVENUE",
    debit: "0",
    credit: "100000",
  },
  { type: "REVENUE", subtype: "OTHER_INCOME", debit: "0", credit: "2000" },
  { type: "EXPENSE", subtype: "COST_OF_SALES", debit: "40000", credit: "0" },
  { type: "EXPENSE", subtype: "PAYROLL_EXPENSE", debit: "20000", credit: "0" },
  {
    type: "EXPENSE",
    subtype: "OPERATING_EXPENSE",
    debit: "10000",
    credit: "1000",
  },
  { type: "EXPENSE", subtype: "DEPRECIATION", debit: "3000", credit: "0" },
  { type: "EXPENSE", subtype: "INTEREST_EXPENSE", debit: "1000", credit: "0" },
  { type: "EXPENSE", subtype: "TAX_EXPENSE", debit: "5000", credit: "0" },
  { type: "EXPENSE", subtype: null, debit: "500", credit: "0" },
];

describe("commandFigures", () => {
  it("builds gross profit, EBITDA and net profit", () => {
    const f = commandFigures(pl);
    expect(f.revenue.toFixed()).toBe("100000");
    expect(f.grossProfit.toFixed()).toBe("60000");
    expect(f.operatingExpenses.toFixed()).toBe("29000");
    expect(f.netProfit.toFixed()).toBe("23500");
    expect(f.ebitda.toFixed()).toBe("32500");
  });
});

describe("commandBalances", () => {
  it("reads cash, what is owed both ways, tax and working capital", () => {
    const b = commandBalances([
      { type: "ASSET", subtype: "BANK", debit: "50000", credit: "10000" },
      {
        type: "ASSET",
        subtype: "ACCOUNTS_RECEIVABLE",
        debit: "30000",
        credit: "0",
      },
      { type: "ASSET", subtype: "TAX_RECEIVABLE", debit: "2000", credit: "0" },
      { type: "ASSET", subtype: "FIXED_ASSET", debit: "90000", credit: "0" },
      {
        type: "LIABILITY",
        subtype: "ACCOUNTS_PAYABLE",
        debit: "0",
        credit: "15000",
      },
      { type: "LIABILITY", subtype: "TAX_PAYABLE", debit: "0", credit: "6000" },
      {
        type: "LIABILITY",
        subtype: "LONG_TERM_DEBT",
        debit: "0",
        credit: "40000",
      },
    ]);
    expect(b.cash.toFixed()).toBe("40000");
    expect(b.payables.toFixed()).toBe("15000");
    expect(b.taxLiabilities.toFixed()).toBe("4000");
    expect(b.workingCapital.toFixed()).toBe("51000");
  });
});

describe("runway, change, periods and trend", () => {
  it("gives months of cash only while cash falls", () => {
    expect(
      cashRunway("60000", ["-10000", "-20000", "0"]).months!.toFixed(1),
    ).toBe("6.0");
    expect(cashRunway("60000", ["5000"]).months).toBeNull();
  });
  it("compares with the period before", () => {
    expect(periodChange("120", "100").percent!.toFixed(1)).toBe("20.0");
    expect(periodChange("5", "0").percent).toBeNull();
    expect(previousPeriodOf("2026-04-01", "2026-06-30")).toEqual({
      from: "2026-01-01",
      to: "2026-03-31",
    });
  });
  it("carries the straight-line trend forward", () => {
    expect(
      trendForecast(["100", "110", "120"], 2)!.map((d) => d.toFixed(0)),
    ).toEqual(["130", "140"]);
    expect(trendForecast(["100"], 2)).toBeNull();
  });
});

describe("customerSegments", () => {
  it("marks the customers making the first 80% as key and splits by country", () => {
    const s = customerSegments(
      [
        { id: "a", revenue: "700", countryCode: "IN" },
        { id: "b", revenue: "200", countryCode: "US" },
        { id: "c", revenue: "100", countryCode: null },
      ],
      "IN",
    );
    expect(s.get("a")).toEqual(["KEY", "DOMESTIC"]);
    expect(s.get("b")).toEqual(["KEY", "INTERNATIONAL"]);
    expect(s.get("c")).toEqual(["OTHER", "DOMESTIC"]);
  });
});

describe("explainMetric", () => {
  const acc = (
    code: string,
    type: string,
    subtype: string | null,
    current: string,
    previous: string,
  ) => ({
    accountId: code,
    code,
    name: `Account ${code}`,
    type,
    subtype,
    current,
    previous,
  });
  it("ranks what moved net profit and says what to look into", () => {
    const e = explainMetric("netProfit", [
      acc("4100", "REVENUE", "OPERATING_REVENUE", "80000", "100000"),
      acc("6200", "EXPENSE", "OPERATING_EXPENSE", "15000", "10000"),
      acc("6300", "EXPENSE", "OPERATING_EXPENSE", "1000", "1000"),
    ]);
    expect(e.current.toFixed()).toBe("64000");
    expect(e.change.toFixed()).toBe("-25000");
    expect(e.percent!.toFixed(1)).toBe("-28.1");
    expect(
      e.contributors.map((c) => [
        c.code,
        c.change.toFixed(),
        c.share!.toFixed(1),
      ]),
    ).toEqual([
      ["4100", "-20000", "-80.0"],
      ["6200", "-5000", "-20.0"],
    ]);
    expect(e.investigate[0]).toMatch(/^4100 Account 4100 fell by 20000/);
    expect(e.actions).toHaveLength(2);
  });
  it("treats operating expenses as the cost itself", () => {
    const e = explainMetric("operatingExpenses", [
      acc("6200", "EXPENSE", "OPERATING_EXPENSE", "15000", "10000"),
      acc("4100", "REVENUE", "OPERATING_REVENUE", "1", "2"),
    ]);
    expect(e.change.toFixed()).toBe("5000");
    expect(e.investigate[0]).toMatch(/rose by 5000/);
  });
});
