import { addDays, fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AgentReadersService } from "../src/agent-workforce/agent-readers";
import { AgentWorkforceService } from "../src/agent-workforce/agent-workforce.service";
import { runInOrg } from "../src/common/tenant-context";
import { agentProposals } from "../src/db/collections/agent-workforce";
import {
  bootApp,
  createOrg,
  Ctx,
  registerUser,
  TestUser,
  today,
} from "./helpers";

/**
 * The AI finance workforce (AGENT-042..051, AGENT-055..059) against the real API and database:
 * a request routed to the right agent, tasks run in the background as the member who asked,
 * dependencies, conflicting work held back, retries and escalation to a person, proposals gated
 * by the agent's level, level 4 authorisations within their limits, high-risk actions that always
 * need a person, the full task history, permissions and tenant isolation.
 */
const T = today();
let ctx: Ctx;
let owner: TestUser;
let accountant: TestUser;
let viewer: TestUser;
let employee: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let other: Awaited<ReturnType<typeof createOrg>>;
let svc: AgentWorkforceService;
const c: Record<string, string> = {};
const W = () => `${org.base}/agent-workforce`;

type Proposal = {
  id: string;
  kind: string;
  risk: string;
  status: string;
  title: string;
  gate: { decision: string; rule: string; level: number };
  decidedBy: string | null;
  outcome: { kind: string; id: string | null; message: string } | null;
  canDecide: boolean;
};
type Task = {
  id: string;
  reference: string;
  agent: string;
  status: string;
  assignedBy: string;
  attempts: number;
  routedTopics: string[];
  result: {
    summary: string;
    findings: {
      key: string;
      severity: string;
      title: string;
      amount: string | null;
    }[];
    sources: string[];
  } | null;
  proposals: Proposal[];
  history: {
    type: string;
    message: string;
    by: string;
    data: Record<string, unknown>;
  }[];
  escalation: { reason: string; humanTaskId: string | null } | null;
  lastError: { code: string } | null;
  can: { cancel: boolean };
};

const create = (body: object, user = owner) =>
  ctx.http().post(`${W()}/tasks`).set(user.auth).send(body);
const get = async (id: string, user = owner) =>
  (await ctx.http().get(`${W()}/tasks/${id}`).set(user.auth).expect(200))
    .body as Task;
const setLevel = (agent: string, level: number, enabled = true) =>
  ctx
    .http()
    .put(`${W()}/agents/${agent}`)
    .set(owner.auth)
    .send({ enabled, level })
    .expect(200);
const invoice = async (who: string, issueDate: string, amount: string) => {
  const r = await ctx
    .http()
    .post(`${org.base}/sales/documents`)
    .set(owner.auth)
    .send({
      kind: "INVOICE",
      contactId: c[who],
      issueDate,
      dueDate: addDays(issueDate, 30),
      post: true,
      lines: [{ accountId: org.acc["4100"], quantity: "1", unitPrice: amount }],
    });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.id as string;
};
const customer = async (name: string) =>
  (c[name] = (
    await ctx
      .http()
      .post(`${org.base}/contacts`)
      .set(owner.auth)
      .send({
        name,
        isCustomer: true,
        email: `ap@${name.split(" ")[0]!.toLowerCase()}.test`,
      })
      .expect(201)
  ).body.id);
/** Runs the background worker now, in the test's own process. */
const run = () => svc.runWaiting();

