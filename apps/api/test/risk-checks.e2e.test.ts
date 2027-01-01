import { addDays, fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  bootApp,
  createOrg,
  Ctx,
  registerUser,
  TestUser,
  today,
  validatePayroll,
} from "./helpers";

/**
 * Risk checks (RISK-006, 009, 010, 011) against the real API and database: a bill approved by its
 * own author within seconds, a bill just under the approval level, spending concentrated on one
 * supplier, round amounts, too few amounts for the first-digit test, and two employee records with
 * the same name paid in the same month; payroll only for people who can read it; permissions and
 * tenant isolation.
 */
const T = today();
const M1 = (() => {
  const d = new Date(`${T.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 1);
  return d.toISOString().slice(0, 7);
})();
let ctx: Ctx;
let owner: TestUser;
let approver: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
const v: Record<string, string> = {};
const R = () => `${org.base}/risk-checks`;
const bill = async (vendor: string, amount: string, post = true) =>
  (
    await ctx
      .http()
      .post(`${org.base}/purchases/documents`)
      .set(owner.auth)
      .send({
        kind: "BILL",
        contactId: v[vendor],
        issueDate: addDays(T, -10),
        post,
        lines: [
          { accountId: org.acc["6600"], quantity: "1", unitPrice: amount },
        ],
      })
      .expect(201)
  ).body as { id: string };
const structure = {
  effectiveFrom: `${M1}-01`,
  components: [
    { code: "BASIC", name: "Basic", kind: "WAGES", monthlyAmount: "30000" },
  ],
};

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Risk Owner");
  approver = await registerUser(ctx, "Risk Approver");
  viewer = await registerUser(ctx, "Risk Viewer");
  outsider = await registerUser(ctx, "Risk Outsider");
  org = await createOrg(ctx, owner, { name: "Risk Watch Pvt Ltd" });
  await createOrg(ctx, outsider, { name: "Other Risk Ltd" });
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: approver.email, role: "APPROVER" })
    .expect(201);
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  for (const fy of new Set(
    [addDays(T, -10), `${M1}-01`].map((d) => fiscalYearForDate(d, 4)),
  ))
    await ctx
      .http()
      .post(`${org.base}/periods/fiscal-years`)
      .set(owner.auth)
      .send({ fiscalYear: fy });
  for (const name of ["Banyan Traders", "Cedar Co"])
    v[name] = (
      await ctx
        .http()
        .post(`${org.base}/contacts`)
        .set(owner.auth)
        .send({ name, isVendor: true })
        .expect(201)
    ).body.id;

  // Bills of 50,000 or more need approval; the author may approve their own.
  await ctx
    .http()
    .put(`${org.base}/approval-policies/BILL`)
    .set(owner.auth)
    .send({ minAmount: "50000", requireDifferentApprover: false })
    .expect(200);
  const big = await bill("Banyan Traders", "60000", false);
  const req = (
    await ctx
      .http()
      .post(`${org.base}/approvals`)
      .set(owner.auth)
      .send({ documentId: big.id })
      .expect(201)
  ).body as { id: string };
  await ctx
    .http()
    .post(`${org.base}/approvals/${req.id}/approve`)
    .set(owner.auth)
    .send({ post: true })
    .expect(200);
  // Just under the level, so it needed no approval.
  await bill("Banyan Traders", "49000");
  await bill("Cedar Co", "10000");

  // Two employee records with the same name, both paid last month.
  await ctx
    .http()
    .put(`${org.base}/payroll/settings`)
    .set(owner.auth)
    .send({})
    .expect(200);
  await validatePayroll(ctx, org.base, owner.auth);
  for (const code of ["E001", "E002"])
    await ctx
      .http()
      .post(`${org.base}/payroll/employees`)
      .set(owner.auth)
      .send({
        code,
        name: "Asha Kulkarni",
        dateOfJoining: `${M1}-01`,
        structure,
      })
      .expect(201);
  const run = (
    await ctx
      .http()
      .post(`${org.base}/payroll/runs`)
      .set(owner.auth)
      .send({ period: M1, payDate: `${M1}-28` })
      .expect(201)
  ).body.id;
  await ctx
    .http()
    .post(`${org.base}/payroll/runs/${run}/post`)
    .set(owner.auth)
    .expect(200);
});
afterAll(async () => {
  await ctx?.app.close();
});

type Anomaly = {
  kind: string;
  label: string;
  severity: string;
  reason: string;
  people: string[];
  source: string | null;
};

describe("risk checks", () => {
  it("finds the approval patterns, naming people rather than ids", async () => {
    const r = (await ctx.http().get(R()).set(owner.auth).expect(200)).body;
    expect(r).toMatchObject({
      asOf: T,
      from: addDays(T, -365),
      currency: "INR",
    });
    const a = r.approvals.anomalies as Anomaly[];
    const of = (kind: string) => a.filter((x) => x.kind === kind);
    expect(of("SELF_APPROVED")).toEqual([
      expect.objectContaining({
        label: "Bill for Banyan Traders",
        severity: "CRITICAL",
        people: ["Risk Owner"],
        source: "DOCUMENT",
      }),
    ]);
    expect(of("QUICK").map((x) => x.label)).toEqual([
      "Bill for Banyan Traders",
    ]);
    expect(of("JUST_BELOW_THRESHOLD")).toHaveLength(1);
    expect(of("JUST_BELOW_THRESHOLD")[0]!.label).toMatch(/^Bill/);
    // The 10,000 bill is nowhere near the level.
    expect(
      a.every(
        (x) =>
          x.kind !== "JUST_BELOW_THRESHOLD" || !x.reason.includes("10,000"),
      ),
    ).toBe(true);
    expect(JSON.stringify(r)).not.toMatch(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"\]/,
    );
  });

  it("measures supplier concentration, round amounts and the first-digit test", async () => {
    const r = (await ctx.http().get(R()).set(owner.auth).expect(200)).body;
    expect(r.concentration).toMatchObject({
      total: "119000.00",
      suppliers: 2,
      topShare: "91.6",
      level: "HIGH",
    });
    expect(
      r.concentration.top.map((t: { name: string; share: string }) => [
        t.name,
        t.share,
      ]),
    ).toEqual([
      ["Banyan Traders", "91.6"],
      ["Cedar Co", "8.4"],
    ]);
    expect(r.patterns).toMatchObject({
      bills: 3,
      payments: 0,
      round: { considered: 3, round: 3, share: "100.0" },
    });
    expect(r.patterns.benford).toMatchObject({
      count: 3,
      conformity: "TOO_FEW",
    });
    expect(r.patterns.benford.rows).toHaveLength(9);
  });

  it("finds payroll anomalies only for people who can read payroll", async () => {
    const r = (await ctx.http().get(R()).set(owner.auth).expect(200)).body;
    expect(r.payroll.checked).toBe(2);
    expect(
      r.payroll.anomalies.map(
        (x: { kind: string; name: string; period: string }) => [
          x.kind,
          x.name,
          x.period,
        ],
      ),
    ).toEqual(expect.arrayContaining([["SAME_NAME", "Asha Kulkarni", M1]]));
    const asApprover = (
      await ctx.http().get(R()).set(approver.auth).expect(200)
    ).body;
    expect(asApprover.payroll).toBeNull();
    expect(asApprover.approvals.anomalies.length).toBe(
      r.approvals.anomalies.length,
    );
  });

  it("needs audit access, and keeps to the organisation", async () => {
    await ctx.http().get(R()).set(viewer.auth).expect(403);
    const res = await ctx.http().get(R()).set(outsider.auth);
    expect([403, 404]).toContain(res.status);
  });
});
