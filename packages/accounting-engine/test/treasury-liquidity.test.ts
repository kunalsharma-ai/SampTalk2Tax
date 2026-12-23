import { describe, expect, it } from "vitest";
import {
  bankVisibility,
  cashAllocation,
  cashReserve,
  D,
  DEFAULT_TREASURY_POLICY,
  liquidityPosition,
  MonthFigures,
  predictShortage,
  shortageLevers,
  treasuryPolicyIssues,
  workingCapital,
  workingCapitalPlan,
} from "../src";

const z = new D(0);
function fig(
  month: string,
  days: number,
  x: Partial<Record<keyof MonthFigures, string>>,
): MonthFigures {
  const d = (k: keyof MonthFigures) =>
    new D((x[k] as string | undefined) ?? "0");
  return {
    month,
    from: `${month}-01`,
    to: `${month}-${days}`,
    days,
    operatingRevenue: d("operatingRevenue"),
    otherIncome: z,
    costOfSales: d("costOfSales"),
    operatingExpenses: d("operatingExpenses"),
    payroll: d("payroll"),
    depreciation: d("depreciation"),
    interest: d("interest"),
    incomeTax: z,
    otherExpenses: z,
    cash: d("cash"),
    receivables: d("receivables"),
    inventory: d("inventory"),
    otherCurrentAssets: z,
    nonCurrentAssets: z,
    payables: d("payables"),
    otherCurrentLiabilities: d("otherCurrentLiabilities"),
    nonCurrentLiabilities: z,
    cashChange: d("cashChange"),
  };
}

