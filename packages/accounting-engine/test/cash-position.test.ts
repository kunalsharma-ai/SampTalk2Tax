import { describe, expect, it } from "vitest";
import {
  cashPosition,
  closingBalance,
  type CashPositionAccount,
} from "../src/cash-position";

const line = (
  id: string,
  date: string,
  amount: string,
  balance: string | null,
) => ({ id, date, amount, balance });

describe("closingBalance", () => {
  it("takes the last day's line that no other line on that day started from", () => {
    // Same day, delivered out of order: 1000 -> +200 = 1200 -> -50 = 1150.
    const lines = [
      line("b", "2026-12-20", "-50", "1150"),
      line("a", "2026-12-20", "200", "1200"),
      line("old", "2026-12-19", "1000", "1000"),
    ];
    expect(closingBalance(lines)).toEqual({
      balance: "1150",
      date: "2026-12-20",
      lineId: "b",
    });
  });

  it("is null without balances, or when the order on the day cannot be told", () => {
    expect(closingBalance([line("a", "2026-12-20", "10", null)])).toBeNull();
    expect(
      closingBalance([
        line("a", "2026-12-20", "10", "500"),
        line("b", "2026-12-20", "20", "900"),
      ]),
    ).toBeNull();
  });
});

describe("cashPosition", () => {
  const scaleOf = () => 2;
  const base: CashPositionAccount = {
    id: "1",
    code: "1120",
    name: "HDFC current",
    currency: "INR",
    book: "100000",
    bank: null,
    unmatched: { count: 0, moneyIn: "0", moneyOut: "0" },
    feed: null,
  };

  it("uses the bank's balance and explains the gap with unmatched lines", () => {
    const r = cashPosition(
      [
        {
          ...base,
          bank: {
            balance: "103000",
            date: "2026-12-28",
            source: "FEED",
            receivedAt: "2026-12-28T09:00:00Z",
          },
          unmatched: { count: 2, moneyIn: "5000", moneyOut: "2000" },
          feed: { expectEveryHours: 6, lastAcceptedAt: "2026-12-28T09:00:00Z" },
        },
      ],
      { now: "2026-12-28T12:00:00Z", today: "2026-12-28", scaleOf },
    );
    expect(r.accounts[0]).toMatchObject({
      position: "103000.00",
      positionFrom: "BANK",
      freshness: "CURRENT",
      difference: "3000.00",
      unexplained: "0.00",
    });
    expect(r.accounts[0]!.notes).toEqual([
      "2 statement lines not yet in the books.",
    ]);
  });

  it("marks a late feed or an old statement stale and says what is unexplained", () => {
    const r = cashPosition(
      [
        {
          ...base,
          bank: {
            balance: "99000",
            date: "2026-12-27",
            source: "FEED",
            receivedAt: "2026-12-27T01:00:00Z",
          },
          feed: { expectEveryHours: 6, lastAcceptedAt: "2026-12-27T01:00:00Z" },
        },
        {
          ...base,
          id: "2",
          code: "1130",
          bank: {
            balance: "100000",
            date: "2026-12-20",
            source: "FILE",
            receivedAt: "2026-12-21T05:00:00Z",
          },
        },
      ],
      { now: "2026-12-28T12:00:00Z", today: "2026-12-28", scaleOf },
    );
    expect(r.accounts[0]).toMatchObject({
      freshness: "STALE",
      difference: "-1000.00",
      unexplained: "-1000.00",
    });
    expect(r.accounts[0]!.notes.join(" ")).toMatch(
      /has not delivered in the 6 hours/,
    );
    expect(r.accounts[0]!.notes.join(" ")).toMatch(
      /not explained by unmatched statement lines/,
    );
    expect(r.accounts[1]).toMatchObject({
      freshness: "STALE",
      difference: "0.00",
    });
    expect(r.accounts[1]!.notes).toEqual([
      "The bank balance is 8 days old: import a newer statement.",
    ]);
  });

  it("falls back to the books and totals per currency", () => {
    const r = cashPosition(
      [
        base,
        {
          ...base,
          id: "2",
          currency: "USD",
          book: "1500.5",
          bank: {
            balance: "1600",
            date: "2026-12-28",
            source: "FILE",
            receivedAt: "2026-12-28T05:00:00Z",
          },
        },
      ],
      { now: "2026-12-28T12:00:00Z", today: "2026-12-28", scaleOf },
    );
    expect(r.accounts[0]).toMatchObject({
      position: "100000.00",
      positionFrom: "BOOKS",
      freshness: "NONE",
      difference: null,
      unexplained: null,
    });
    expect(r.totals).toEqual([
      {
        currency: "INR",
        accounts: 1,
        book: "100000.00",
        position: "100000.00",
        fromBank: 0,
      },
      {
        currency: "USD",
        accounts: 1,
        book: "1500.50",
        position: "1600.00",
        fromBank: 1,
      },
    ]);
  });
});
