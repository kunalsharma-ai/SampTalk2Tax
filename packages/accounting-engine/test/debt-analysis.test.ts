import { describe, expect, it } from "vitest";
import {
  compareFinancing,
  covenantFacts,
  CovenantFacts,
  covenantIssues,
  D,
  loanSchedule,
  MonthFigures,
  nextCovenantTest,
  refinanceAnalysis,
  testCovenant,
} from "../src";

const z = new D(0);
function fig(
  month: string,
  x: Partial<Record<keyof MonthFigures, string>>,
): MonthFigures {
  const d = (k: keyof MonthFigures) =>
    new D((x[k] as string | undefined) ?? "0");
  return {
    month,
    from: `${month}-01`,
    to: `${month}-28`,
    days: 28,
    operatingRevenue: d("operatingRevenue"),
    otherIncome: z,
    costOfSales: d("costOfSales"),
    operatingExpenses: d("operatingExpenses"),
    payroll: z,
    depreciation: d("depreciation"),
    interest: d("interest"),
    incomeTax: z,
    otherExpenses: z,
    cash: d("cash"),
    receivables: d("receivables"),
    inventory: z,
    otherCurrentAssets: z,
    nonCurrentAssets: d("nonCurrentAssets"),
    payables: d("payables"),
    otherCurrentLiabilities: z,
    nonCurrentLiabilities: d("nonCurrentLiabilities"),
    cashChange: z,
  };
}

const facts: CovenantFacts = {
  from: "2026-01-01",
  to: "2026-12-12",
  ebitda: "1200000.00",
  operatingProfit: "1000000.00",
  interest: "200000.00",
  debtService: "600000.00",
  totalDebt: "3000000.00",
  netWorth: "2000000.00",
  currentAssets: "1500000.00",
  currentLiabilities: "1000000.00",
  cash: "400000.00",
};

