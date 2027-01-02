import { describe, expect, it } from "vitest";
import {
  authorisationIssues,
  canMoveTask,
  conflictingTasks,
  dependencyState,
  gateProposal,
  retryPlan,
  routeRequest,
  sortFindings,
  type ActionAuthorisation,
} from "../src";

const today = "2027-01-10";
const auth = (a: Partial<ActionAuthorisation> = {}): ActionAuthorisation => ({
  agent: "EXPENSE_AUDIT",
  kind: "RECEIPT_REQUEST",
  maxPerDay: 2,
  maxAmount: "5000",
  expiresOn: "2027-02-01",
  revoked: false,
  ...a,
});

describe("routing requests to agents (AGENT-042)", () => {
  it("picks the agent whose topics match best", () => {
    expect(routeRequest("Which expense claims have no receipt?").agent).toBe(
      "EXPENSE_AUDIT",
    );
    expect(
      routeRequest("Check our accounts payable bills against purchase orders")
        .agent,
    ).toBe("ACCOUNTS_PAYABLE");
    expect(routeRequest("who owes us money, overdue customers").agent).toBe(
      "ACCOUNTS_RECEIVABLE",
    );
  });

  it("counts multi-word topics for each word and lists the other matches", () => {
    const r = routeRequest("Any duplicate payment or unbilled work?");
    expect(r.agent).toBe("FRAUD_DETECTION");
    expect(r.matched).toEqual(["duplicate payment"]);
    expect(r.alternatives.map((a) => a.agent)).toEqual(["REVENUE_LEAKAGE"]);
  });

  it("returns no agent when nothing matches, and only looks at the agents given", () => {
    expect(routeRequest("What is the weather?").agent).toBeNull();
    expect(
      routeRequest("expense receipts", ["FRAUD_DETECTION"]).agent,
    ).toBeNull();
  });
});

describe("task lifecycle, dependencies and conflicts (AGENT-043, AGENT-045, AGENT-046)", () => {
  it("allows only the defined moves", () => {
    expect(canMoveTask("QUEUED", "RUNNING")).toBe(true);
    expect(canMoveTask("RUNNING", "RETRYING")).toBe(true);
    expect(canMoveTask("DONE", "RUNNING")).toBe(false);
    expect(canMoveTask("WAITING", "RUNNING")).toBe(false);
  });

  it("waits on unfinished dependencies and is blocked by ones that did not finish", () => {
    expect(dependencyState([])).toEqual({ state: "READY" });
    expect(
      dependencyState([
        { id: "a", status: "DONE" },
        { id: "b", status: "RUNNING" },
      ]),
    ).toEqual({ state: "WAITING", waitingOn: ["b"] });
    expect(
      dependencyState([
        { id: "a", status: "ESCALATED" },
        { id: "b", status: "QUEUED" },
      ]),
    ).toEqual({ state: "BLOCKED", blockedBy: ["a"] });
  });

  it("finds running tasks that touch the same thing", () => {
    const running = [
      { id: "1", resources: ["sales"] },
      { id: "2", resources: ["expenses"] },
    ];
    expect(
      conflictingTasks(
        { id: "3", resources: ["sales", "ledger"] },
        running,
      ).map((r) => r.id),
    ).toEqual(["1"]);
    expect(
      conflictingTasks({ id: "1", resources: ["sales"] }, running),
    ).toEqual([]);
  });
});

describe("retries (AGENT-048)", () => {
  const now = new Date("2027-01-10T00:00:00Z");
  it("backs off 30 s, 60 s, 120 s while attempts remain", () => {
    expect(retryPlan("READ_FAILED", 1, 4, now)).toMatchObject({
      retry: true,
      waitSeconds: 30,
    });
    expect(retryPlan("READ_FAILED", 3, 4, now)).toMatchObject({
      retry: true,
      waitSeconds: 120,
      at: new Date("2027-01-10T00:02:00Z"),
    });
  });
  it("stops after the last attempt, and at once for errors that will not pass", () => {
    expect(retryPlan("READ_FAILED", 3, 3, now)).toEqual({
      retry: false,
      reason: "It failed 3 times",
    });
    expect(retryPlan("PERMISSION_LOST", 1, 3, now).retry).toBe(false);
  });
});

