import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type {
  CopilotModel,
  CopilotRequest,
  CopilotResponse,
} from "../src/copilot/copilot.model";
import { todayIst } from "../src/cash-flow/cash-flow.service";
import { runInOrg } from "../src/common/tenant-context";
import { recoveryAiBriefs } from "../src/db/collections/recovery-briefs";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * AI-assisted recovery (RECOV-001) against the real API and database, with a scripted AI model:
 * the brief is written from the plan's own figures, parts quoting other numbers are left out,
 * steps point at the plan's actions, the brief goes out of date when the plan changes,
 * permissions, tenant isolation, the audit trail, and proof the plan itself is not changed.
 */
class ScriptedModel implements CopilotModel {
  readonly provider = "Test stand-in";
  requests: CopilotRequest[] = [];
  steps: ((req: CopilotRequest) => CopilotResponse)[] = [];
  async send(req: CopilotRequest): Promise<CopilotResponse> {
    this.requests.push(structuredClone(req));
    const step = this.steps.shift();
    if (!step) throw new Error("The test did not script this step");
    return step(req);
  }
}
let n = 0;
const reply = (content: unknown[], stop_reason = "tool_use") =>
  ({
    id: `msg_r_${++n}`,
    type: "message",
    role: "assistant",
    model: "test-model",
    content,
    stop_reason,
    stop_sequence: null,
    usage: {
      input_tokens: 10,
      output_tokens: 2,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 0,
    },
  }) as unknown as CopilotResponse;
const brief = (input: unknown) =>
  reply([
    { type: "tool_use", id: `tu_${n}`, name: "write_recovery_brief", input },
  ]);
const systemOf = (req: CopilotRequest) =>
  typeof req.system === "string" ? req.system : JSON.stringify(req.system);

const model = new ScriptedModel();
let ctx: Ctx;
let owner: TestUser;
let accountant: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let other: Awaited<ReturnType<typeof createOrg>>;
let planId: string;
const actions: Record<string, string> = {};

const shift = (ym: string, k: number) => {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  const t = y * 12 + m - 1 + k;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
};