describe("debt analysis", () => {
  it("builds covenant facts from twelve months and the loans", () => {
    const months = Array.from({ length: 12 }, (_, i) =>
      fig(`2026-${String(i + 1).padStart(2, "0")}`, {
        operatingRevenue: "300000",
        costOfSales: "150000",
        operatingExpenses: "66667",
        depreciation: "16667",
        interest: "15000",
      }),
    );
    months[11] = {
      ...months[11],
      cash: new D(400000),
      receivables: new D(600000),
      nonCurrentAssets: new D(4000000),
      payables: new D(500000),
      nonCurrentLiabilities: new D(2500000),
    };
    const f = covenantFacts(months, {
      totalDebt: "3000000",
      debtService: "600000",
    });
    expect(f.operatingProfit).toBe("999996.00");
    expect(f.ebitda).toBe("1200000.00");
    expect(f.interest).toBe("180000.00");
    expect(f.netWorth).toBe("2000000.00");
    expect(f.currentAssets).toBe("1000000.00");
    expect(f.from).toBe("2026-01-01");
  });

  it("tests each kind of covenant with headroom and a warning band", () => {
    const t = (
      kind: Parameters<typeof testCovenant>[0]["kind"],
      threshold: string,
    ) => testCovenant({ kind, threshold, facts });
    expect(t("DEBT_TO_EQUITY", "2")).toMatchObject({
      value: "1.50",
      status: "MET",
      headroom: "25.0",
    });
    expect(t("LEVERAGE", "2.5")).toMatchObject({
      value: "2.50",
      status: "AT_RISK",
      headroom: "0.0",
    });
    expect(t("DSCR", "1.25")).toMatchObject({
      value: "2.00",
      status: "MET",
      headroom: "60.0",
    });
    expect(t("INTEREST_COVER", "6")).toMatchObject({
      value: "5.00",
      status: "BREACHED",
    });
    expect(t("INTEREST_COVER", "6").reason).toContain("at least 6.00");
    expect(t("CURRENT_RATIO", "1.4")).toMatchObject({
      value: "1.50",
      status: "AT_RISK",
      headroom: "7.1",
    });
    expect(t("MIN_NET_WORTH", "1500000")).toMatchObject({
      value: "2000000.00",
      status: "MET",
      headroom: "33.3",
    });
    expect(t("MIN_CASH", "500000")).toMatchObject({
      value: "400000.00",
      status: "BREACHED",
      headroom: "-20.0",
    });
    // Negative EBITDA with loans breaches a leverage cap; no interest means interest cover is met.
    expect(
      testCovenant({
        kind: "LEVERAGE",
        threshold: "3",
        facts: { ...facts, ebitda: "-10.00" },
      }).status,
    ).toBe("BREACHED");
    expect(
      testCovenant({
        kind: "INTEREST_COVER",
        threshold: "3",
        facts: { ...facts, interest: "0.00" },
      }).status,
    ).toBe("MET");
  });

  it("checks covenants and dates the next test", () => {
    expect(
      covenantIssues({
        kind: "DSCR",
        threshold: "1.25",
        warnPercent: 10,
        frequency: "QUARTERLY",
      }),
    ).toEqual([]);
    expect(
      covenantIssues({
        kind: "NOPE",
        threshold: "x",
        warnPercent: 80,
        frequency: "DAILY",
      }),
    ).toHaveLength(4);
    expect(
      covenantIssues({
        kind: "DSCR",
        threshold: "0",
        warnPercent: 10,
        frequency: "ANNUAL",
      }),
    ).toEqual(["A ratio limit must be more than zero."]);
    expect(nextCovenantTest("QUARTERLY", "2026-12-12", 4)).toBe("2026-12-31");
    expect(nextCovenantTest("QUARTERLY", "2026-12-31", 4)).toBe("2027-03-31");
    expect(nextCovenantTest("HALF_YEARLY", "2026-10-01", 4)).toBe("2027-03-31");
    expect(nextCovenantTest("ANNUAL", "2026-03-31", 4)).toBe("2027-03-31");
    expect(nextCovenantTest("ANNUAL", "2026-03-30", 1)).toBe("2026-12-31");
  });

  it("compares financing options on full cost and on covenants once taken", () => {
    const r = compareFinancing({
      start: "2026-12-12",
      facts,
      options: [
        {
          name: "Bank term loan",
          principal: "1000000",
          annualRate: "10",
          months: 36,
          method: "EMI",
          feePercent: "1",
          fixedFees: "0",
        },
        {
          name: "NBFC loan",
          principal: "1000000",
          annualRate: "9.5",
          months: 36,
          method: "EMI",
          feePercent: "3",
          fixedFees: "5000",
        },
        {
          name: "Broken",
          principal: "1000000",
          annualRate: "10",
          months: 0,
          method: "EMI",
          feePercent: "1",
          fixedFees: "0",
        },
      ],
    });
    const [bank, nbfc, broken] = r.options;
    const rows = loanSchedule(
      {
        principal: "1000000",
        annualRate: "10",
        months: 36,
        method: "EMI",
        disbursementDate: "2026-12-12",
        firstDueDate: "2027-01-01",
      },
      2,
    );
    expect(bank.installment).toBe(rows[0].payment);
    expect(bank.fees).toBe("10000.00");
    expect(new D(bank.totalCost)).toEqual(
      rows.reduce((t, x) => t.plus(x.interest), new D(0)).plus(10000),
    );
    expect(nbfc.fees).toBe("35000.00");
    // A lower rate, but the fees make it dearer.
    expect(new D(nbfc.totalInterest).lessThan(bank.totalInterest)).toBe(true);
    expect(r.cheapest).toBe("Bank term loan");
    expect(r.lowestRate).toBe("Bank term loan");
    // Effective rate is above the headline rate once fees count.
    expect(new D(bank.effectiveRate).greaterThan(10.4)).toBe(true);
    expect(new D(bank.effectiveRate).lessThan(11.5)).toBe(true);
    // 12,00,000 EBITDA / (6,00,000 + first-year service); leverage (30L + 10L) / 12L.
    expect(bank.dscrAfter).toBe(
      new D(1200000)
        .dividedBy(new D(600000).plus(bank.firstYearService))
        .toDecimalPlaces(2, D.ROUND_HALF_UP)
        .toFixed(2),
    );
    expect(bank.leverageAfter).toBe("3.33");
    expect(broken.issues).toEqual(["The term must be 1 to 480 months"]);
  });

  it("works out refinancing to its break-even month", () => {
    const old = loanSchedule(
      {
        principal: "2000000",
        annualRate: "12",
        months: 48,
        method: "EMI",
        disbursementDate: "2025-12-10",
        firstDueDate: "2026-01-01",
      },
      2,
    );
    const remaining = old.slice(12);
    const balance = old[11].closing;
    const good = refinanceAnalysis({
      remaining,
      balance,
      newRate: "9",
      newMonths: 36,
      method: "EMI",
      prepaymentPercent: "2",
      fees: "10000",
      start: "2026-12-15",
    });
    expect(good.issues).toEqual([]);
    expect(good.recommendation).toBe("REFINANCE");
    expect(good.costs).toBe(
      new D(balance)
        .times(0.02)
        .toDecimalPlaces(2, D.ROUND_HALF_UP)
        .plus(10000)
        .toFixed(2),
    );
    expect(new D(good.netSaving!).greaterThan(0)).toBe(true);
    expect(good.breakEvenMonth).toBeGreaterThan(1);
    expect(good.breakEvenMonth).toBeLessThan(36);
    expect(new D(good.monthlyChange!).isNegative()).toBe(true);

    const longer = refinanceAnalysis({
      remaining,
      balance,
      newRate: "11.5",
      newMonths: 84,
      method: "EMI",
      prepaymentPercent: "2",
      fees: "10000",
      start: "2026-12-15",
    });
    expect(longer.recommendation).toBe("KEEP");
    expect(longer.reason).toContain("longer term");
    expect(
      refinanceAnalysis({
        remaining: [],
        balance: "0",
        newRate: "9",
        newMonths: 12,
        method: "EMI",
        prepaymentPercent: "20",
        fees: "0",
        start: "2026-12-15",
      }).issues,
    ).toHaveLength(2);
  });
});
