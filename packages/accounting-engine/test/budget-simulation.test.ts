import { describe, expect, it } from "vitest";
import { budgetSimulation } from "../src/budget-simulation";

const months = [
  "2027-04",
  "2027-05",
  "2027-06",
  "2027-07",
  "2027-08",
  "2027-09",
  "2027-10",
  "2027-11",
  "2027-12",
  "2028-01",
  "2028-02",
  "2028-03",
];
const budget = {
  months,
  revenue: months.map(() => "1000.00"),
  expenses: months.map(() => "800.00"),
};

describe("budget simulation", () => {
  it("sets each projected month against the budget and totals the months both cover", () => {
    const scenario = [
      { month: "2027-03", revenue: "900", otherIncome: "0", netProfit: "100" },
      {
        month: "2027-04",
        revenue: "1100",
        otherIncome: "50",
        netProfit: "250",
      },
      { month: "2027-05", revenue: "850", otherIncome: "0", netProfit: "50" },
    ];
    const noChange = scenario.map((m) => ({
      ...m,
      revenue: "1000",
      otherIncome: "0",
      netProfit: "200",
    }));
    const r = budgetSimulation({ scenario, noChange, budget });
    expect(r.outsideBudget).toEqual(["2027-03"]);
    expect(r.notProjected).toEqual(months.slice(2));
    expect(r.months.map((m) => m.month)).toEqual(["2027-04", "2027-05"]);
    const apr = r.months[0];
    // Revenue counts other income; expenses are everything between revenue and net profit.
    expect(apr.scenario).toEqual({
      revenue: "1150.00",
      expenses: "900.00",
      net: "250.00",
    });
    expect(apr.revenue).toMatchObject({ variance: "150.00", favourable: true });
    expect(apr.expenses).toMatchObject({
      variance: "100.00",
      favourable: false,
    });
    expect(apr.net).toMatchObject({
      budget: "200.00",
      variance: "50.00",
      percent: "25.0",
      favourable: true,
    });
    expect(apr.noChange).toEqual({
      revenue: "1000.00",
      expenses: "800.00",
      net: "200.00",
    });
    const may = r.months[1];
    expect(may.net).toMatchObject({ variance: "-150.00", favourable: false });
    expect(r.totals.budget).toEqual({
      revenue: "2000.00",
      expenses: "1600.00",
      net: "400.00",
    });
    expect(r.totals.scenario).toEqual({
      revenue: "2000.00",
      expenses: "1700.00",
      net: "300.00",
    });
    expect(r.totals.noChange?.net).toBe("400.00");
    expect(r.totals.net).toMatchObject({
      variance: "-100.00",
      favourable: false,
    });
    expect(r.shortfalls).toEqual([{ month: "2027-05", amount: "150.00" }]);
    expect(r.netShortfall).toBe("100.00");
  });

  it("orders shortfalls by size and reports none when the scenario beats the budget", () => {
    const scenario = [
      { month: "2027-06", revenue: "1000", otherIncome: "0", netProfit: "150" },
      { month: "2027-07", revenue: "1000", otherIncome: "0", netProfit: "100" },
    ];
    const r = budgetSimulation({ scenario, budget, scale: 0 });
    expect(r.shortfalls).toEqual([
      { month: "2027-07", amount: "100" },
      { month: "2027-06", amount: "50" },
    ]);
    expect(r.totals.noChange).toBeNull();
    const better = budgetSimulation({
      scenario: [
        {
          month: "2027-06",
          revenue: "1200",
          otherIncome: "0",
          netProfit: "300",
        },
      ],
      budget,
    });
    expect(better.shortfalls).toEqual([]);
    expect(better.netShortfall).toBe("0.00");
  });

  it("compares nothing when the scenario and the budget do not overlap", () => {
    const r = budgetSimulation({
      scenario: [
        { month: "2029-01", revenue: "1", otherIncome: "0", netProfit: "1" },
      ],
      budget,
    });
    expect(r.months).toEqual([]);
    expect(r.outsideBudget).toEqual(["2029-01"]);
    expect(r.totals.budget.net).toBe("0.00");
    expect(r.netShortfall).toBe("0.00");
  });

  it("refuses a budget whose months and amounts do not line up", () => {
    expect(() =>
      budgetSimulation({
        scenario: [],
        budget: { months, revenue: ["1"], expenses: [] },
      }),
    ).toThrow(/same length/);
  });
});