beforeAll(async () => {
  ctx = await bootApp({}, { copilotModel: model });
  const lastMonth = shift(todayIst().slice(0, 7), -1);
  owner = await registerUser(ctx, "Brief Owner");
  accountant = await registerUser(ctx, "Brief Accountant");
  viewer = await registerUser(ctx, "Brief Viewer");
  outsider = await registerUser(ctx, "Brief Outsider");
  org = await createOrg(ctx, owner, { name: "Brief Recovery Co" });
  other = await createOrg(ctx, outsider, { name: "Other Brief Co" });
  for (const [u, role] of [
    [accountant, "ACCOUNTANT"],
    [viewer, "VIEWER"],
  ] as const)
    await ctx
      .http()
      .post(`${org.base}/members`)
      .set(owner.auth)
      .send({ email: u.email, role })
      .expect(201);
  const journal = (debit: string, credit: string, amount: string) =>
    ctx
      .http()
      .post(`${org.base}/journals`)
      .set(owner.auth)
      .send({
        date: `${lastMonth}-15`,
        post: true,
        memo: "Setup",
        lines: [
          { accountId: org.acc[debit], debit: amount },
          { accountId: org.acc[credit], credit: amount },
        ],
      })
      .expect(201);
  const acme = (
    await ctx
      .http()
      .post(`${org.base}/contacts`)
      .set(owner.auth)
      .send({ name: "Acme Retail", isCustomer: true })
      .expect(201)
  ).body.id;
  await ctx
    .http()
    .post(`${org.base}/sales/documents`)
    .set(owner.auth)
    .send({
      kind: "INVOICE",
      contactId: acme,
      issueDate: `${lastMonth}-01`,
      dueDate: `${lastMonth}-10`,
      post: true,
      lines: [
        { accountId: org.acc["4100"], quantity: "1", unitPrice: "200000.00" },
      ],
    })
    .expect(201);
  await journal("1120", "3100", "500000.00");
  await journal("6100", "1120", "300000.00");
  await journal("6500", "1120", "20000.00");
  planId = (
    await ctx
      .http()
      .post(`${org.base}/recovery/plans`)
      .set(accountant.auth)
      .send({ name: "Protect cash", baselineMonths: 3, horizonMonths: 12 })
      .expect(201)
  ).body.id;
  for (const k of ["COLLECT_OVERDUE", "CUT_6500"])
    actions[k] = (
      await ctx
        .http()
        .post(`${org.base}/recovery/plans/${planId}/actions`)
        .set(accountant.auth)
        .send({ optionKey: k })
        .expect(201)
    ).body.id;
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("AI-assisted recovery briefs (RECOV-001)", () => {
  it("needs AI turned on, and people who manage scenarios to ask", async () => {
    const off = (
      await ctx
        .http()
        .get(`${org.base}/recovery/plans/${planId}/ai-brief`)
        .set(viewer.auth)
        .expect(200)
    ).body;
    expect(off.brief).toBeNull();
    expect(off.ai.available).toBe(false);
    await ctx
      .http()
      .post(`${org.base}/recovery/plans/${planId}/ai-brief`)
      .set(accountant.auth)
      .expect(409);
    await ctx
      .http()
      .put(`${org.base}/copilot/settings`)
      .set(owner.auth)
      .send({ enabled: true })
      .expect(200);
    expect(
      (
        await ctx
          .http()
          .get(`${org.base}/recovery/plans/${planId}/ai-brief`)
          .set(viewer.auth)
          .expect(200)
      ).body.ai,
    ).toEqual({ available: true, reason: null });
    await ctx
      .http()
      .post(`${org.base}/recovery/plans/${planId}/ai-brief`)
      .set(viewer.auth)
      .expect(403);
    await ctx
      .http()
      .get(`${other.base}/recovery/plans/${planId}/ai-brief`)
      .set(outsider.auth)
      .expect(404);
    await ctx
      .http()
      .post(`${other.base}/recovery/plans/${planId}/ai-brief`)
      .set(outsider.auth)
      .expect(404);
    expect(model.requests).toHaveLength(0);
  });

  it("writes a brief from the plan, leaving out parts that quote other numbers", async () => {
    const planBefore = (
      await ctx
        .http()
        .get(`${org.base}/recovery/plans/${planId}`)
        .set(viewer.auth)
        .expect(200)
    ).body;
    let closing = "";
    model.steps.push((req) => {
      closing =
        /With no action: cash at the end INR (-?[\d.]+)/.exec(
          systemOf(req),
        )?.[1] ?? "missing";
      return brief({
        summary: `With no action cash ends at INR ${closing}.`,
        steps: [
          {
            text: "Chase the overdue invoice first and give the action an owner.",
            actionId: "A1",
          },
          {
            text: "Sell the warehouse for INR 7700000.",
            optionKey: "CUT_6500",
          },
          {
            text: "Agree the bridge loan with the bank after checking with an adviser.",
            actionId: "A9",
            optionKey: "BRIDGE_LOAN",
          },
        ],
        risks: ["Acme Retail may not pay.", "Sales could drop 35%."],
      });
    });
    const b = (
      await ctx
        .http()
        .post(`${org.base}/recovery/plans/${planId}/ai-brief`)
        .set(accountant.auth)
        .expect(201)
    ).body.brief;
    const sys = systemOf(model.requests[0]!);
    expect(sys).toContain('Recovery plan "Protect cash"');
    expect(sys).toContain("[action A1]");
    expect(sys).toContain("[option BRIDGE_LOAN]");
    expect(sys).not.toContain(actions.COLLECT_OVERDUE);
    expect(model.requests[0]!.tool_choice).toEqual({
      type: "tool",
      name: "write_recovery_brief",
    });
    expect(closing).toMatch(/^-?\d+\.\d{2}$/);
    expect(b.summary).toBe(`With no action cash ends at INR ${closing}.`);
    expect(b.steps).toEqual([
      {
        text: "Chase the overdue invoice first and give the action an owner.",
        actionId: actions.COLLECT_OVERDUE,
        optionKey: null,
      },
      {
        text: "Agree the bridge loan with the bank after checking with an adviser.",
        actionId: null,
        optionKey: "BRIDGE_LOAN",
      },
    ]);
    expect(b.risks).toEqual(["Acme Retail may not pay."]);
    expect(b.issues).toHaveLength(2);
    expect(b).toMatchObject({
      current: true,
      model: "test-model",
      createdBy: "Brief Accountant",
    });
    // Advice only: the plan is as it was.
    expect(
      (
        await ctx
          .http()
          .get(`${org.base}/recovery/plans/${planId}`)
          .set(viewer.auth)
          .expect(200)
      ).body.actions,
    ).toEqual(planBefore.actions);
    const audit = await ctx.db
      .collection("audit_events")
      .findOne({ orgId: org.orgId, action: "recovery_plan.brief_written" });
    expect(audit?.entityId).toBe(planId);
    expect(audit?.data).toMatchObject({
      model: "test-model",
      promptVersion: "recovery-brief-1",
      leftOut: 2,
    });
  });

  it("says when the plan has changed since the brief, and keeps briefs as written", async () => {
    const read = async () =>
      (
        await ctx
          .http()
          .get(`${org.base}/recovery/plans/${planId}/ai-brief`)
          .set(viewer.auth)
          .expect(200)
      ).body.brief;
    expect((await read()).current).toBe(true);
    await ctx
      .http()
      .put(`${org.base}/recovery/plans/${planId}/actions/${actions.CUT_6500}`)
      .set(accountant.auth)
      .send({ status: "IN_PROGRESS" })
      .expect(200);
    expect((await read()).current).toBe(false);
    await expect(
      runInOrg(org.orgId, () =>
        ctx.store
          .collection(recoveryAiBriefs)
          .updateOne({ planId }, { $set: { summary: "Edited" } }),
      ),
    ).rejects.toThrow(/kept as written/);
  });

  it("refuses a brief with nothing usable and records the failure", async () => {
    model.steps.push(() =>
      brief({ summary: "Borrow INR 123456789 now.", steps: [], risks: [] }),
    );
    const r = (
      await ctx
        .http()
        .post(`${org.base}/recovery/plans/${planId}/ai-brief`)
        .set(owner.auth)
        .expect(422)
    ).body;
    expect(r.error).toBe("BRIEF_UNUSABLE");
    model.steps.push(() => reply([{ type: "text", text: "No." }], "refusal"));
    expect(
      (
        await ctx
          .http()
          .post(`${org.base}/recovery/plans/${planId}/ai-brief`)
          .set(owner.auth)
          .expect(422)
      ).body.error,
    ).toBe("REFUSED");
    const failed = await ctx.db
      .collection("audit_events")
      .find({ orgId: org.orgId, action: "recovery_plan.brief_failed" })
      .toArray();
    expect(failed.map((f) => f.data.errorCode).sort()).toEqual([
      "REFUSED",
      "UNUSABLE",
    ]);
    expect(
      await ctx.db.collection("recovery_ai_briefs").countDocuments({ planId }),
    ).toBe(1);
  });
});