beforeAll(async () => {
  ctx = await bootApp();
  svc = ctx.app.get(AgentWorkforceService);
  owner = await registerUser(ctx, "Workforce Owner");
  accountant = await registerUser(ctx, "Workforce Accountant");
  viewer = await registerUser(ctx, "Workforce Viewer");
  employee = await registerUser(ctx, "Workforce Employee");
  outsider = await registerUser(ctx, "Workforce Outsider");
  org = await createOrg(ctx, owner, { name: "Workforce Traders Pvt Ltd" });
  other = await createOrg(ctx, outsider, { name: "Other Workforce Ltd" });
  for (const [u, role] of [
    [accountant, "ACCOUNTANT"],
    [viewer, "VIEWER"],
    [employee, "EMPLOYEE"],
  ] as const)
    await ctx
      .http()
      .post(`${org.base}/members`)
      .set(owner.auth)
      .send({ email: u.email, role })
      .expect(201);
  await ctx
    .http()
    .post(`${org.base}/periods/fiscal-years`)
    .set(owner.auth)
    .send({ fiscalYear: fiscalYearForDate(T, 4) - 1 });
  // Payment history the late-payment predictions learn from: Elm pays forty days late, three times.
  await customer("Elm Stores");
  for (let k = 0; k < 3; k++) {
    const issued = addDays(T, -200 - k * 30);
    const id = await invoice("Elm Stores", issued, "1000.00");
    await ctx
      .http()
      .post(`${org.base}/sales/payments`)
      .set(owner.auth)
      .send({
        contactId: c["Elm Stores"],
        date: addDays(issued, 70),
        bankAccountId: org.acc["1120"],
        amount: "1000.00",
        allocations: [{ documentId: id, amount: "1000.00" }],
      })
      .expect(201);
  }
  // Asha owes 80,000 seventy-five days past due: call, and consider a credit hold.
  await customer("Asha Traders");
  await invoice("Asha Traders", addDays(T, -105), "80000.00");
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("agents and their levels", () => {
  it("lists every agent, on at level 1 by default, with what each action risks", async () => {
    const r = (await ctx.http().get(W()).set(viewer.auth).expect(200)).body;
    expect(r.agents.map((a: { id: string }) => a.id)).toEqual([
      "GENERAL_LEDGER",
      "JOURNAL_ENTRY",
      "ACCOUNTING_POLICY",
      "FINANCIAL_STATEMENTS",
      "GST",
      "INCOME_TAX",
      "TDS",
      "GLOBAL_TAX",
      "COMPLIANCE_MONITORING",
      "TAX_AUDIT",
      "VIRTUAL_CFO",
      "CASH_FLOW",
      "BUDGET_PLANNING",
      "PROFITABILITY",
      "WORKING_CAPITAL",
      "FINANCIAL_RISK",
      "DIGITAL_TWIN",
      "CUSTOMER_PROFITABILITY",
      "PROJECT_PROFITABILITY",
      "VENDOR_MANAGEMENT",
      "PROCUREMENT",
      "PAYROLL",
      "CONTRACT_INTELLIGENCE",
      "INTERNAL_AUDIT",
      "FINANCIAL_CONTROLS",
      "REGULATORY_INTELLIGENCE",
      "SECURITY_MONITORING",
      "AI_QUALITY",
      "EXECUTIVE_REPORTING",
      "BENCHMARKING",
      "STRATEGIC_PLANNING",
      "BUSINESS_OPPORTUNITY",
      "REVENUE_LEAKAGE",
      "EXPENSE_AUDIT",
      "FRAUD_DETECTION",
      "ACCOUNTS_PAYABLE",
      "ACCOUNTS_RECEIVABLE",
    ]);
    expect(
      r.agents.every(
        (a: { enabled: boolean; level: number }) => a.enabled && a.level === 1,
      ),
    ).toBe(true);
    expect(
      r.actions.map((a: { kind: string; risk: string }) => [a.kind, a.risk]),
    ).toEqual([
      ["FOLLOW_UP_TASK", "LOW"],
      ["RECEIPT_REQUEST", "MEDIUM"],
      ["HUMAN_ACTION", "HIGH"],
    ]);
    expect(r.can.manage).toBe(false);
  });

  it("only owners and admins change an agent, and only to levels 1, 3 or 4", async () => {
    await ctx
      .http()
      .put(`${W()}/agents/ACCOUNTS_RECEIVABLE`)
      .set(accountant.auth)
      .send({ enabled: true, level: 3 })
      .expect(403);
    await ctx
      .http()
      .put(`${W()}/agents/ACCOUNTS_RECEIVABLE`)
      .set(owner.auth)
      .send({ enabled: true, level: 2 })
      .expect(400);
    await ctx
      .http()
      .put(`${W()}/agents/NOT_AN_AGENT`)
      .set(owner.auth)
      .send({ enabled: true, level: 1 })
      .expect(404);
  });
});

describe("routing and running a task (AGENT-042, AGENT-044, AGENT-046)", () => {
  let first: Task;

  it("routes a request to the agent its words point to, and refuses one no agent matches", async () => {
    const r = await create(
      { request: "Which overdue customers should we call first?" },
      accountant,
    ).expect(201);
    first = r.body;
    expect(first).toMatchObject({
      agent: "ACCOUNTS_RECEIVABLE",
      assignedBy: "ROUTER",
      status: "QUEUED",
    });
    expect(first.routedTopics).toEqual(["overdue"]);
    expect(first.history.map((h) => h.type)).toEqual([
      "CREATED",
      "ROUTED",
      "QUEUED",
    ]);
    expect(
      (await create({ request: "What is the weather like?" }).expect(422)).body
        .error,
    ).toBe("NO_AGENT_FOUND");
  });

  it("runs it in the background as the member who asked, and drafts proposals at level 1 (AGENT-055)", async () => {
    expect(await run()).toBeGreaterThanOrEqual(1);
    const t = await get(first.id);
    expect(t.status).toBe("DONE");
    expect(t.attempts).toBe(1);
    expect(t.result!.sources).toEqual(["Collection priorities (AR-034)"]);
    expect(t.result!.findings).toEqual([
      expect.objectContaining({
        key: `customer:${c["Asha Traders"]}`,
        severity: "HIGH",
        amount: "80000.00",
      }),
    ]);
    expect(
      t.proposals.map((p) => [p.kind, p.risk, p.status, p.gate.decision]),
    ).toEqual([
      ["FOLLOW_UP_TASK", "LOW", "PENDING", "NEEDS_APPROVAL"],
      ["HUMAN_ACTION", "HIGH", "PENDING", "NEEDS_APPROVAL"],
    ]);
    expect(t.proposals[0]!.gate.rule).toMatch(/^Level 1/);
    expect(t.history.map((h) => h.type)).toEqual([
      "CREATED",
      "ROUTED",
      "QUEUED",
      "STARTED",
      "FINISHED",
      "PROPOSED",
      "PROPOSED",
    ]);
  });

  it("a person approves a draft, which creates the follow-up task; a high-risk one goes to the approver to do (AGENT-050, AGENT-059)", async () => {
    const t = await get(first.id);
    const [follow, human] = t.proposals;
    // A viewer may create tasks but not approve the high-risk one, which needs sales.manage.
    expect(
      (await get(first.id, viewer)).proposals.map((p) => p.canDecide),
    ).toEqual([true, false]);
    await ctx
      .http()
      .post(`${W()}/proposals/${human!.id}/decide`)
      .set(viewer.auth)
      .send({ decision: "APPROVE" })
      .expect(403);
    await ctx
      .http()
      .post(`${W()}/proposals/${follow!.id}/decide`)
      .set(accountant.auth)
      .send({ decision: "REJECT" })
      .expect(422);
    const a = (
      await ctx
        .http()
        .post(`${W()}/proposals/${follow!.id}/decide`)
        .set(accountant.auth)
        .send({ decision: "APPROVE" })
        .expect(200)
    ).body as Task;
    expect(a.proposals[0]).toMatchObject({
      status: "EXECUTED",
      decidedBy: "Workforce Accountant",
      outcome: { kind: "TASK" },
    });
    const h = (
      await ctx
        .http()
        .post(`${W()}/proposals/${human!.id}/decide`)
        .set(owner.auth)
        .send({ decision: "APPROVE", note: "I will call them" })
        .expect(200)
    ).body as Task;
    expect(h.proposals[1]).toMatchObject({
      status: "EXECUTED",
      decidedBy: "Workforce Owner",
      outcome: {
        kind: "TASK",
        message: "Handed to the approver as a task: they do it themselves",
      },
    });
    const tasks = (
      await ctx
        .http()
        .get(`${org.base}/tasks?scope=all&status=ALL`)
        .set(owner.auth)
        .expect(200)
    ).body;
    const titles = (tasks.tasks ?? tasks).map(
      (x: { title: string }) => x.title,
    );
    expect(titles).toContain(a.proposals[0]!.title);
    expect(titles).toContain(h.proposals[1]!.title);
    await ctx
      .http()
      .post(`${W()}/proposals/${follow!.id}/decide`)
      .set(owner.auth)
      .send({ decision: "APPROVE" })
      .expect(409);
  });

  it("level 3 runs low-risk proposals on its own, never high-risk ones, and does not repeat a proposal (AGENT-057, AGENT-045)", async () => {
    await customer("Banyan Retail");
    await invoice("Banyan Retail", addDays(T, -50), "20000.00");
    await setLevel("ACCOUNTS_RECEIVABLE", 3);
    const id = (await create({ agent: "ACCOUNTS_RECEIVABLE" }).expect(201)).body
      .id;
    await run();
    const t = await get(id);
    const by = (title: string) =>
      t.proposals.filter((p) => p.title.includes(title));
    // Banyan: a low-risk follow-up, done by the agent within level 3.
    expect(by("Banyan")).toEqual([
      expect.objectContaining({
        kind: "FOLLOW_UP_TASK",
        status: "EXECUTED",
        decidedBy: "The agent, within its level",
        gate: expect.objectContaining({ decision: "EXECUTE", level: 3 }),
      }),
    ]);
    // Asha: already followed up and handed over this week, so both are conflicts, not new work.
    expect(by("Asha").map((p) => p.status)).toEqual(["CONFLICT", "CONFLICT"]);
    expect(
      t.history.filter((h) => h.type === "PROPOSAL_CONFLICT"),
    ).toHaveLength(2);
    expect(t.history.find((h) => h.type === "EXECUTED")!.message).toMatch(
      /^Done:/,
    );
  });
});

describe("dependencies and conflicting work (AGENT-043, AGENT-045)", () => {
  it("waits until the tasks it depends on are done", async () => {
    const a = (await create({ agent: "REVENUE_LEAKAGE" }).expect(201))
      .body as Task;
    const b = (
      await create({ agent: "ACCOUNTS_PAYABLE", dependsOn: [a.id] }).expect(201)
    ).body as Task;
    expect(b.status).toBe("WAITING");
    await run();
    expect((await get(a.id)).status).toBe("DONE");
    await run();
    const done = await get(b.id);
    expect(done.status).toBe("DONE");
    expect(done.history.map((h) => h.type)).toEqual([
      "CREATED",
      "WAITING",
      "QUEUED",
      "STARTED",
      "FINISHED",
    ]);
  });

  it("is handed to a person when a task it depends on was cancelled", async () => {
    const a = (await create({ agent: "FRAUD_DETECTION" }).expect(201))
      .body as Task;
    const b = (
      await create({ agent: "EXPENSE_AUDIT", dependsOn: [a.id] }).expect(201)
    ).body as Task;
    await ctx
      .http()
      .post(`${W()}/tasks/${a.id}/cancel`)
      .set(viewer.auth)
      .send({ reason: "Not mine" })
      .expect(403);
    await ctx
      .http()
      .post(`${W()}/tasks/${a.id}/cancel`)
      .set(owner.auth)
      .send({ reason: "Not needed today" })
      .expect(200);
    await run();
    const t = await get(b.id);
    expect(t.status).toBe("ESCALATED");
    expect(t.escalation!.reason).toMatch(/did not finish/);
    expect(t.escalation!.humanTaskId).toBeTruthy();
    expect(
      (await create({ agent: "EXPENSE_AUDIT", dependsOn: [a.id] }).expect(409))
        .body.error,
    ).toBe("DEPENDENCY_BLOCKED");
  });

  it("holds a task while another running task works on the same thing", async () => {
    const a = (await create({ agent: "ACCOUNTS_RECEIVABLE" }).expect(201))
      .body as Task;
    const b = (await create({ agent: "REVENUE_LEAKAGE" }).expect(201))
      .body as Task;
    // Another worker holds A (both read sales).
    await ctx.db
      .collection<{ _id: string }>("agent_tasks")
      .updateOne(
        { _id: a.id },
        {
          $set: {
            status: "RUNNING",
            attempts: 1,
            leaseUntil: new Date(Date.now() + 60_000),
          },
        },
      );
    await run();
    const held = await get(b.id);
    expect(held.status).toBe("QUEUED");
    expect(held.history.at(-1)).toMatchObject({ type: "HELD_FOR_CONFLICT" });
    expect(held.history.at(-1)!.message).toContain(a.reference);
    // A's worker stops: its lease runs out, so A is taken again and then B runs.
    await ctx.db
      .collection<{ _id: string }>("agent_tasks")
      .updateOne(
        { _id: a.id },
        { $set: { leaseUntil: new Date(Date.now() - 1000) } },
      );
    await run();
    expect((await get(a.id)).status).toBe("DONE");
    expect((await get(b.id)).status).toBe("DONE");
  });
});

describe("retries and escalation (AGENT-048, AGENT-049, AGENT-044)", () => {
  it("tries again after a failure, then hands the task to owners and admins", async () => {
    const readers = ctx.app.get(AgentReadersService).readers;
    const real = readers.ACCOUNTS_PAYABLE;
    readers.ACCOUNTS_PAYABLE = async () => {
      throw new Error("The database did not answer in time");
    };
    try {
      const id = (
        await create({ agent: "ACCOUNTS_PAYABLE", maxAttempts: 2 }).expect(201)
      ).body.id;
      await run();
      let t = await get(id);
      expect(t.status).toBe("RETRYING");
      expect(t.lastError).toMatchObject({ code: "READ_FAILED" });
      expect(
        t.history.slice(-2).map((h) => [h.type, h.data.waitSeconds ?? null]),
      ).toEqual([
        ["FAILED", null],
        ["RETRY_SCHEDULED", 30],
      ]);
      await run(); // not due yet
      expect((await get(id)).attempts).toBe(1);
      await ctx.db
        .collection<{ _id: string }>("agent_tasks")
        .updateOne(
          { _id: id },
          { $set: { nextAttemptAt: new Date(Date.now() - 1000) } },
        );
      await run();
      t = await get(id);
      expect(t.status).toBe("ESCALATED");
      expect(t.attempts).toBe(2);
      expect(t.escalation!.reason).toMatch(/^It failed 2 times/);
      const human = (
        await ctx
          .http()
          .get(`${org.base}/tasks/${t.escalation!.humanTaskId}`)
          .set(owner.auth)
          .expect(200)
      ).body;
      expect(human.title).toContain(t.reference);
    } finally {
      readers.ACCOUNTS_PAYABLE = real;
    }
  });

  it("checks the member still holds the permission when it runs, and does not retry a lost permission", async () => {
    const id = (await create({ agent: "EXPENSE_AUDIT" }, viewer).expect(201))
      .body.id;
    await ctx
      .http()
      .put(`${org.base}/members/${viewer.id}`)
      .set(owner.auth)
      .send({ role: "EMPLOYEE" })
      .expect(200);
    await run();
    const t = await get(id);
    expect(t.status).toBe("ESCALATED");
    expect(t.attempts).toBe(1);
    expect(t.lastError).toMatchObject({ code: "PERMISSION_LOST" });
    await ctx
      .http()
      .put(`${org.base}/members/${viewer.id}`)
      .set(owner.auth)
      .send({ role: "VIEWER" })
      .expect(200);
  });

  it("refuses work the member may not give, and work while AI is stopped", async () => {
    expect(
      (await create({ agent: "ACCOUNTS_RECEIVABLE" }, employee).expect(403))
        .body,
    ).toBeTruthy();
    await ctx
      .http()
      .post(`${org.base}/ai-control/stop`)
      .set(owner.auth)
      .send({ reason: "Synthetic drill" })
      .expect(200);
    try {
      expect(
        (await create({ agent: "ACCOUNTS_RECEIVABLE" }).expect(409)).body.error,
      ).toBe("AI_STOPPED");
    } finally {
      await ctx
        .http()
        .post(`${org.base}/ai-control/resume`)
        .set(owner.auth)
        .expect(200);
    }
  });
});

describe("level 4 authorisations and the high-risk rule (AGENT-058, AGENT-059)", () => {
  let claimId: string;

  beforeAll(async () => {
    const claim = (
      await ctx
        .http()
        .post(`${org.base}/expense-claims`)
        .set(employee.auth)
        .send({
          title: "Synthetic conference",
          lines: [
            {
              date: addDays(T, -2),
              accountId: org.acc["6700"],
              merchant: "Synthetic Hall",
              amount: "6000.00",
            },
          ],
        })
    ).body;
    expect(claim.id, JSON.stringify(claim)).toBeTruthy();
    claimId = claim.id;
    await ctx
      .http()
      .post(`${org.base}/expense-claims/${claimId}/submit`)
      .set(employee.auth)
      .send({})
      .expect(200);
  });

  it("refuses to authorise high-risk or low-risk actions, or without strict limits", async () => {
    const auth = (body: object) =>
      ctx
        .http()
        .post(`${W()}/authorisations`)
        .set(owner.auth)
        .send({
          agent: "EXPENSE_AUDIT",
          maxAmount: null,
          expiresOn: addDays(T, 30),
          note: "Synthetic",
          ...body,
        });
    expect(
      (await auth({ kind: "HUMAN_ACTION", maxPerDay: 5 }).expect(422)).body
        .message,
    ).toMatch(/High-risk actions cannot be authorised/);
    expect(
      (await auth({ kind: "FOLLOW_UP_TASK", maxPerDay: 5 }).expect(422)).body
        .message,
    ).toMatch(/set the agent to level 3/);
    expect(
      (
        await auth({
          kind: "RECEIPT_REQUEST",
          maxPerDay: 5,
          expiresOn: addDays(T, 200),
        }).expect(422)
      ).body.message,
    ).toMatch(/At most 90 days/);
    await ctx
      .http()
      .post(`${W()}/authorisations`)
      .set(accountant.auth)
      .send({
        agent: "EXPENSE_AUDIT",
        kind: "RECEIPT_REQUEST",
        maxPerDay: 1,
        maxAmount: null,
        expiresOn: addDays(T, 30),
        note: "Synthetic",
      })
      .expect(403);
  });

  it("without an authorisation in force, level 4 still leaves a receipt request for a person", async () => {
    await setLevel("EXPENSE_AUDIT", 4);
    const id = (await create({ agent: "EXPENSE_AUDIT" }).expect(201)).body.id;
    await run();
    const t = await get(id);
    expect(t.result!.findings.map((f) => f.key)).toContain(`claim:${claimId}`);
    const p = t.proposals.find((x) => x.kind === "RECEIPT_REQUEST")!;
    expect(p).toMatchObject({
      status: "PENDING",
      gate: {
        decision: "NEEDS_APPROVAL",
        rule: "Level 4: no authorisation in force for this action",
        level: 4,
      },
    });
    await ctx
      .http()
      .post(`${W()}/proposals/${p.id}/decide`)
      .set(owner.auth)
      .send({
        decision: "REJECT",
        note: "Let the agent do it under an authorisation",
      })
      .expect(200);
  });

  it("with one, the agent asks for the receipt itself, on behalf of whoever authorised it, within its limits", async () => {
    const o = (
      await ctx
        .http()
        .post(`${W()}/authorisations`)
        .set(owner.auth)
        .send({
          agent: "EXPENSE_AUDIT",
          kind: "RECEIPT_REQUEST",
          maxPerDay: 1,
          maxAmount: "10000",
          expiresOn: addDays(T, 30),
          note: "Chase receipts over 5,000",
        })
        .expect(201)
    ).body;
    const granted = o.authorisations.find(
      (a: { inForce: boolean }) => a.inForce,
    );
    expect(granted).toMatchObject({
      kind: "RECEIPT_REQUEST",
      maxPerDay: 1,
      maxAmount: "10000",
      grantedBy: "Workforce Owner",
    });
    await ctx
      .http()
      .post(`${W()}/authorisations`)
      .set(owner.auth)
      .send({
        agent: "EXPENSE_AUDIT",
        kind: "RECEIPT_REQUEST",
        maxPerDay: 3,
        maxAmount: null,
        expiresOn: addDays(T, 30),
        note: "A second one",
      })
      .expect(409);
    const id = (await create({ agent: "EXPENSE_AUDIT" }).expect(201)).body.id;
    await run();
    const t = await get(id);
    const p = t.proposals.find((x) => x.kind === "RECEIPT_REQUEST")!;
    expect(p).toMatchObject({
      status: "EXECUTED",
      decidedBy: "The agent, within its level",
      outcome: { kind: "RECEIPT_REQUEST", message: "Receipt asked for" },
    });
    expect(p.gate.rule).toMatch(/^Level 4: authorised up to 1 a day/);
    const reqs = (
      await ctx
        .http()
        .get(`${org.base}/expense-claims/${claimId}/receipt-requests`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(JSON.stringify(reqs)).toContain("Workforce Owner");
    // Revoked: the next proposal waits for a person again.
    await ctx
      .http()
      .post(`${W()}/authorisations/${granted.id}/revoke`)
      .set(owner.auth)
      .send({ reason: "Drill over" })
      .expect(200);
  });

  it("high-risk proposals always wait for a person, even at level 4", async () => {
    await setLevel("ACCOUNTS_RECEIVABLE", 4);
    await customer("Cedar Foods");
    await invoice("Cedar Foods", addDays(T, -120), "45000.00");
    const id = (await create({ agent: "ACCOUNTS_RECEIVABLE" }).expect(201)).body
      .id;
    await run();
    const human = (await get(id)).proposals.find(
      (p) => p.title.includes("Cedar") && p.kind === "HUMAN_ACTION",
    )!;
    expect(human).toMatchObject({
      risk: "HIGH",
      status: "PENDING",
      gate: {
        decision: "NEEDS_APPROVAL",
        rule: "High-risk actions always need a person, whatever the agent's level or confidence",
        level: 4,
      },
    });
    // Even written straight to the database, a high-risk proposal cannot be marked done without a person.
    await expect(
      runInOrg(org.orgId, () =>
        ctx.store
          .collection(agentProposals)
          .updateOne({ id: human.id }, { $set: { status: "EXECUTED" } }),
      ),
    ).rejects.toThrow(/needs a person's approval/);
  });
});

describe("accounting and tax agents (AGENT-002, 003, 006..013)", () => {
  const runAgent = async (agent: string) => {
    const r = await create({ agent, request: "Check the books" }).expect(201);
    await run();
    return get(r.body.id);
  };

  it("each one reads its own module and finishes, reporting checks that do not apply as not checked", async () => {
    for (const agent of [
      "GENERAL_LEDGER",
      "JOURNAL_ENTRY",
      "ACCOUNTING_POLICY",
      "FINANCIAL_STATEMENTS",
      "GST",
      "INCOME_TAX",
      "TDS",
      "GLOBAL_TAX",
      "COMPLIANCE_MONITORING",
      "TAX_AUDIT",
    ]) {
      const t = await runAgent(agent);
      expect(t.status, `${agent}: ${JSON.stringify(t.lastError)}`).toBe("DONE");
      expect(t.attempts).toBe(1);
      expect(t.result!.summary.length).toBeGreaterThan(10);
      expect(t.result!.sources.length).toBe(1);
    }
  });

  it("the general ledger agent asks for the receivables account to be reconciled", async () => {
    const t = await runAgent("GENERAL_LEDGER");
    const ar = t.result!.findings.find((f) => f.key === `recon:${org.acc["1200"]}`);
    expect(ar).toMatchObject({ severity: "MEDIUM" });
    expect(ar!.title).toMatch(/not reconciled/);
    expect(t.proposals.some((p) => p.kind === "FOLLOW_UP_TASK" && p.title.startsWith("Reconcile 1200"))).toBe(true);
  });

  it("the financial statements agent confirms the statements balance", async () => {
    const t = await runAgent("FINANCIAL_STATEMENTS");
    expect(t.result!.findings.filter((f) => f.severity === "HIGH")).toEqual([]);
    expect(t.result!.summary).toMatch(/balance/);
  });

  it("routes tax questions to the tax agents", async () => {
    for (const [request, agent] of [
      ["Is our GSTR-3B matching the invoices?", "GST"],
      ["Has the TDS been deposited on time?", "TDS"],
      ["Which filing deadlines are we at risk of missing?", "COMPLIANCE_MONITORING"],
    ]) {
      const r = await create({ request: request! }).expect(201);
      expect(r.body.agent, request).toBe(agent);
      await ctx.http().post(`${W()}/tasks/${r.body.id}/cancel`).set(owner.auth).send({ reason: "Test only" });
    }
  });
});

describe("planning and analysis agents (AGENT-014..020, AGENT-038, AGENT-039)", () => {
  const runAgent = async (agent: string) => {
    const r = await create({ agent, request: "How are we doing?" }).expect(201);
    await run();
    return get(r.body.id);
  };

  it("each one reads the Virtual CFO, budgets or digital twin and finishes", async () => {
    for (const agent of [
      "VIRTUAL_CFO",
      "CASH_FLOW",
      "BUDGET_PLANNING",
      "PROFITABILITY",
      "WORKING_CAPITAL",
      "FINANCIAL_RISK",
      "DIGITAL_TWIN",
      "CUSTOMER_PROFITABILITY",
      "PROJECT_PROFITABILITY",
    ]) {
      const t = await runAgent(agent);
      expect(t.status, `${agent}: ${JSON.stringify(t.lastError)}`).toBe("DONE");
      expect(t.result!.summary.length, agent).toBeGreaterThan(10);
      expect(t.result!.sources.length, agent).toBeGreaterThanOrEqual(1);
    }
  });

  it("the Virtual CFO agent reports the health score", async () => {
    const t = await runAgent("VIRTUAL_CFO");
    expect(t.result!.summary).toMatch(/Health \d+\/100/);
  });

  it("the budget agent asks for a budget when the year has none approved", async () => {
    const t = await runAgent("BUDGET_PLANNING");
    const f = t.result!.findings.find((x) => /^budget:\d+$/.test(x.key) && x.severity === "MEDIUM");
    expect(f!.title).toMatch(/no approved budget for FY\d+/);
    expect(t.proposals.some((p) => /^Prepare and approve the FY\d+ budget$/.test(p.title))).toBe(true);
  });

  it("the customer profitability agent needs sales access", async () => {
    const r = await create({ agent: "CUSTOMER_PROFITABILITY", request: "Best customers?" }, employee);
    expect(r.status).toBe(403);
  });
});

describe("operations and controls agents (AGENT-025, 026, 028, 029, 031, 032)", () => {
  const runAgent = async (agent: string, user = owner) => {
    const r = await create({ agent, request: "Anything to follow up?" }, user).expect(201);
    await run();
    return get(r.body.id, user);
  };

  it("each one reads its module as the member who asked and finishes", async () => {
    for (const agent of ["VENDOR_MANAGEMENT", "PROCUREMENT", "PAYROLL", "CONTRACT_INTELLIGENCE", "INTERNAL_AUDIT", "FINANCIAL_CONTROLS"]) {
      const t = await runAgent(agent);
      expect(t.status, `${agent}: ${JSON.stringify(t.lastError)}`).toBe("DONE");
      expect(t.result!.summary.length, agent).toBeGreaterThan(10);
    }
  });

  it("the internal audit agent chases an overdue high audit finding", async () => {
    const raised = await ctx
      .http()
      .post(`${org.base}/audit-findings`)
      .set(owner.auth)
      .send({ title: "Petty cash not counted", description: "The March count was skipped.", severity: "HIGH", ownerId: owner.id, plan: "Count the petty cash every month" });
    expect(raised.status, JSON.stringify(raised.body)).toBe(201);
    const t = await runAgent("INTERNAL_AUDIT");
    const f = t.result!.findings.find((x) => x.key === `audit-finding:${raised.body.id}`);
    expect(f).toMatchObject({ severity: "HIGH" });
  });

  it("the payroll and controls agents need payroll and audit access", async () => {
    expect((await create({ agent: "PAYROLL", request: "x" }, viewer)).status).toBe(403);
    expect((await create({ agent: "FINANCIAL_CONTROLS", request: "x" }, viewer)).status).toBe(403);
  });
});

describe("governance and strategy agents (AGENT-033..037, AGENT-040, AGENT-041)", () => {
  const runAgent = async (agent: string) => {
    const r = await create({ agent, request: "Anything to look at?" }).expect(201);
    await run();
    return get(r.body.id);
  };

  it("each one reads its module and finishes", async () => {
    for (const agent of ["REGULATORY_INTELLIGENCE", "SECURITY_MONITORING", "AI_QUALITY", "EXECUTIVE_REPORTING", "BENCHMARKING", "STRATEGIC_PLANNING", "BUSINESS_OPPORTUNITY"]) {
      const t = await runAgent(agent);
      expect(t.status, `${agent}: ${JSON.stringify(t.lastError)}`).toBe("DONE");
      expect(t.result!.summary.length, agent).toBeGreaterThan(10);
    }
  });

  it("the security agent flags the owner signing in without two-step sign-in", async () => {
    const t = await runAgent("SECURITY_MONITORING");
    const f = t.result!.findings.find((x) => x.key === `two-step:${owner.id}`);
    expect(f).toMatchObject({ severity: "HIGH" });
    expect(t.result!.findings.some((x) => x.key === "two-step-rule")).toBe(true);
    expect(t.proposals.find((p) => p.title === "Require two-step sign-in for every member")).toMatchObject({ kind: "HUMAN_ACTION", risk: "HIGH" });
  });

  it("the executive reporting agent asks for reports for periods that have ended", async () => {
    const t = await runAgent("EXECUTIVE_REPORTING");
    expect(t.result!.findings.some((x) => x.key.startsWith("stakeholder:EXECUTIVE:"))).toBe(true);
  });
});

describe("history, audit and isolation (AGENT-047, AGENT-051)", () => {
  it("keeps every event as recorded and writes audit events", async () => {
    const t = (
      await ctx.http().get(`${W()}/tasks?limit=200`).set(owner.auth).expect(200)
    ).body;
    expect(t.tasks.length).toBeGreaterThanOrEqual(10);
    const ev = await ctx.db
      .collection("agent_task_events")
      .findOne({ orgId: org.orgId });
    expect(ev).toBeTruthy();
    const audit = (
      await ctx
        .http()
        .get(`${org.base}/audit-events?limit=200`)
        .set(owner.auth)
        .expect(200)
    ).body;
    const actions = new Set(
      (audit.events ?? audit).map((e: { action: string }) => e.action),
    );
    for (const a of [
      "agent_task.created",
      "agent_task.escalated",
      "agent_proposal.approved",
      "agent_proposal.rejected",
      "agent_proposal.executed",
      "agent_workforce.authorised",
      "agent_workforce.authorisation_revoked",
      "agent_workforce.setting_changed",
    ])
      expect(actions).toContain(a);
  });

  it("keeps each organisation to its own tasks", async () => {
    const mine = (
      await ctx.http().get(`${W()}/tasks?limit=1`).set(owner.auth).expect(200)
    ).body.tasks[0].id;
    await ctx
      .http()
      .get(`${other.base}/agent-workforce/tasks/${mine}`)
      .set(outsider.auth)
      .expect(404);
    await ctx.http().get(`${W()}/tasks`).set(outsider.auth).expect(404);
    expect(
      (
        await ctx
          .http()
          .get(`${other.base}/agent-workforce/tasks`)
          .set(outsider.auth)
          .expect(200)
      ).body.tasks,
    ).toEqual([]);
  });
});
