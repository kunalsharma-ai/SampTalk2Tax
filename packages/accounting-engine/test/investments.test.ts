import { describe, expect, it } from "vitest";
import {
  investmentEventIssues,
  investmentFlags,
  investmentPortfolio,
  investmentPosition,
  type InvestmentEvent,
} from "../src";

const ev: InvestmentEvent[] = [
  {
    id: "1",
    kind: "BUY",
    date: "2026-04-10",
    units: "100",
    amount: "10000",
    price: null,
  },
  {
    id: "2",
    kind: "BUY",
    date: "2026-05-10",
    units: "50",
    amount: "6500",
    price: null,
  },
  {
    id: "3",
    kind: "INCOME",
    date: "2026-06-01",
    units: null,
    amount: "300",
    price: null,
  },
  {
    id: "4",
    kind: "SELL",
    date: "2026-07-01",
    units: "60",
    amount: "7800",
    price: null,
  },
  {
    id: "5",
    kind: "PRICE",
    date: "2026-07-31",
    units: null,
    amount: null,
    price: "125.5",
  },
];

describe("investments", () => {
  it("keeps weighted-average cost, realised gains, income and the value at the latest price", () => {
    const p = investmentPosition(ev, "2026-08-01");
    // 150 units cost 16500 (110 each); 60 sold cost 6600 for 7800.
    expect(p).toMatchObject({
      units: "90",
      cost: "9900.00",
      averageCost: "110",
      realised: "1200.00",
      income: "300.00",
      marketValue: "11295.00",
      unrealised: "1395.00",
      invested: "16500.00",
    });
    expect(p.sales).toEqual([
      {
        eventId: "4",
        date: "2026-07-01",
        units: "60",
        proceeds: "7800.00",
        cost: "6600.00",
        gain: "1200.00",
      },
    ]);
    // Before the price there is no value; a reversed buy drops out.
    expect(investmentPosition(ev, "2026-06-15").marketValue).toBeNull();
    expect(
      investmentPosition(
        [{ ...ev[0]!, reversedOn: "2026-04-11" }],
        "2026-04-20",
      ).units,
    ).toBe("0");
    // Selling everything leaves no cost.
    expect(
      investmentPosition(
        [
          ...ev,
          {
            id: "6",
            kind: "SELL",
            date: "2026-08-02",
            units: "90",
            amount: "9000",
            price: null,
          },
        ],
        "2026-08-03",
      ),
    ).toMatchObject({
      units: "0",
      cost: "0.00",
      realised: "300.00",
      marketValue: "0.00",
    });
  });

  it("refuses trades that do not fit the holding", () => {
    expect(
      investmentEventIssues(ev, {
        kind: "SELL",
        date: "2026-08-01",
        units: "91",
        amount: "1",
      }),
    ).toEqual(["You cannot sell more units than are held on that date"]);
    expect(
      investmentEventIssues(ev, {
        kind: "BUY",
        date: "2026-06-30",
        units: "1",
        amount: "1",
      }),
    ).toEqual([
      "Record trades in date order: a later trade is already recorded",
    ]);
    expect(
      investmentEventIssues(ev, {
        kind: "PRICE",
        date: "2026-06-30",
        price: "120",
      }),
    ).toEqual([]);
    expect(
      investmentEventIssues([], {
        kind: "INCOME",
        date: "2026-06-30",
        amount: "5",
      }),
    ).toEqual(["Nothing was held before that date"]);
    expect(
      investmentEventIssues([], {
        kind: "BUY",
        date: "2026-06-30",
        units: "0",
        amount: "-1",
      }),
    ).toHaveLength(2);
  });

  it("flags missing or old prices, losses and maturities", () => {
    const p = investmentPosition(ev, "2026-08-01");
    expect(
      investmentFlags(p, { maturityDate: "2026-08-20" }, "2026-09-15").map(
        (f) => f.kind,
      ),
    ).toEqual(["STALE_PRICE", "MATURED"]);
    expect(
      investmentFlags(p, { maturityDate: "2026-08-20" }, "2026-08-05").map(
        (f) => f.kind,
      ),
    ).toEqual(["MATURING"]);
    expect(
      investmentFlags(
        investmentPosition(ev, "2026-06-15"),
        { maturityDate: null },
        "2026-06-15",
      ).map((f) => f.kind),
    ).toEqual(["NO_PRICE"]);
    const loss = investmentPosition(
      [
        ...ev,
        {
          id: "7",
          kind: "PRICE",
          date: "2026-08-01",
          units: null,
          amount: null,
          price: "95",
        },
      ],
      "2026-08-01",
    );
    expect(investmentFlags(loss, { maturityDate: null }, "2026-09-15")).toEqual(
      [
        {
          kind: "STALE_PRICE",
          severity: "INFO",
          detail: "The last price is 45 days old.",
        },
        {
          kind: "UNREALISED_LOSS",
          severity: "WARNING",
          detail: "Worth 13.6% less than it cost.",
        },
      ],
    );
  });

  it("sums the portfolio by kind and issuer with a maturity ladder", () => {
    const r = investmentPortfolio(
      [
        {
          id: "a",
          name: "Liquid fund",
          kind: "MUTUAL_FUND",
          issuer: "Fund House A",
          maturityDate: null,
          cost: "100000",
          value: "103000",
          priced: true,
          income12m: "0",
        },
        {
          id: "b",
          name: "T-bill",
          kind: "TREASURY_BILL",
          issuer: "Government of India",
          maturityDate: "2026-09-01",
          cost: "48000",
          value: "48000",
          priced: false,
          income12m: "0",
        },
        {
          id: "c",
          name: "FD",
          kind: "FIXED_DEPOSIT",
          issuer: "Bank B",
          maturityDate: "2027-12-01",
          cost: "50000",
          value: "52000",
          priced: true,
          income12m: "0",
        },
        {
          id: "d",
          name: "Bond",
          kind: "BOND",
          issuer: "Fund House A",
          maturityDate: "2026-11-01",
          cost: "20000",
          value: "20500",
          priced: true,
          income12m: "1800",
        },
      ],
      "2026-08-15",
    );
    expect(r).toMatchObject({
      cost: "218000.00",
      value: "223500.00",
      gain: "5500.00",
      income12m: "1800.00",
      incomeYield: "0.83",
      unpriced: 1,
      noMaturity: "103000.00",
    });
    expect(r.byIssuer[0]).toEqual({
      key: "Fund House A",
      value: "123500.00",
      share: "55.3",
      concentrated: true,
    });
    expect(r.ladder.map((l) => [l.key, l.value, l.count])).toEqual([
      ["UP_TO_30", "48000.00", 1],
      ["UP_TO_90", "20500.00", 1],
      ["UP_TO_365", "0.00", 0],
      ["OVER_365", "52000.00", 1],
    ]);
  });
});
