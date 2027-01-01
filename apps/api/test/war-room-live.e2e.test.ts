import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type {
  CopilotModel,
  CopilotRequest,
  CopilotResponse,
} from "../src/copilot/copilot.model";
import { todayIst } from "../src/cash-flow/cash-flow.service";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * The war room, live (WAR-001) and written briefs (WAR-016) against the real API and database:
 * who has a scenario open and who is editing, the room's state changing as others save and add
 * notes, leaving and going stale; briefs written by the AI (a scripted model stands in for
 * Claude) from the scenario's own figures, parts quoting other numbers left out, a brief that is
 * out of date once the scenario changes, permissions, the audit trail and tenant isolation.
 */
type Step = (req: CopilotRequest) => CopilotResponse;
class ScriptedModel implements CopilotModel {
  readonly provider = "Test stand-in";
  requests: CopilotRequest[] = [];
  steps: Step[] = [];
  async send(req: CopilotRequest): Promise<CopilotResponse> {
    this.requests.push(structuredClone(req));
    const step = this.steps.shift();
    if (!step) throw new Error("The test did not script this step");
    return step(req);
  }
}
let n = 0;
const tool = (name: string, input: unknown) =>
  ({
    id: `msg_wr_${++n}`,
    type: "message",
    role: "assistant",
    model: "claude-opus-5-5",
    content: [{ type: "tool_use", id: `toolu_${n}`, name, input }],
    stop_reason: "tool_use",
    stop_sequence: null,
    usage: {
      input_tokens: 900,
      output_tokens: 250,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 0,
    },
  }) as unknown as CopilotResponse;

let ctx: Ctx;
const model = new ScriptedModel();
let owner: TestUser;
let accountant: TestUser;
let approver: TestUser;
let viewer: TestUser;
let outsider: TestUser;
type Org = Awaited<ReturnType<typeof createOrg>>;
let org: Org;
let other: Org;
let id: string;
let lastMonth: string;

const shift = (ym: string, k: number) => {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  const t = y * 12 + m - 1 + k;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
};
const journal = (debit: string, credit: string, amount: string, memo: string) =>
  ctx
    .http()
    .post(`${org.base}/journals`)
    .set(owner.auth)
    .send({
      date: `${lastMonth}-15`,
      post: true,
      memo,
      lines: [
        { accountId: org.acc[debit], debit: amount },
        { accountId: org.acc[credit], credit: amount },
      ],
    })
    .expect(201);
const S = () => `${org.base}/twin/scenarios/${id}`;
const hire = {
  kind: "HIRING",
  count: 2,
  monthlyCostPerHead: "50000",
  fromMonth: 2,
};
const body = (drivers: unknown[]) => ({
  name: "Hire two",
  baselineMonths: 3,
  horizonMonths: 12,
  drivers,
});

