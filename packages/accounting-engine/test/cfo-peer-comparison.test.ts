import { describe, expect, it } from "vitest";
import { peerComparison, type BenchmarkComparison } from "../src";

const group = {
  level: "INDUSTRY_SIZE_COUNTRY" as const,
  label: "Retail, 11 to 50 people, IN",
};
const agg = (median: string) => ({
  peers: "10 to 24" as const,
  median,
  lowerQuartile: null,
  upperQuartile: null,
});
const comparison: BenchmarkComparison[] = [
  {
    key: "GROSS_MARGIN",
    value: "42.0",
    group,
    aggregate: agg("35.0"),
    position: "ABOVE_MEDIAN",
    note: null,
  },
  {
    key: "NET_MARGIN",
    value: "4.0",
    group,
    aggregate: agg("8.0"),
    position: "BELOW_MEDIAN",
    note: null,
  },
  {
    key: "DSO",
    value: "30",
    group,
    aggregate: agg("45"),
    position: "TOP_QUARTER",
    note: null,
  },
  {
    key: "DPO",
    value: null,
    group: null,
    aggregate: null,
    position: null,
    note: "You do not share this metric, so it is not compared.",
  },
];
const base = {
  currency: "INR",
  scale: 2,
  today: "2027-01-01",
  periodLabel: "12 months to December 2026",
  pool: "LIVE" as const,
};

describe("peer comparison in the virtual CFO (VCFO-018)", () => {
  it("names the ratios that beat and trail similar businesses", () => {
    const r = peerComparison({ ...base, participating: true, comparison });
    expect(r.question).toBe("How do we compare with similar businesses?");
    expect(r.title).toBe("2 of 3 ratios better than similar businesses");
    expect(r.verdict).toBe("GOOD");
    expect(r.summary).toContain(
      "Against Retail, 11 to 50 people, IN: stronger on gross margin (42.0% against a median of 35.0%)",
    );
    expect(r.summary).toContain("weaker on net margin (4.0% against 8.0%)");
    expect(r.table!.rows).toHaveLength(3);
    expect(r.table!.rows[2]).toMatchObject({
      ratio: "Days sales outstanding",
      position: "in the best quarter",
    });
    expect(r.actions[0]!.text).toContain("net margin");
    expect(r.confidence).toBe("LOW");
  });

  it("says how to join when the organisation does not take part, or that the module is off", () => {
    const out = peerComparison({
      ...base,
      participating: false,
      comparison: null,
    });
    expect(out.verdict).toBe("NO_DATA");
    expect(out.summary).toContain("does not take part in benchmarking");
    expect(out.actions[0]!.path).toBe("/benchmarking");
    const off = peerComparison({
      ...base,
      participating: null,
      comparison: null,
    });
    expect(off.summary).toContain("switched off");
    expect(off.actions).toEqual([]);
    const none = peerComparison({
      ...base,
      participating: true,
      comparison: [comparison[3]!],
    });
    expect(none.title).toBe("Not enough peers to compare yet");
  });
});
