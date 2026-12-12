import { describe, expect, it } from "vitest";
import { bankRelationships, facilityIssues, treasuryRisks } from "../src";

describe("bank relationships", () => {
  const balances = new Map<string, string>([
    ["a1", "800000"],
    ["a2", "-150000"],
    ["b1", "200000"],
    ["c1", "50000"],
  ]);
  const loans = new Map<string, string>([["l1", "900000"]]);
  const banks = [
    {
      id: "hdfc",
      name: "HDFC Bank",
      accountIds: ["a1", "a2"],
      loanIds: ["l1"],
      annualFees: "25000",
      facilities: [
        {
          id: "f1",
          kind: "OVERDRAFT" as const,
          limit: "200000",
          drawn: "0",
          annualRate: "11",
          renewalDate: "2027-01-20",
        },
        {
          id: "f2",
          kind: "TERM_LOAN" as const,
          limit: "1000000",
          drawn: "0",
          annualRate: "10",
          renewalDate: null,
        },
        {
          id: "f3",
          kind: "BANK_GUARANTEE" as const,
          limit: "100000",
          drawn: "90000",
          annualRate: null,
          renewalDate: "2026-12-01",
        },
      ],
    },
    {
      id: "sbi",
      name: "State Bank",
      accountIds: ["b1"],
      loanIds: [],
      annualFees: "5000",
      facilities: [],
    },
    {
      id: "new",
      name: "New Bank",
      accountIds: [],
      loanIds: [],
      annualFees: "0",
      facilities: [],
    },
  ];

  it("works out cash, facility use from the books, renewals and flags", () => {
    const r = bankRelationships({
      banks,
      balances,
      loans,
      today: "2026-12-12",
    });
    const [hdfc, sbi, fresh] = r.banks;
    expect(hdfc).toMatchObject({
      cash: "800000.00",
      overdrawn: "150000.00",
      borrowed: "900000.00",
      limit: "1300000.00",
      drawn: "1140000.00",
      available: "160000.00",
      utilisation: "87.7",
    });
    expect(
      hdfc.facilities.map((f) => [f.kind, f.drawn, f.utilisation, f.renewal]),
    ).toEqual([
      ["OVERDRAFT", "150000.00", "75.0", "DUE"],
      ["TERM_LOAN", "900000.00", "90.0", null],
      ["BANK_GUARANTEE", "90000.00", "90.0", "OVERDUE"],
    ]);
    // Cash 8L + 2L + 0.5L unlinked = 10.5L; HDFC 8L = 76.2%.
    expect(hdfc.cashShare).toBe("76.2");
    expect(hdfc.flags).toEqual([
      "RENEWAL_OVERDUE",
      "HIGH_UTILISATION",
      "CASH_CONCENTRATION",
    ]);
    expect(sbi.flags).toEqual([]);
    expect(fresh.flags).toEqual(["NO_ACCOUNTS"]);
    expect(r.totals).toMatchObject({
      cash: "1000000.00",
      cashNotLinked: "50000.00",
      borrowed: "900000.00",
      fees: "30000.00",
      renewalsDue: 2,
    });
  });

  it("checks facilities", () => {
    expect(
      facilityIssues({
        kind: "OVERDRAFT",
        limit: "100000",
        drawn: "0",
        annualRate: "10.5",
        renewalDate: "2027-03-31",
      }),
    ).toEqual([]);
    expect(
      facilityIssues({
        kind: "CARD",
        limit: "0",
        drawn: "5",
        annualRate: "120",
        renewalDate: "31/03/2027",
      }),
    ).toHaveLength(4);
    expect(
      facilityIssues({
        kind: "CARD",
        limit: "100",
        drawn: "150",
        annualRate: null,
        renewalDate: null,
      }),
    ).toEqual(["The amount used cannot be more than the limit."]);
  });
});

describe("treasury risks", () => {
  it("rates each risk and the worst overall", () => {
    const r = treasuryRisks({
      largestBankShare: { name: "HDFC Bank", share: "76.2" },
      facilities: { limit: "1300000", drawn: "1140000", overdue: 1, due: 1 },
      covenants: { breached: 0, atRisk: 1, active: 2 },
      debt: { total: "900000", dueWithinYear: "300000", cash: "1050000" },
      fx: [
        { currency: "USD", net: "400000" },
        { currency: "EUR", net: "-100000" },
      ],
      netWorth: "2000000",
    });
    expect(r.risks.map((x) => [x.key, x.level])).toEqual([
      ["BANK_CONCENTRATION", "MEDIUM"],
      ["FACILITY_HEADROOM", "HIGH"],
      ["FACILITY_RENEWALS", "HIGH"],
      ["COVENANTS", "MEDIUM"],
      ["REFINANCING", "LOW"],
      ["FX_POSITION", "MEDIUM"],
    ]);
    // 10% of (4L + 1L) = 50,000 = 2.5% of net worth.
    expect(r.risks[5].value).toBe("2.5% of net worth");
    expect(r.risks[5].detail).toContain("USD");
    expect(r.overall).toBe("HIGH");

    const calm = treasuryRisks({
      largestBankShare: null,
      facilities: { limit: "0", drawn: "0", overdue: 0, due: 0 },
      covenants: { breached: 0, atRisk: 0, active: 0 },
      debt: { total: "0", dueWithinYear: "0", cash: "0" },
      fx: [],
      netWorth: "0",
    });
    expect(calm.overall).toBe("LOW");
    const due = treasuryRisks({
      largestBankShare: null,
      facilities: { limit: "0", drawn: "0", overdue: 0, due: 0 },
      covenants: { breached: 1, atRisk: 0, active: 1 },
      debt: { total: "1000000", dueWithinYear: "700000", cash: "100000" },
      fx: [],
      netWorth: "0",
    });
    expect(due.risks.find((x) => x.key === "REFINANCING")!.level).toBe("HIGH");
    expect(due.risks.find((x) => x.key === "COVENANTS")!.level).toBe("HIGH");
  });
});