describe("action levels (AGENT-055, AGENT-057, AGENT-058, AGENT-059)", () => {
  const ctx = {
    agent: "EXPENSE_AUDIT",
    authorisations: [auth()],
    usedToday: 0,
    today,
  };

  it("level 1 only drafts: every proposal needs a person", () => {
    expect(
      gateProposal({ kind: "FOLLOW_UP_TASK" }, { ...ctx, level: 1 }).decision,
    ).toBe("NEEDS_APPROVAL");
    expect(
      gateProposal(
        { kind: "RECEIPT_REQUEST", amount: "10" },
        { ...ctx, level: 1 },
      ).decision,
    ).toBe("NEEDS_APPROVAL");
  });

  it("level 3 runs low-risk actions but not medium-risk ones", () => {
    expect(
      gateProposal({ kind: "FOLLOW_UP_TASK" }, { ...ctx, level: 3 }).decision,
    ).toBe("EXECUTE");
    expect(
      gateProposal(
        { kind: "RECEIPT_REQUEST", amount: "10" },
        { ...ctx, level: 3 },
      ).decision,
    ).toBe("NEEDS_APPROVAL");
  });

  it("level 4 runs authorised actions only within their limits", () => {
    expect(
      gateProposal(
        { kind: "RECEIPT_REQUEST", amount: "4000" },
        { ...ctx, level: 4 },
      ).decision,
    ).toBe("EXECUTE");
    expect(
      gateProposal(
        { kind: "RECEIPT_REQUEST", amount: "5000.01" },
        { ...ctx, level: 4 },
      ).decision,
    ).toBe("NEEDS_APPROVAL");
    expect(
      gateProposal(
        { kind: "RECEIPT_REQUEST", amount: "10" },
        { ...ctx, level: 4, usedToday: 2 },
      ).decision,
    ).toBe("NEEDS_APPROVAL");
    expect(
      gateProposal(
        { kind: "RECEIPT_REQUEST", amount: "10" },
        {
          ...ctx,
          level: 4,
          authorisations: [auth({ expiresOn: "2027-01-09" })],
        },
      ).decision,
    ).toBe("NEEDS_APPROVAL");
    expect(
      gateProposal(
        { kind: "RECEIPT_REQUEST", amount: "10" },
        { ...ctx, level: 4, authorisations: [auth({ revoked: true })] },
      ).decision,
    ).toBe("NEEDS_APPROVAL");
    expect(
      gateProposal(
        { kind: "RECEIPT_REQUEST", amount: "10" },
        {
          ...ctx,
          level: 4,
          authorisations: [auth({ agent: "FRAUD_DETECTION" })],
        },
      ).decision,
    ).toBe("NEEDS_APPROVAL");
  });

  it("high-risk actions always need a person, whatever the level or authorisation", () => {
    const anything = [
      auth({ kind: "HUMAN_ACTION" as never, maxAmount: null, maxPerDay: 100 }),
    ];
    for (const level of [1, 3, 4] as const) {
      expect(
        gateProposal(
          { kind: "HUMAN_ACTION", amount: "1" },
          { ...ctx, level, authorisations: anything },
        ).decision,
      ).toBe("NEEDS_APPROVAL");
    }
  });

  it("refuses authorisations for high-risk or low-risk actions and without strict limits", () => {
    expect(
      authorisationIssues(
        {
          kind: "HUMAN_ACTION",
          maxPerDay: 1,
          maxAmount: null,
          expiresOn: "2027-01-20",
        },
        today,
      ),
    ).toContain(
      "High-risk actions cannot be authorised: a person always does them",
    );
    expect(
      authorisationIssues(
        {
          kind: "FOLLOW_UP_TASK",
          maxPerDay: 1,
          maxAmount: null,
          expiresOn: "2027-01-20",
        },
        today,
      ),
    ).toHaveLength(1);
    expect(
      authorisationIssues(
        {
          kind: "RECEIPT_REQUEST",
          maxPerDay: 0,
          maxAmount: "x",
          expiresOn: "2027-06-01",
        },
        today,
      ),
    ).toHaveLength(3);
    expect(
      authorisationIssues(
        {
          kind: "RECEIPT_REQUEST",
          maxPerDay: 5,
          maxAmount: "2500",
          expiresOn: "2027-03-01",
        },
        today,
      ),
    ).toEqual([]);
  });
});

describe("findings", () => {
  it("sorts by severity, then amount", () => {
    const f = sortFindings([
      { key: "a", severity: "LOW", title: "", detail: "", amount: "900" },
      { key: "b", severity: "HIGH", title: "", detail: "", amount: "10" },
      { key: "c", severity: "HIGH", title: "", detail: "", amount: "100.5" },
    ]);
    expect(f.map((x) => x.key)).toEqual(["c", "b", "a"]);
  });
});
