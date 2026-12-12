import { describe, expect, it } from "vitest";
import {
  currencyPositions,
  fxRiskFindings,
  fxSensitivity,
  rateMovement,
} from "../src";

const lines = [
  {
    accountId: "bank",
    code: "1130",
    name: "USD Account",
    currency: "USD",
    foreign: "10000",
    carried: "830000",
  },
  {
    accountId: "ar",
    code: "1200",
    name: "Receivables",
    currency: "USD",
    foreign: "5000",
    carried: "415000",
  },
  {
    accountId: "ap",
    code: "2100",
    name: "Payables",
    currency: "EUR",
    foreign: "-2000",
    carried: "-180000",
  },
  {
    accountId: "x",
    code: "1131",
    name: "GBP Account",
    currency: "GBP",
    foreign: "100",
    carried: "10500",
  },
];
const history = {
  USD: [
    { date: "2026-09-10", rate: "84.00" },
    { date: "2026-11-10", rate: "83.00" },
    { date: "2026-12-10", rate: "80.00" },
  ],
  EUR: [
    { date: "2026-11-01", rate: "90.00" },
    { date: "2026-11-25", rate: "92.00" },
  ],
};

describe("currency risk", () => {
  it("nets positions per currency at the latest rate", () => {
    const p = currencyPositions(lines, history, "2026-12-12");
    expect(p.map((x) => x.currency)).toEqual(["EUR", "GBP", "USD"]);
    const usd = p.find((x) => x.currency === "USD")!;
    expect(usd).toMatchObject({
      foreign: "15000.00",
      assets: "15000.00",
      liabilities: "0.00",
      carried: "1245000.00",
      rate: "80.00",
      rateDate: "2026-12-10",
      atRate: "1200000.00",
      unrealised: "-45000.00",
      accounts: 2,
    });
    const eur = p.find((x) => x.currency === "EUR")!;
    // A EUR liability: 2,000 × 92 = 1,84,000 owed against 1,80,000 carried.
    expect(eur).toMatchObject({
      foreign: "-2000.00",
      atRate: "-184000.00",
      unrealised: "-4000.00",
    });
    expect(p.find((x) => x.currency === "GBP")).toMatchObject({
      rate: null,
      atRate: null,
      unrealised: null,
    });
  });

  it("measures rate moves and sensitivity", () => {
    const m = rateMovement("USD", history.USD, "2026-12-12");
    expect(m).toMatchObject({
      change30: "-3.61",
      change90: "-4.76",
      high90: "83",
      low90: "80",
      ageDays: 2,
    });
    expect(rateMovement("GBP", [], "2026-12-12").latest).toBeNull();
    const s = fxSensitivity(currencyPositions(lines, history, "2026-12-12"));
    expect(s.rows.map((r) => r.currency)).toEqual(["EUR", "USD"]);
    expect(s.rows[1].effects).toEqual([
      { shock: "-10", change: "-120000.00" },
      { shock: "-5", change: "-60000.00" },
      { shock: "5", change: "60000.00" },
      { shock: "10", change: "120000.00" },
    ]);
    expect(s.totals[0]).toEqual({ shock: "-10", change: "-101600.00" });
  });

  it("raises exposure alerts", () => {
    const positions = currencyPositions(lines, history, "2026-12-12");
    const moves = ["USD", "EUR", "GBP"].map((c) =>
      rateMovement(c, history[c as "USD"] ?? [], "2026-12-12"),
    );
    const f = fxRiskFindings({
      positions,
      moves,
      maxOpen: "1000000",
      movePercent: "3",
      lossAmount: "10000",
      staleDays: 7,
    });
    expect(f.map((x) => [x.kind, x.currency, x.severity])).toEqual([
      ["STALE_RATE", "EUR", "WARNING"],
      ["NO_RATE", "GBP", "WARNING"],
      ["OVER_LIMIT", "USD", "WARNING"],
      ["RATE_MOVED", "USD", "WARNING"],
      ["UNREALISED_LOSS", "USD", "WARNING"],
    ]);
    expect(f.find((x) => x.kind === "OVER_LIMIT")!.amount).toBe("200000.00");
    expect(f.find((x) => x.kind === "RATE_MOVED")!.detail).toContain(
      "against the asset",
    );
    expect(
      fxRiskFindings({
        positions,
        moves,
        maxOpen: "0",
        movePercent: "0",
        lossAmount: "0",
        staleDays: 30,
      }).map((x) => x.kind),
    ).toEqual(["NO_RATE"]);
  });
});
