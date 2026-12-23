import { describe, expect, it } from "vitest";
import {
  cashPool,
  icInterestDue,
  icLoanBalance,
  icLoanEventIssues,
  icLoanFlags,
  icLoanIssues,
  icLoanLedger,
  intercompanyEliminations,
  poolPolicyIssues,
  type IcLoanEvent,
} from "../src";

const terms = {
  lenderOrgId: "P",
  borrowerOrgId: "S",
  principal: "1000000",
  ratePercent: "10",
  startDate: "2026-04-01",
  maturityDate: "2027-03-31",
};

describe("intercompany loans", () => {
  it("checks the terms", () => {
    expect(icLoanIssues(terms)).toEqual([]);
    expect(
      icLoanIssues({
        ...terms,
        borrowerOrgId: "P",
        principal: "0",
        ratePercent: "60",
        maturityDate: "2026-03-01",
      }),
    ).toEqual([
      "The lender and the borrower must be different companies",
      "Enter the loan amount as an amount above zero",
      "Enter an interest rate from 0 to 50%",
      "The loan must be due back after it starts",
    ]);
  });

  it("works out interest on the balance each day and the balance owed", () => {
    const ev: IcLoanEvent[] = [
      { id: "1", kind: "ADVANCE", date: "2026-04-01", amount: "600000" },
      { id: "2", kind: "ADVANCE", date: "2026-05-01", amount: "400000" },
    ];
    // 600000 for 30 days, then 1000000 for 61 days, at 10% a year.
    const due = icInterestDue(terms, ev, "2026-07-01");
    expect(due).toEqual({
      from: "2026-04-02",
      to: "2026-07-01",
      days: 91,
      amount: (((600000 * 30 + 1000000 * 61) * 0.1) / 365).toFixed(2),
    });
    expect(due.amount).toBe("21643.84");
    const withInterest: IcLoanEvent[] = [
      ...ev,
      { id: "3", kind: "INTEREST", date: "2026-07-01", amount: due.amount },
      { id: "4", kind: "REPAYMENT", date: "2026-08-01", amount: "221643.84" },
    ];
    expect(icLoanBalance(withInterest, "2026-08-01")).toEqual({
      advanced: "1000000.00",
      interest: "21643.84",
      repaid: "221643.84",
      outstanding: "800000.00",
    });
    // After the charge, interest runs on the balance including it: 1021643.84 for 31 days, then 800000 for 30.
    expect(icInterestDue(terms, withInterest, "2026-08-31").amount).toBe(
      (((1021643.84 * 31 + 800000 * 30) * 0.1) / 365).toFixed(2),
    );
    // A reversed advance drops out.
    expect(
      icLoanBalance([{ ...ev[0]!, reversedOn: "2026-04-10" }], "2026-04-20")
        .outstanding,
    ).toBe("0.00");
  });

  it("refuses events that do not fit the loan", () => {
    const ev: IcLoanEvent[] = [
      { id: "1", kind: "ADVANCE", date: "2026-04-01", amount: "900000" },
    ];
    expect(
      icLoanEventIssues(terms, [], {
        kind: "REPAYMENT",
        date: "2026-04-02",
        amount: "10",
      }),
    ).toEqual(["Nothing has been advanced on this loan yet"]);
    expect(
      icLoanEventIssues(terms, ev, {
        kind: "ADVANCE",
        date: "2026-04-05",
        amount: "200000",
      }),
    ).toEqual(["Advances would be more than the loan amount"]);
    expect(
      icLoanEventIssues(terms, ev, {
        kind: "REPAYMENT",
        date: "2026-04-05",
        amount: "900000.01",
      }),
    ).toEqual(["The repayment is more than the borrower owes"]);
    expect(
      icLoanEventIssues(terms, ev, {
        kind: "REPAYMENT",
        date: "2026-03-30",
        amount: "1",
      }),
    ).toEqual(["The date is before the loan starts"]);
    expect(
      icLoanEventIssues(terms, [{ ...ev[0]!, date: "2026-05-01" }], {
        kind: "ADVANCE",
        date: "2026-04-05",
        amount: "1",
      }),
    ).toEqual([
      "Record events in date order: a later event is already recorded",
    ]);
  });

  it("flags overdue, uncharged interest and interest-free loans", () => {
    const ev: IcLoanEvent[] = [
      { id: "1", kind: "ADVANCE", date: "2026-04-01", amount: "1000" },
    ];
    expect(icLoanFlags(terms, [], "2026-04-02").map((f) => f.kind)).toEqual([
      "NOT_DRAWN",
    ]);
    expect(icLoanFlags(terms, ev, "2026-06-01")).toEqual([]);
    expect(icLoanFlags(terms, ev, "2026-08-01").map((f) => f.kind)).toEqual([
      "INTEREST_NOT_CHARGED",
    ]);
    expect(
      icLoanFlags({ ...terms, ratePercent: "0" }, ev, "2027-04-10").map((f) => [
        f.kind,
        f.severity,
      ]),
    ).toEqual([
      ["OVERDUE", "CRITICAL"],
      ["INTEREST_FREE", "WARNING"],
    ]);
  });

  it("feeds the consolidation exact eliminations of the balance and the interest", () => {
    const loan = {
      id: "L",
      lenderOrgId: "P",
      borrowerOrgId: "S",
      accounts: {
        lenderLoan: "1260",
        borrowerLoan: "2170",
        lenderIncome: "4410",
        borrowerExpense: "6410",
      },
    };
    const ev: IcLoanEvent[] = [
      { id: "1", kind: "ADVANCE", date: "2026-04-01", amount: "1000" },
      { id: "2", kind: "INTEREST", date: "2026-06-30", amount: "25" },
      { id: "3", kind: "REPAYMENT", date: "2026-06-30", amount: "125" },
    ];
    const el = intercompanyEliminations(icLoanLedger(loan, ev), {
      from: "2026-04-01",
      to: "2026-06-30",
    });
    expect(
      el.map((e) => [
        e.basis,
        e.left.code,
        e.left.netDebit,
        e.right.code,
        e.right.netDebit,
      ]),
    ).toEqual([
      ["BALANCE", "1260", "900", "2170", "-900"],
      ["PERIOD", "4410", "-25", "6410", "25"],
    ]);
  });
});

