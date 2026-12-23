import { describe, expect, it } from "vitest";
import {
  compareModelRuns,
  modelBreakEven,
  modelIssues,
  modelOpeningFromBalances,
  modelSensitivity,
  rollUpModel,
  runFinancialModel,
  shiftModelMonth,
  unitEconomics,
  type ModelAssumptions,
  type ModelOpening,
} from "../src/financial-model";

const O: ModelOpening = {
  cash: "500000",
  receivables: "200000",
  inventory: "50000",
  fixedAssets: "300000",
  otherAssets: "20000",
  payables: "80000",
  taxPayable: "10000",
  debt: "400000",
  otherLiabilities: "30000",
};
const A: ModelAssumptions = {
  startMonth: "2027-04",
  months: 24,
  monthlyRevenue: "300000",
  revenueGrowthPercent: "2",
  grossMarginPercent: "60",
  opex: [{ name: "Rent", monthly: "40000", yearlyIncreasePercent: "10" }],
  headcount: [
    {
      role: "Engineers",
      count: 3,
      monthlyCostPerHead: "30000",
      fromMonth: "2027-04",
      toMonth: null,
    },
    {
      role: "Sales",
      count: 2,
      monthlyCostPerHead: "25000",
      fromMonth: "2027-10",
      toMonth: "2028-03",
    },
  ],
  capex: [
    {
      name: "Servers",
      amount: "120000",
      month: "2027-06",
      usefulLifeMonths: 24,
    },
  ],
  existingDepreciation: "5000",
  receivableDays: 30,
  inventoryDays: 15,
  payableDays: 20,
  taxRatePercent: "25",
  interestRatePercent: "12",
  debtRepaymentMonthly: "10000",
};

