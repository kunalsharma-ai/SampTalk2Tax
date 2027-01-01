import { describe, expect, it } from "vitest";
import {
  apiQuota,
  apiQuotaHeaders,
  apiQuotaMessage,
  DEFAULT_PLANS,
} from "../src";

describe("API usage plans", () => {
  it("give every plan a monthly API limit", () => {
    expect(
      DEFAULT_PLANS.map((p) => [p.code, p.limits.apiRequestsPerMonth]),
    ).toEqual([
      ["STARTER", 1000],
      ["GROWTH", 10000],
      ["PROFESSIONAL", 50000],
      ["ENTERPRISE", 250000],
    ]);
  });

  it("count the month in India time and say when it starts again", () => {
    const q = apiQuota(950, 1000, new Date("2027-01-31T20:00:00Z")); // 1 Feb 01:30 in India
    expect(q).toMatchObject({
      month: "2027-02",
      used: 950,
      remaining: 50,
      state: "NEAR",
      percent: 95,
    });
    expect(q.resetsAt.toISOString()).toBe("2027-02-28T18:30:00.000Z");
    expect(apiQuota(1000, 1000, new Date("2027-01-10T00:00:00Z")).state).toBe(
      "REACHED",
    );
    expect(apiQuota(5, null, new Date("2027-01-10T00:00:00Z"))).toMatchObject({
      limit: null,
      remaining: null,
      state: "UNLIMITED",
    });
  });

  it("send headers only when there is a limit", () => {
    const q = apiQuota(10, 1000, new Date("2027-01-10T00:00:00Z"));
    expect(apiQuotaHeaders(q)).toEqual({
      "X-Api-Quota-Limit": "1000",
      "X-Api-Quota-Remaining": "990",
      "X-Api-Quota-Reset": "2027-01-31T18:30:00.000Z",
    });
    expect(apiQuotaHeaders(apiQuota(10, null, new Date()))).toEqual({});
  });

  it("explain a refusal", () => {
    expect(
      apiQuotaMessage("Starter", 1000, new Date("2027-01-31T18:30:00.000Z")),
    ).toBe(
      "The Starter plan includes 1,000 API requests a month, and this month's are used up. They start again on 2027-02-01; a larger plan includes more.",
    );
  });
});
