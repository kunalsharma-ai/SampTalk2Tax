import { describe, expect, it } from "vitest";
import {
  cleanProblem,
  integrationHealth,
} from "../src/platform-integration-health";

const at = (h: number) => new Date(Date.UTC(2027, 0, 1, h));

describe("platform integration health", () => {
  it("counts connections per integration and ranks the worst first", () => {
    const r = integrationHealth(
      [
        {
          integration: "Email",
          orgId: "a",
          state: "OK",
          problem: null,
          at: at(1),
        },
        {
          integration: "Email",
          orgId: "b",
          state: "FAILING",
          problem: "Authentication failed",
          at: at(3),
        },
        {
          integration: "Email",
          orgId: "c",
          state: "OK",
          problem: null,
          at: at(2),
        },
        {
          integration: "AI provider",
          orgId: "a",
          state: "FAILING",
          problem: "Invalid key",
          at: at(5),
        },
        {
          integration: "AI provider",
          orgId: "b",
          state: "UNTESTED",
          problem: null,
          at: null,
        },
        {
          integration: "Bank connections",
          orgId: "a",
          state: "OK",
          problem: null,
          at: at(4),
        },
      ],
      ["Automation webhooks"],
    );
    expect(r.rows.map((x) => [x.integration, x.health])).toEqual([
      ["AI provider", "DOWN"],
      ["Email", "DEGRADED"],
      ["Bank connections", "HEALTHY"],
      ["Automation webhooks", "UNUSED"],
    ]);
    expect(r.rows[0]).toMatchObject({
      connections: 2,
      organisations: 2,
      ok: 0,
      failing: 1,
      untested: 1,
      lastFailureAt: at(5).toISOString(),
    });
    expect(r.attention.map((x) => x.integration)).toEqual([
      "AI provider",
      "Email",
    ]);
    expect(r.totals).toEqual({
      connections: 6,
      failing: 2,
      organisationsAffected: 2,
    });
  });

  it("keeps problems to one short line with tokens masked", () => {
    expect(
      cleanProblem("401:\n  bad key " + "Q".repeat(30)),
    ).toBe("401: bad key …");
    expect(cleanProblem(null)).toBe("Failed");
    expect(
      cleanProblem("x".repeat(10) + " " + "word ".repeat(100)).length,
    ).toBe(200);
  });
});