describe("treasury liquidity", () => {
  const flows = ["2026-09", "2026-10", "2026-11"].map((m) =>
    fig(m, 30, {
      operatingRevenue: "300000",
      costOfSales: "120000",
      operatingExpenses: "90000",
      payroll: "60000",
      depreciation: "10000",
      interest: "5000",
      cashChange: "-20000",
    }),
  );
  const today = fig("2026-12", 12, {
    cash: "500000",
    receivables: "450000",
    inventory: "240000",
    payables: "120000",
    otherCurrentLiabilities: "80000",
  });

  it("works out working capital days and ratios from complete months", () => {
    const wc = workingCapital(today, flows);
    // 90 days: revenue 9,00,000 -> 10,000 a day; DSO 4,50,000 / 10,000 = 45.
    expect(wc.dailyRevenue).toBe("10000.00");
    expect(wc.dso).toBe("45.0");
    // Supplier spend = 120000 + 90000 - 60000 - 10000 = 140000 a month -> 4,666.67 a day; DPO 1,20,000 / 4,666.67 = 25.7.
    expect(wc.dpo).toBe("25.7");
    // Cost of sales 4,000 a day; DIO 60.
    expect(wc.dio).toBe("60.0");
    expect(wc.cashConversionCycle).toBe("79.3");
    // Cash costs: 120000 + 90000 - 10000 + 5000 = 205000.
    expect(wc.monthlyCashCosts).toBe("205000.00");
    expect(wc.monthlyCashChange).toBe("-20000.00");
    expect(wc.workingCapital).toBe("990000.00");
    expect(wc.currentRatio).toBe("5.95");
    expect(wc.quickRatio).toBe("4.75");
    expect(wc.cashRatio).toBe("2.50");
  });

  it("recommends a reserve and judges the position against it and the forecast", () => {
    const r = cashReserve({
      monthlyCashCosts: "205000",
      reserveMonths: 2,
      debtDue90: "60000",
    });
    expect(r.recommended).toBe("470000.00");
    expect(r.components.map((c) => c.amount)).toEqual([
      "410000.00",
      "60000.00",
    ]);
    const ok = liquidityPosition({
      cash: "500000",
      reserve: r.recommended,
      monthlyCashCosts: "205000",
      monthlyCashChange: "-20000",
      belowZero: null,
      belowReserve: null,
    });
    expect(ok.status).toBe("HEALTHY");
    expect(ok.headroom).toBe("30000.00");
    expect(ok.coverMonths).toBe("2.4");
    expect(ok.runwayMonths).toBe("25.0");
    expect(
      liquidityPosition({
        cash: "500000",
        reserve: "470000",
        monthlyCashCosts: "1",
        monthlyCashChange: "0",
        belowZero: null,
        belowReserve: "2027-01-05",
      }).status,
    ).toBe("WATCH");
    expect(
      liquidityPosition({
        cash: "400000",
        reserve: "470000",
        monthlyCashCosts: "1",
        monthlyCashChange: "0",
        belowZero: null,
        belowReserve: null,
      }).status,
    ).toBe("WATCH");
    const short = liquidityPosition({
      cash: "500000",
      reserve: "470000",
      monthlyCashCosts: "1",
      monthlyCashChange: "0",
      belowZero: "2027-02-01",
      belowReserve: "2027-01-05",
    });
    expect(short.status).toBe("SHORTAGE");
    expect(short.reasons[0]).toContain("2027-02-01");
  });

  it("predicts a shortage once loan installments come off the forecast, and finds levers", () => {
    const days = [
      { date: "2026-12-13", base: "500000", low: "480000" },
      { date: "2026-12-20", base: "420000", low: "380000" },
      { date: "2026-12-27", base: "350000", low: "300000" },
      { date: "2027-01-03", base: "360000", low: "310000" },
    ];
    const p = predictShortage({
      today: "2026-12-12",
      days,
      reserve: "300000",
      extraOutflows: [{ date: "2026-12-20", amount: "60000", label: "EMI" }],
    });
    expect(p.days.map((d) => d.base)).toEqual([
      "500000.00",
      "360000.00",
      "290000.00",
      "300000.00",
    ]);
    expect(p.belowReserve).toEqual({ base: "2026-12-27", low: "2026-12-27" });
    expect(p.belowZero).toEqual({ base: null, low: null });
    expect(p.lowest).toEqual({
      date: "2026-12-27",
      base: "290000.00",
      low: "240000.00",
    });
    expect(p.shortfall).toBe("10000.00");
    expect(p.daysUntil).toBe(15);
    expect(p.extraOutflows).toBe("60000.00");

    const l = shortageLevers({
      shortageDate: p.belowReserve.base,
      today: "2026-12-12",
      shortfall: p.shortfall,
      receivables: [
        {
          id: "r1",
          number: "INV-1",
          contactName: "Asha",
          dueDate: "2026-11-30",
          expected: "2027-01-10",
          open: "8000",
        },
        {
          id: "r2",
          number: "INV-2",
          contactName: "Bala",
          dueDate: "2026-12-20",
          expected: "2027-01-02",
          open: "25000",
        },
        {
          id: "r3",
          number: "INV-3",
          contactName: "Chitra",
          dueDate: "2027-01-15",
          expected: "2027-01-20",
          open: "90000",
        },
      ],
      payables: [
        {
          id: "p1",
          number: "BILL-1",
          contactName: "Dev",
          dueDate: "2026-12-22",
          expected: "2026-12-22",
          open: "5000",
        },
      ],
    });
    // Largest first; INV-2 alone covers the 10,000 shortfall. INV-3 is not due before the shortage.
    expect(l.levers.map((x) => x.number)).toEqual(["INV-2"]);
    expect(l.coversShortfall).toBe(true);
    const none = shortageLevers({
      shortageDate: "2026-12-27",
      today: "2026-12-12",
      shortfall: "50000",
      receivables: [
        {
          id: "r1",
          number: "INV-1",
          contactName: "Asha",
          dueDate: "2026-11-30",
          expected: "2027-01-10",
          open: "8000",
        },
      ],
      payables: [
        {
          id: "p1",
          number: "BILL-1",
          contactName: "Dev",
          dueDate: "2026-12-22",
          expected: "2026-12-22",
          open: "5000",
        },
      ],
    });
    expect(none.levers.map((x) => x.kind)).toEqual([
      "CHASE_RECEIVABLE",
      "MOVE_PAYMENT",
    ]);
    expect(none.covered).toBe("13000.00");
    expect(none.coversShortfall).toBe(false);
  });

  it("shows how current each bank balance is", () => {
    const v = bankVisibility(
      [
        {
          id: "a",
          code: "1110",
          name: "Main",
          kind: "BANK",
          currency: "INR",
          balance: "400000",
          functionalBalance: "400000",
          statementLines: 10,
          unmatchedLines: 0,
          lastStatementDate: "2026-12-10",
          lastReconciledDate: "2026-11-30",
          feed: null,
        },
        {
          id: "b",
          code: "1111",
          name: "Old",
          kind: "BANK",
          currency: "INR",
          balance: "100000",
          functionalBalance: "100000",
          statementLines: 4,
          unmatchedLines: 2,
          lastStatementDate: "2026-10-01",
          lastReconciledDate: null,
          feed: { status: "PAUSED", lastDeliveryAt: null },
        },
        {
          id: "c",
          code: "1112",
          name: "Empty",
          kind: "BANK",
          currency: "INR",
          balance: "-5000",
          functionalBalance: "-5000",
          statementLines: 0,
          unmatchedLines: 0,
          lastStatementDate: null,
          lastReconciledDate: null,
          feed: null,
        },
        {
          id: "d",
          code: "1100",
          name: "Petty cash",
          kind: "CASH",
          currency: "INR",
          balance: "5000",
          functionalBalance: "5000",
          statementLines: 0,
          unmatchedLines: 0,
          lastStatementDate: null,
          lastReconciledDate: null,
          feed: null,
        },
      ],
      "2026-12-12",
      7,
    );
    expect(v.accounts.map((a) => a.flags)).toEqual([
      [],
      [
        "STALE_STATEMENT",
        "NEVER_RECONCILED",
        "UNMATCHED_LINES",
        "FEED_PROBLEM",
      ],
      ["NO_STATEMENT", "NEVER_RECONCILED", "OVERDRAWN"],
      [],
    ]);
    expect(v.total).toBe("500000.00");
    expect(v.current).toBe("405000.00");
    expect(v.currentShare).toBe("81.0");
    expect(v.flagged).toBe(2);
  });

  it("suggests allocations without moving anything", () => {
    const accounts = [
      {
        id: "a",
        name: "Main",
        kind: "BANK" as const,
        balance: "900000",
        functional: true,
        lastActivity: "2026-12-11",
      },
      {
        id: "b",
        name: "Collections",
        kind: "BANK" as const,
        balance: "-20000",
        functional: true,
        lastActivity: "2026-12-11",
      },
      {
        id: "c",
        name: "Old",
        kind: "BANK" as const,
        balance: "30000",
        functional: true,
        lastActivity: "2026-07-01",
      },
    ];
    const r = cashAllocation({
      accounts,
      reserve: "400000",
      needs30: "150000",
      depositStep: "100000",
      today: "2026-12-12",
    });
    expect(r.surplus).toBe("360000.00");
    expect(
      r.suggestions.map((s) => [
        s.kind,
        s.from?.id ?? null,
        s.to?.id ?? null,
        s.amount,
      ]),
    ).toEqual([
      ["COVER_OVERDRAFT", "a", "b", "20000.00"],
      ["PLACE_SURPLUS", "a", null, "300000.00"],
      ["SPREAD_BANKS", "a", null, "172000.00"],
      ["IDLE_ACCOUNT", "c", "a", "30000.00"],
    ]);
    const low = cashAllocation({
      accounts: [accounts[0]],
      reserve: "1000000",
      needs30: "0",
      depositStep: "100000",
      today: "2026-12-12",
    });
    expect(low.suggestions.map((s) => [s.kind, s.amount])).toEqual([
      ["BUILD_RESERVE", "100000.00"],
    ]);
  });

  it("plans working capital improvements and counts receivables once", () => {
    const wc = workingCapital(today, flows);
    const plan = workingCapitalPlan({
      wc,
      policy: { targetDso: 30, targetDpo: 30, targetDio: 45 },
      receivablesOver60: "200000",
      over60Count: 2,
    });
    expect(plan.actions.map((a) => [a.kind, a.cashReleased])).toEqual([
      ["COLLECT_FASTER", "150000.00"],
      ["CHASE_OLD_RECEIVABLES", "200000.00"],
      ["LENGTHEN_SUPPLIER_TERMS", "20066.68"],
      ["REDUCE_STOCK", "60000.00"],
    ]);
    // 200000 (larger receivable lever) + 20066.68 + 60000.
    expect(plan.total).toBe("280066.68");
    expect(
      workingCapitalPlan({
        wc,
        policy: DEFAULT_TREASURY_POLICY,
        receivablesOver60: "0",
        over60Count: 0,
      }).actions.map((a) => a.kind),
    ).toEqual(["LENGTHEN_SUPPLIER_TERMS"]);
    // Nothing owed to suppliers: no terms to lengthen.
    expect(
      workingCapitalPlan({
        wc: { ...wc, payables: "0.00", dpo: "0.0" },
        policy: DEFAULT_TREASURY_POLICY,
        receivablesOver60: "0",
        over60Count: 0,
      }).actions,
    ).toEqual([]);
  });

  it("checks the policy", () => {
    expect(treasuryPolicyIssues(DEFAULT_TREASURY_POLICY)).toEqual([]);
    expect(
      treasuryPolicyIssues({
        ...DEFAULT_TREASURY_POLICY,
        reserveMonths: 0,
        depositStep: "0",
        targetDso: 1.5,
      }),
    ).toHaveLength(3);
  });
});