beforeAll(async () => {
  ctx = await bootApp({}, { copilotModel: model });
  lastMonth = shift(todayIst().slice(0, 7), -1);
  owner = await registerUser(ctx, "Live Owner");
  accountant = await registerUser(ctx, "Live Accountant");
  approver = await registerUser(ctx, "Live Approver");
  viewer = await registerUser(ctx, "Live Viewer");
  outsider = await registerUser(ctx, "Live Outsider");
  org = await createOrg(ctx, owner, { name: "Live War Room Co" });
  other = await createOrg(ctx, outsider, { name: "Other Live Co" });
  for (const [u, role] of [
    [accountant, "ACCOUNTANT"],
    [approver, "APPROVER"],
    [viewer, "VIEWER"],
  ] as const)
    await ctx
      .http()
      .post(`${org.base}/members`)
      .set(owner.auth)
      .send({ email: u.email, role })
      .expect(201);
  await journal("1120", "3100", "200000.00", "Capital");
  await journal("1120", "4100", "300000.00", "Sales");
  await journal("6100", "1120", "90000.00", "Salaries");
  id =
    (
      await ctx
        .http()
        .post(`${org.base}/twin/scenarios`)
        .set(owner.auth)
        .send(body([hire]))
        .expect(201)
    ).body.scenario?.id ?? "";
  if (!id)
    id = (
      await ctx
        .http()
        .get(`${org.base}/twin/scenarios`)
        .set(owner.auth)
        .expect(200)
    ).body.items[0].id;
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("presence and live state", () => {
  it("lists who has the scenario open, editors first, and marks the person asking", async () => {
    await ctx
      .http()
      .post(`${S()}/presence`)
      .set(owner.auth)
      .send({ editing: false })
      .expect(200);
    const a = (
      await ctx
        .http()
        .post(`${S()}/presence`)
        .set(accountant.auth)
        .send({ editing: true })
        .expect(200)
    ).body;
    expect(a.pollSeconds).toBe(5);
    expect(
      a.people.map((p: { name: string; editing: boolean; self: boolean }) => [
        p.name,
        p.editing,
        p.self,
      ]),
    ).toEqual([
      ["Live Accountant", true, true],
      ["Live Owner", false, false],
    ]);
    // A viewer can be present too, and saying it again keeps one row per person.
    await ctx
      .http()
      .post(`${S()}/presence`)
      .set(viewer.auth)
      .send({})
      .expect(200);
    await ctx
      .http()
      .post(`${S()}/presence`)
      .set(viewer.auth)
      .send({})
      .expect(200);
    const seen = (
      await ctx.http().get(`${S()}/presence`).set(owner.auth).expect(200)
    ).body;
    expect(seen.people.map((p: { name: string }) => p.name)).toEqual([
      "Live Accountant",
      "Live Owner",
      "Live Viewer",
    ]);
    expect(
      await ctx.db
        .collection("twin_presence")
        .countDocuments({ scenarioId: id }),
    ).toBe(3);
  });

  it("changes the room state when others save or add notes, and says who", async () => {
    const before = (
      await ctx.http().get(`${S()}/presence`).set(owner.auth).expect(200)
    ).body.state;
    expect(before).toMatchObject({ version: 1, status: "DRAFT", notes: [] });
    const note = (
      await ctx
        .http()
        .post(`${S()}/notes`)
        .set(viewer.auth)
        .send({ body: "Is month 2 realistic?" })
        .expect(201)
    ).body;
    const afterNote = (
      await ctx.http().get(`${S()}/presence`).set(owner.auth).expect(200)
    ).body;
    expect(afterNote.state.fingerprint).not.toBe(before.fingerprint);
    expect(afterNote.state.notes).toEqual([
      { id: note.id, authorId: viewer.id, resolved: false },
    ]);
    expect(afterNote.names[viewer.id]).toBe("Live Viewer");
    await ctx
      .http()
      .put(`${S()}`)
      .set(accountant.auth)
      .send(body([{ ...hire, count: 3 }]))
      .expect(200);
    const saved = (
      await ctx.http().get(`${S()}/presence`).set(owner.auth).expect(200)
    ).body.state;
    expect(saved).toMatchObject({ version: 2, updatedById: accountant.id });
    expect(saved.fingerprint).not.toBe(afterNote.state.fingerprint);
    // Nothing changed: same fingerprint.
    expect(
      (await ctx.http().get(`${S()}/presence`).set(owner.auth).expect(200)).body
        .state.fingerprint,
    ).toBe(saved.fingerprint);
  });

  it("drops people who left or went quiet", async () => {
    await ctx.http().delete(`${S()}/presence`).set(viewer.auth).expect(200);
    await ctx.db
      .collection("twin_presence")
      .updateOne(
        { scenarioId: id, userId: accountant.id },
        { $set: { seenAt: new Date(Date.now() - 60_000) } },
      );
    const seen = (
      await ctx.http().get(`${S()}/presence`).set(owner.auth).expect(200)
    ).body;
    expect(seen.people.map((p: { name: string }) => p.name)).toEqual([
      "Live Owner",
    ]);
  });

  it("keeps other organisations out", async () => {
    await ctx
      .http()
      .post(`${other.base}/twin/scenarios/${id}/presence`)
      .set(outsider.auth)
      .send({})
      .expect(404);
    await ctx
      .http()
      .get(`${org.base}/twin/scenarios/${id}/presence`)
      .set(outsider.auth)
      .expect(404);
    await ctx
      .http()
      .get(`${other.base}/twin/scenarios/${id}/ai-brief`)
      .set(outsider.auth)
      .expect(404);
  });
});

describe("written briefs", () => {
  it("has none at first, and only people who manage or approve scenarios can ask for one", async () => {
    const off = (
      await ctx.http().get(`${S()}/ai-brief`).set(viewer.auth).expect(200)
    ).body;
    expect(off).toEqual({
      brief: null,
      ai: {
        available: false,
        reason:
          "AI is turned off for this organisation. An owner or admin can turn it on in the copilot settings.",
      },
    });
    await ctx.http().post(`${S()}/ai-brief`).set(owner.auth).expect(409);
    await ctx
      .http()
      .put(`${org.base}/copilot/settings`)
      .set(owner.auth)
      .send({ enabled: true })
      .expect(200);
    const r = (
      await ctx.http().get(`${S()}/ai-brief`).set(viewer.auth).expect(200)
    ).body;
    expect(r).toEqual({ brief: null, ai: { available: true, reason: null } });
    const no = await ctx
      .http()
      .post(`${S()}/ai-brief`)
      .set(viewer.auth)
      .expect(403);
    expect(no.body.message).toBe(
      "Only people who manage or approve scenarios can ask the AI for a brief",
    );
  });

  it("writes a brief from the scenario's own figures and leaves out parts quoting other numbers", async () => {
    const run = (await ctx.http().get(S()).set(owner.auth).expect(200)).body
      .result;
    const net = run.projection.totals.netProfit as string;
    const codes = (run.insights.suggestions as { code: string }[]).map(
      (s) => s.code,
    );
    model.steps.push(() => {
      return tool("write_brief", {
        summary: `Hiring three people takes net profit over the period to INR ${net}.`,
        recommendations: [
          {
            text: "Confirm the start month before committing.",
            suggestion: null,
          },
          {
            text: "Hire only one person, saving INR 777777.",
            suggestion: "NOT_A_CODE",
          },
          ...(codes[0]
            ? [
                {
                  text: "Try the first suggested move, which was tested on the model.",
                  suggestion: codes[0],
                },
              ]
            : []),
        ],
        risks: ["Payroll grows faster than revenue.", "Revenue may fall 45%."],
      });
    });
    const b = (
      await ctx.http().post(`${S()}/ai-brief`).set(approver.auth).expect(201)
    ).body.brief;
    const sys = String(model.requests.at(-1)!.system);
    expect(sys).toContain('Scenario "Hire two"');
    expect(sys).toContain(`net profit over the period INR ${net}`);
    expect(sys).toContain("1. 3 ");
    expect(b).toMatchObject({
      version: 2,
      current: true,
      createdBy: "Live Approver",
      model: "claude-opus-5-5",
    });
    expect(b.summary).toContain(net);
    expect(b.recommendations[0]).toEqual({
      text: "Confirm the start month before committing.",
      suggestion: null,
    });
    expect(
      b.recommendations.some((r: { text: string }) =>
        r.text.includes("777777"),
      ),
    ).toBe(false);
    if (codes[0])
      expect(b.recommendations[1]).toEqual({
        text: "Try the first suggested move, which was tested on the model.",
        suggestion: codes[0],
      });
    expect(b.risks).toEqual(["Payroll grows faster than revenue."]);
    expect(b.issues).toEqual([
      "Recommendation 2 quoted numbers not in the scenario (777777), so it was left out",
      "Risk 2 quoted numbers not in the scenario (45), so it was left out",
    ]);
    const latest = (
      await ctx.http().get(`${S()}/ai-brief`).set(viewer.auth).expect(200)
    ).body.brief;
    expect(latest.id).toBe(b.id);
  });

  it("marks the brief out of date once the scenario changes", async () => {
    await ctx
      .http()
      .put(S())
      .set(owner.auth)
      .send(body([{ ...hire, count: 1 }]))
      .expect(200);
    const latest = (
      await ctx.http().get(`${S()}/ai-brief`).set(viewer.auth).expect(200)
    ).body.brief;
    expect(latest).toMatchObject({ version: 2, current: false });
  });

  it("refuses a brief where nothing can be used, and records the failure", async () => {
    model.steps.push(() =>
      tool("write_brief", {
        summary: "Profit jumps to INR 98765432.",
        recommendations: [{ text: "Spend INR 5555555." }],
        risks: [],
      }),
    );
    const bad = await ctx
      .http()
      .post(`${S()}/ai-brief`)
      .set(owner.auth)
      .expect(422);
    expect(bad.body.error).toBe("BRIEF_UNUSABLE");
    expect(bad.body.message).toContain("98765432");
    const audit = (
      await ctx
        .http()
        .get(`${org.base}/audit-events?entityType=twin_scenario&limit=100`)
        .set(owner.auth)
        .expect(200)
    ).body;
    const actions = (Array.isArray(audit) ? audit : audit.items).map(
      (x: { action: string }) => x.action,
    );
    expect(actions).toContain("twin_scenario.brief_written");
    expect(actions).toContain("twin_scenario.brief_failed");
    // The failed one did not replace the last good brief.
    expect(
      (await ctx.http().get(`${S()}/ai-brief`).set(owner.auth).expect(200)).body
        .brief.version,
    ).toBe(2);
  });

  it("keeps briefs as written", async () => {
    const before = await ctx.db
      .collection("twin_ai_briefs")
      .countDocuments({ scenarioId: id });
    expect(before).toBe(1);
  });
});
