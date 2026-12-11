import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Approval hierarchy for purchase requisitions (PROC-008) against the real API and database: the
 * policy (who may set it, checks, audit), one approval below the threshold, two different approvers
 * above it, an owner or admin for the final approval of large amounts, and the rule fixed when the
 * requisition was sent.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const addDays = (iso: string, n: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

let ctx: Ctx;
let owner: TestUser;
let asker: TestUser;
let first: TestUser;
let second: TestUser;
let admin: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let R: string;
let P: string;

const ask = async (title: string, unitPrice: string) => {
  const r = (
    await ctx
      .http()
      .post(R)
      .set(asker.auth)
      .send({
        title,
        neededBy: addDays(T, 15),
        lines: [
          {
            description: title,
            quantity: "1",
            estimatedUnitPrice: unitPrice,
            accountId: org.acc["6400"],
          },
        ],
      })
      .expect(201)
  ).body;
  return (
    await ctx.http().post(`${R}/${r.id}/submit`).set(asker.auth).expect(200)
  ).body;
};
const approve = (u: TestUser, id: string, status = 200, note?: string) =>
  ctx
    .http()
    .post(`${R}/${id}/decide`)
    .set(u.auth)
    .send({ decision: "APPROVE", ...(note ? { note } : {}) })
    .expect(status)
    .then((r) => r.body);

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Policy Owner");
  asker = await registerUser(ctx, "Asha Asker");
  first = await registerUser(ctx, "First Approver");
  second = await registerUser(ctx, "Second Approver");
  admin = await registerUser(ctx, "Admin Approver");
  org = await createOrg(ctx, owner, { name: "Approval Levels Pvt Ltd" });
  R = `${org.base}/procurement/requisitions`;
  P = `${org.base}/procurement/approval-policy`;
  for (const [u, role] of [
    [asker, "ACCOUNTANT"],
    [first, "APPROVER"],
    [second, "APPROVER"],
    [admin, "ADMIN"],
  ] as const)
    await ctx
      .http()
      .post(`${org.base}/members`)
      .set(owner.auth)
      .send({ email: u.email, role })
      .expect(201);
}, 120_000);
afterAll(async () => {
  await ctx?.app.close();
});

describe("requisition approval hierarchy (PROC-008)", () => {
  it("starts with one approval; only someone who manages the organisation changes it, with checks", async () => {
    expect(
      (await ctx.http().get(P).set(asker.auth).expect(200)).body,
    ).toMatchObject({
      secondApprovalFrom: null,
      seniorApprovalFrom: null,
      currency: "INR",
      can: { manage: false },
    });
    await ctx
      .http()
      .put(P)
      .set(first.auth)
      .send({ secondApprovalFrom: "1" })
      .expect(403);
    const bad = (
      await ctx
        .http()
        .put(P)
        .set(owner.auth)
        .send({ secondApprovalFrom: "1,00,000", seniorApprovalFrom: "0" })
        .expect(422)
    ).body;
    expect(bad.details.issues).toEqual([
      "Second approval from: enter an amount like 100000 or 100000.50",
      "Owner or admin approval from: use an amount above zero, or leave it empty",
    ]);
    const ok = (
      await ctx
        .http()
        .put(P)
        .set(owner.auth)
        .send({ secondApprovalFrom: "100000", seniorApprovalFrom: "500000" })
        .expect(200)
    ).body;
    expect(ok).toMatchObject({
      secondApprovalFrom: "100000",
      seniorApprovalFrom: "500000",
      can: { manage: true },
    });
    const audit = (
      await ctx
        .http()
        .get(`${org.base}/audit-events?entityType=procurement_policy&limit=10`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect((audit.items ?? audit)[0]).toMatchObject({
      action: "procurement_policy.changed",
      data: {
        before: null,
        after: { secondApprovalFrom: "100000", seniorApprovalFrom: "500000" },
      },
    });
  });

  it("needs one approval below the second-approval amount", async () => {
    const r = await ask("Team licences", "50000");
    expect(r.approval).toEqual({
      needed: 1,
      seniorNeeded: false,
      summary: "Needs one approval from someone who may approve.",
      given: [],
    });
    expect((await approve(first, r.id)).status).toBe("APPROVED");
  });

  it("needs two different approvers from the second-approval amount", async () => {
    const r = await ask("Design workstations", "200000");
    expect(r.approval).toMatchObject({
      needed: 2,
      seniorNeeded: false,
      summary: "Needs two different approvers.",
    });
    const once = await approve(first, r.id, 200, "Fine by me");
    expect(once).toMatchObject({
      status: "SUBMITTED",
      decidedBy: null,
      approval: {
        given: [
          expect.objectContaining({
            name: "First Approver",
            note: "Fine by me",
          }),
        ],
      },
    });
    const forFirst = (
      await ctx.http().get(`${R}/${r.id}`).set(first.auth).expect(200)
    ).body;
    expect(forFirst.can.decide).toBe(false);
    expect((await approve(first, r.id, 403)).message).toBe(
      "You have already approved this; a different person must give the second approval",
    );
    const done = await approve(second, r.id);
    expect(done).toMatchObject({
      status: "APPROVED",
      decidedBy: "Second Approver",
    });
    expect(done.approval.given.map((g: { name: string }) => g.name)).toEqual([
      "First Approver",
      "Second Approver",
    ]);
    const audit = (
      await ctx
        .http()
        .get(
          `${org.base}/audit-events?entityType=purchase_requisition&limit=100`,
        )
        .set(owner.auth)
        .expect(200)
    ).body;
    const actions = (audit.items ?? audit)
      .filter((e: { entityId: string }) => e.entityId === r.id)
      .map((e: { action: string }) => e.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        "requisition.first_approval",
        "requisition.approved",
      ]),
    );
  });

  it("needs an owner or admin for the final approval of large amounts", async () => {
    const r = await ask("Server rack", "600000");
    expect(r.approval).toMatchObject({
      needed: 2,
      seniorNeeded: true,
      summary: "Needs two different approvers, the second an owner or admin.",
    });
    await approve(first, r.id);
    expect((await approve(second, r.id, 403)).message).toBe(
      "The final approval for this amount must come from an owner or admin",
    );
    expect((await approve(admin, r.id)).status).toBe("APPROVED");
  });

  it("keeps the rule a requisition was sent with, and anyone who may approve can reject after a first approval", async () => {
    const r = await ask("Monitors", "150000");
    await ctx
      .http()
      .put(P)
      .set(owner.auth)
      .send({ secondApprovalFrom: null, seniorApprovalFrom: null })
      .expect(200);
    expect((await approve(first, r.id)).status).toBe("SUBMITTED");
    const rejected = (
      await ctx
        .http()
        .post(`${R}/${r.id}/decide`)
        .set(second.auth)
        .send({ decision: "REJECT", note: "Not this quarter" })
        .expect(200)
    ).body;
    expect(rejected).toMatchObject({
      status: "REJECTED",
      decisionNote: "Not this quarter",
    });
    const now = await ask("Monitors again", "150000");
    expect(now.approval).toMatchObject({ needed: 1, seniorNeeded: false });
    expect((await approve(asker, now.id, 403)).error).toBe("FORBIDDEN");
  });
});
