import { describe, expect, it } from "vitest";
import {
  explainMetric,
  exportFileName,
  isTimeZone,
  parseStatementDate,
  type CommandMetric,
} from "../src";

/**
 * Code-scanning findings fixed by hand instead of with regular expressions that backtrack, or
 * lookups driven by the caller: each behaves as before and stays fast on hostile input.
 */
const fast = (f: () => unknown) => {
  const t = performance.now();
  f();
  return performance.now() - t;
};

describe("code-scanning hardening", () => {
  it("reads statement dates with a fixed pattern per format and refuses unknown formats", () => {
    expect(parseStatementDate("31/03/2026", "DD/MM/YYYY")).toBe("2026-03-31");
    expect(parseStatementDate("03/31/2026", "MM/DD/YYYY")).toBe("2026-03-31");
    expect(parseStatementDate("31-03-2026", "DD-MM-YYYY")).toBe("2026-03-31");
    expect(parseStatementDate("31.03.2026", "DD.MM.YYYY")).toBe("2026-03-31");
    expect(() => parseStatementDate("31x03x2026", "DD.MM.YYYY")).toThrow(
      /not a DD.MM.YYYY date/,
    );
    expect(() =>
      parseStatementDate("31d03d2026", "DDdMMdYYYY" as never),
    ).toThrow(/Unknown date format/);
  });

  it("explains only metrics it knows", () => {
    expect(() => explainMetric("constructor" as CommandMetric, [])).toThrow(
      /Unknown metric/,
    );
    expect(() => explainMetric("__proto__" as CommandMetric, [])).toThrow(
      /Unknown metric/,
    );
  });

  it("accepts IANA zones, refuses the rest, quickly", () => {
    for (const tz of [
      "Asia/Kolkata",
      "America/Argentina/Buenos_Aires",
      "Etc/GMT+5",
      "UTC",
    ])
      expect(isTimeZone(tz)).toBe(true);
    for (const tz of [
      "IST",
      "Asia//Kolkata",
      "/Asia/Kolkata",
      "1Asia/Kolkata",
      "Asia/Kol kata",
      "a".repeat(65),
    ])
      expect(isTimeZone(tz)).toBe(false);
    expect(fast(() => isTimeZone("A" + "-a".repeat(30000) + "!"))).toBeLessThan(
      200,
    );
  });

  it("trims dashes from export file names, quickly", () => {
    const r = (fileName: string) =>
      exportFileName({ fileName } as never, "csv");
    expect(r("--Profit & Loss--")).toBe("profit-loss.csv");
    expect(r("***")).toBe("report.csv");
    expect(fast(() => r("a" + "-".repeat(100000) + "b"))).toBeLessThan(200);
    expect(r("a" + "-".repeat(1000) + "!")).toBe("a.csv");
    expect(r("a--b")).toBe("a--b.csv");
  });
});
