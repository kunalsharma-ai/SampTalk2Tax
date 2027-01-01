import { describe, expect, it } from "vitest";
import {
  aggregatePeers,
  comparePeers,
  METRIC_RANGES,
  privateQuantile,
  seedFromHex,
  type PeerContribution,
} from "../src";

let s = 7;
const rand = () => (s = (s * 48271) % 2147483647) / 2147483647;

describe("privacy noise on peer figures (BENCH-017)", () => {
  it("always answers inside the metric range, even for values outside it", () => {
    for (let k = 0; k < 200; k++) {
      const x = privateQuantile([-500, 10, 20, 30, 900], 0.5, 1, 0, 180, rand);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(180);
    }
  });

  it("lands near the true median when the group is large and tight", () => {
    const values = Array.from({ length: 200 }, (_, i) => 40 + (i % 21) * 0.5); // 40 to 50, median 45
    const draws = Array.from({ length: 50 }, () =>
      privateQuantile(values, 0.5, 2, -50, 90, rand),
    );
    const mean = draws.reduce((a, b) => a + b, 0) / draws.length;
    expect(Math.abs(mean - 45)).toBeLessThan(1.5);
    for (const d of draws) expect(Math.abs(d - 45)).toBeLessThan(5);
  });

  it("is the same for the same pool and seed, and differs when the seed differs", () => {
    const v = [
      "20.0",
      "30.0",
      "40.0",
      "50.0",
      "60.0",
      "65.0",
      "70.0",
      "72.0",
      "75.0",
      "80.0",
    ];
    const a = aggregatePeers("GROSS_MARGIN", v, { epsilon: 2, seed: 123 });
    expect(
      aggregatePeers("GROSS_MARGIN", v, { epsilon: 2, seed: 123 }),
    ).toEqual(a);
    const seen = new Set(
      Array.from(
        { length: 20 },
        (_, i) =>
          aggregatePeers("GROSS_MARGIN", v, { epsilon: 2, seed: 1000 + i })!
            .median,
      ),
    );
    expect(seen.size).toBeGreaterThan(1);
    expect(a).toMatchObject({ peers: "10 to 24", epsilon: 2 });
    // Ordered, rounded like the exact figures, and never outside the range.
    expect(Number(a!.lowerQuartile)).toBeLessThanOrEqual(Number(a!.median));
    expect(Number(a!.median)).toBeLessThanOrEqual(Number(a!.upperQuartile));
    expect(a!.median).toMatch(/^-?\d+\.\d$/);
    // Without noise the figures are exact, as before.
    expect(aggregatePeers("GROSS_MARGIN", v)).toEqual({
      peers: "10 to 24",
      median: "62.5",
      lowerQuartile: "42.5",
      upperQuartile: "71.5",
    });
  });

  it("works on a log scale for money, so revenue per employee stays in proportion", () => {
    const v = Array.from({ length: 30 }, (_, i) =>
      String(2_000_000 + i * 20_000),
    );
    const a = aggregatePeers("REVENUE_PER_EMPLOYEE", v, {
      epsilon: 2,
      seed: 99,
    })!;
    expect(Number(a.median)).toBeGreaterThan(1_500_000);
    expect(Number(a.median)).toBeLessThan(3_500_000);
    expect(a.median).toMatch(/^\d+$/);
    expect(METRIC_RANGES.REVENUE_PER_EMPLOYEE.log).toBe(true);
  });

  it("seeds each pool from its own description, so a change of membership redraws", () => {
    const own = {
      industry: "RETAIL" as const,
      sizeBand: "SMALL" as const,
      countryCode: "IN",
      currency: "INR",
    };
    const peer = (gm: string): PeerContribution => ({
      ...own,
      metrics: { GROSS_MARGIN: gm },
    });
    const pools: string[] = [];
    const seedFor = (pool: string) => (
      pools.push(pool),
      seedFromHex("00ff00ff")
    );
    const five = ["20.0", "30.0", "40.0", "50.0", "60.0"].map(peer);
    const r = comparePeers(
      own,
      [{ key: "GROSS_MARGIN", value: "55.0", reason: null } as never],
      ["GROSS_MARGIN"],
      five,
      { epsilon: 1, seedFor },
    );
    const gm = r.find((x) => x.key === "GROSS_MARGIN")!;
    expect(gm.aggregate).toMatchObject({
      peers: "5 to 9",
      epsilon: 1,
      lowerQuartile: null,
    });
    expect(pools).toEqual([
      "GROSS_MARGIN|INDUSTRY_SIZE_COUNTRY|Retail, 11 to 50 people, IN||20.0,30.0,40.0,50.0,60.0",
    ]);
    comparePeers(own, [], ["GROSS_MARGIN"], [...five, peer("70.0")], {
      epsilon: 1,
      seedFor,
    });
    expect(pools[1]).toContain("20.0,30.0,40.0,50.0,60.0,70.0");
    // With no budget the figures are exact.
    expect(
      comparePeers(own, [], ["GROSS_MARGIN"], five, {
        epsilon: 0,
        seedFor,
      }).find((x) => x.key === "GROSS_MARGIN")!.aggregate,
    ).toEqual({
      peers: "5 to 9",
      median: "40.0",
      lowerQuartile: null,
      upperQuartile: null,
    });
    expect(seedFromHex("00ff00ff")).toBe(0x00ff00ff);
  });
});