describe("three-statement financial model", () => {
  it("checks assumptions", () => {
    expect(modelIssues(A, O)).toEqual([]);
    expect(
      modelIssues({
        ...A,
        months: 61,
        startMonth: "2027-13",
        headcount: [{ ...A.headcount[0]!, toMonth: "2026-01" }],
      }),
    ).toEqual([
      "Start month must look like 2027-04",
      "Project 1 to 60 months",
      "Engineers: check the months it starts and ends",
    ]);
    expect(shiftModelMonth("2027-11", 3)).toBe("2028-02");
  });

  it("flows every driver through the three statements and balances every month", () => {
    const r = runFinancialModel(O, A);
    expect(r.openingEquity.toFixed(2)).toBe("550000.00");
    expect(r.balanced).toBe(true);
    const m1 = r.months[0]!;
    expect(m1.income.revenue.toFixed(2)).toBe("300000.00");
    expect(m1.income.grossProfit.toFixed(2)).toBe("180000.00");
    expect(m1.income.payroll.toFixed(2)).toBe("90000.00");
    expect(m1.income.ebitda.toFixed(2)).toBe("50000.00");
    expect(m1.income.interest.toFixed(2)).toBe("4000.00");
    // 50,000 - 5,000 depreciation - 4,000 interest = 41,000; tax 25% = 10,250.
    expect(m1.income.netIncome.toFixed(2)).toBe("30750.00");
    expect(m1.balance.receivables.toFixed(2)).toBe("300000.00");
    expect(m1.cashFlow.receivables.toFixed(2)).toBe("-100000.00");
    expect(m1.balance.debt.toFixed(2)).toBe("390000.00");
    expect(m1.cashFlow.closingCash.toFixed(6)).toBe(m1.balance.cash.toFixed(6));
    // Sales staff only from October to March; the server is bought in June and depreciated from July.
    expect(r.months.find((m) => m.month === "2027-10")!.headcount).toBe(5);
    expect(r.months.find((m) => m.month === "2028-04")!.headcount).toBe(3);
    expect(
      r.months
        .find((m) => m.month === "2027-06")!
        .cashFlow.investing.toFixed(2),
    ).toBe("-120000.00");
    expect(
      r.months
        .find((m) => m.month === "2027-07")!
        .income.depreciation.toFixed(2),
    ).toBe("10000.00");
    // Rent rises 10% in the second year.
    expect(r.months[12]!.income.operatingCosts.toFixed(2)).toBe("44000.00");
    // A change in one assumption moves all three statements and still balances.
    const r2 = runFinancialModel(O, { ...A, receivableDays: 60 });
    expect(r2.balanced).toBe(true);
    expect(r2.months[0]!.balance.cash.lt(r.months[0]!.balance.cash)).toBe(true);
    expect(
      r2.months[0]!.income.netIncome.eq(r.months[0]!.income.netIncome),
    ).toBe(true);
  });

  it("rolls months into quarters and fiscal years", () => {
    const r = runFinancialModel(O, A);
    const years = rollUpModel(r.months, "YEAR", 4);
    expect(years.map((y) => [y.period, y.months])).toEqual([
      ["FY2028", 12],
      ["FY2029", 12],
    ]);
    expect(years[0]!.income.revenue.toFixed(2)).toBe(
      r.months
        .slice(0, 12)
        .reduce(
          (s, m) => s.plus(m.income.revenue),
          r.months[0]!.income.revenue.minus(r.months[0]!.income.revenue),
        )
        .toFixed(2),
    );
    expect(years[0]!.cashFlow.closingCash.eq(r.months[11]!.balance.cash)).toBe(
      true,
    );
    expect(rollUpModel(r.months, "QUARTER", 4)[0]!.period).toBe("FY2028-Q1");
  });

  it("ranks drivers by how much they move the result and finds break-even", () => {
    const s = modelSensitivity(O, A, 10);
    // ±10% of revenue and ±10% of a 60% margin move gross profit by the same amount.
    expect(["monthlyRevenue", "grossMarginPercent"]).toContain(
      s.rows[0]!.driver,
    );
    expect(
      s.rows[0]!.netIncomeSwing.gt(
        s.rows.find((x) => x.driver === "opex")!.netIncomeSwing,
      ),
    ).toBe(true);
    expect(
      s.rows
        .find((x) => x.driver === "receivableDays")!
        .netIncomeSwing.toFixed(2),
    ).toBe("0.00");
    expect(
      s.rows.find((x) => x.driver === "receivableDays")!.endingCashSwing.gt(0),
    ).toBe(true);
    const loss = { ...A, monthlyRevenue: "150000", revenueGrowthPercent: "5" };
    const be = modelBreakEven(runFinancialModel(O, loss), loss);
    expect(be.firstProfitableMonth).not.toBeNull();
    expect(be.firstProfitableMonth! > "2027-04").toBe(true);
    // Fixed costs 40,000 + 90,000 + 5,000 + 4,000 = 139,000 at 60% margin.
    expect(be.breakEvenMonthlyRevenue!.toFixed(2)).toBe("231666.67");
  });

  it("works out unit economics and compares versions", () => {
    const u = unitEconomics({
      revenuePerCustomerMonthly: "2000",
      grossMarginPercent: "75",
      monthlyChurnPercent: "2.5",
      acquisitionCost: "15000",
    });
    expect([
      u.contributionPerMonth.toFixed(2),
      u.lifetimeMonths!.toFixed(0),
      u.lifetimeValue!.toFixed(2),
      u.ltvToCac!.toFixed(2),
      u.paybackMonths!.toFixed(1),
      u.healthy,
    ]).toEqual(["1500.00", "40", "60000.00", "4.00", "10.0", true]);
    const c = compareModelRuns(
      runFinancialModel(O, A),
      runFinancialModel(O, { ...A, grossMarginPercent: "65" }),
    );
    expect(c.find((x) => x.metric === "revenue")!.change.toFixed(2)).toBe(
      "0.00",
    );
    expect(c.find((x) => x.metric === "netIncome")!.change.gt(0)).toBe(true);
  });

  it("builds the opening sheet from posted balances", () => {
    expect(
      modelOpeningFromBalances([
        { type: "ASSET", subtype: "BANK", debit: "1000", credit: "200" },
        { type: "ASSET", subtype: "FIXED_ASSET", debit: "500", credit: "0" },
        {
          type: "ASSET",
          subtype: "ACCUMULATED_DEPRECIATION",
          debit: "0",
          credit: "100",
        },
        {
          type: "LIABILITY",
          subtype: "LONG_TERM_DEBT",
          debit: "0",
          credit: "300",
        },
        {
          type: "LIABILITY",
          subtype: "ACCRUED_LIABILITY",
          debit: "0",
          credit: "50",
        },
      ]),
    ).toMatchObject({
      cash: "800.00",
      fixedAssets: "400.00",
      debt: "300.00",
      otherLiabilities: "50.00",
      receivables: "0.00",
    });
  });
});