describe("cash pooling", () => {
  it("nets the group, sweeps surplus to shortfalls in the same currency and prices the saving", () => {
    const r = cashPool(
      "INR",
      [
        {
          entityId: "P",
          name: "Parent",
          currency: "INR",
          accounts: [{ code: "1120", name: "Bank", balance: "900000" }],
          target: "200000",
          rate: null,
        },
        {
          entityId: "S",
          name: "Sub",
          currency: "INR",
          accounts: [
            { code: "1120", name: "Bank", balance: "-150000" },
            { code: "1130", name: "Other bank", balance: "50000" },
          ],
          target: "100000",
          rate: null,
        },
        {
          entityId: "D",
          name: "Dubai",
          currency: "AED",
          accounts: [{ code: "1120", name: "Bank", balance: "1000" }],
          target: "5000",
          rate: "23",
        },
        {
          entityId: "U",
          name: "US",
          currency: "USD",
          accounts: [{ code: "1120", name: "Bank", balance: "100" }],
          target: "0",
          rate: null,
        },
      ],
      { creditRate: "3", debitRate: "11" },
    );
    expect(
      r.members.map((m) => [
        m.entityId,
        m.cash,
        m.overdrawn,
        m.surplus,
        m.shortfall,
        m.inGroupCurrency,
      ]),
    ).toEqual([
      ["P", "900000.00", "0.00", "700000.00", "0.00", "900000.00"],
      ["S", "-100000.00", "150000.00", "0.00", "200000.00", "-100000.00"],
      ["D", "1000.00", "0.00", "0.00", "4000.00", "23000.00"],
      ["U", "100.00", "0.00", "100.00", "0.00", null],
    ]);
    expect(r.net).toBe("823000.00");
    expect(r.unconverted).toEqual(["U"]);
    expect(r.sweeps).toEqual([
      {
        fromEntityId: "P",
        toEntityId: "S",
        currency: "INR",
        amount: "200000.00",
      },
    ]);
    expect(r.uncovered).toEqual([
      { entityId: "D", currency: "AED", amount: "4000.00" },
    ]);
    // 200000 swept plus 50000 offset inside Sub, at 11% - 3%.
    expect(r.offsetInCompany).toBe("50000.00");
    expect(r.interestSaving).toBe("20000.00");
    expect(
      poolPolicyIssues({
        creditRate: "3",
        debitRate: "x",
        targets: { P: "-1" },
      }),
    ).toHaveLength(2);
  });
});
