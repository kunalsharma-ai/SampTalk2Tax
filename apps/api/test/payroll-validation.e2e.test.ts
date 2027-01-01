import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { tenantStorage } from "../src/common/tenant-context";
import {
  bootApp,
  createOrg,
  Ctx,
  registerUser,
  TestUser,
  today,
} from "./helpers";
import { sqlWrite } from "./sql-writes";

/**
 * Regulatory validation of the India payroll rules (PAY-026) against the real API and database: a
 * pay run can be worked out but not posted until an owner records who validated the current rules;
 * a withdrawal blocks posting again; the records are kept as made; only owners and admins record.
 */
const t = today();
const FY =
  Number(t.slice(5, 7)) >= 4
    ? Number(t.slice(0, 4))
    : Number(t.slice(0, 4)) - 1;
const APR = `${FY}-04`;
const MAY = `${FY}-05`;
let ctx: Ctx;
let owner: TestUser;
let accountant: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
const V = () => `${org.base}/payroll/rules-validation`;
const structure = {
  effectiveFrom: `${APR}-01`,
  components: [
    { code: "BASIC", name: "Basic", kind: "WAGES", monthlyAmount: "30000" },
  ],
};
const run = async (period: string) =>
  (
    await ctx
      .http()
      .post(`${org.base}/payroll/runs`)
      .set(owner.auth)
      .send({ period, payDate: `${period}-28` })
      .expect(201)
  ).body.id as string;
const post = (id: string) =>
  ctx
    .http()
    .post(`${org.base}/payroll/runs/${id}/post`)
    .set(owner.auth)
    .send({});

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Rules Owner");
  accountant = await registerUser(ctx, "Rules Accountant");
  org = await createOrg(ctx, owner, { name: "Konkan Payroll Co" });
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: accountant.email, role: "ACCOUNTANT" })
    .expect(201);
  await ctx
    .http()
    .put(`${org.base}/payroll/settings`)
    .set(owner.auth)
    .send({})
    .expect(200);
  await ctx
    .http()
    .post(`${org.base}/payroll/employees`)
    .set(owner.auth)
    .send({
      code: "V001",
      name: "Meera Patil",
      dateOfJoining: `${APR}-01`,
      structure,
    })
    .expect(201);
});
afterAll(async () => ctx?.app.close());

describe("payroll rules validation", () => {
  it("works out a pay run but refuses to post it until the rules are validated", async () => {
    const s = (await ctx.http().get(V()).set(accountant.auth).expect(200)).body;
    expect(s).toMatchObject({
      country: "IN",
      status: "NOT_VALIDATED",
      canPost: false,
      demo: false,
      history: [],
      can: { record: false },
    });
    expect(s.covers.length).toBeGreaterThan(3);
    const id = await run(APR);
    const r = await post(id).expect(409);
    expect(r.body.error).toBe("PAYROLL_RULES_NOT_VALIDATED");
    expect(r.body.message).toMatch(/have not been validated/);
  });

  it("lets only an owner or admin record the sign-off, then posting goes ahead", async () => {
    const body = {
      action: "VALIDATED",
      validatedBy: "R. Deshmukh, Deshmukh & Co",
      qualification: "Chartered accountant",
      validatedOn: t,
      note: "Reviewed PF, ESI, Maharashtra PT and TDS on salary for 2026-27",
    };
    await ctx.http().post(V()).set(accountant.auth).send(body).expect(403);
    await ctx
      .http()
      .post(V())
      .set(owner.auth)
      .send({ ...body, validatedBy: "" })
      .expect(400);
    await ctx
      .http()
      .post(V())
      .set(owner.auth)
      .send({ action: "WITHDRAWN", note: "Nothing to withdraw" })
      .expect(409);
    const s = (
      await ctx.http().post(V()).set(owner.auth).send(body).expect(200)
    ).body;
    expect(s).toMatchObject({
      status: "VALIDATED",
      canPost: true,
      block: null,
    });
    expect(s.history[0]).toMatchObject({
      action: "VALIDATED",
      validatedBy: "R. Deshmukh, Deshmukh & Co",
      qualification: "Chartered accountant",
      validatedOn: t,
      recordedBy: "Rules Owner",
    });
    const id = (
      await ctx
        .http()
        .get(`${org.base}/payroll/runs`)
        .set(owner.auth)
        .expect(200)
    ).body.find((x: { period: string }) => x.period === APR).id;
    await post(id).expect(200);
  });

  it("blocks posting again once the sign-off is withdrawn, and keeps every record", async () => {
    await ctx
      .http()
      .post(V())
      .set(owner.auth)
      .send({
        action: "WITHDRAWN",
        note: "Reviewer asked us to hold until the new PT slabs",
      })
      .expect(200);
    const id = await run(MAY);
    expect((await post(id).expect(409)).body.message).toMatch(/was withdrawn/);
    const s = (await ctx.http().get(V()).set(owner.auth).expect(200)).body;
    expect(s.history.map((h: { action: string }) => h.action)).toEqual([
      "WITHDRAWN",
      "VALIDATED",
    ]);
    await expect(
      sqlWrite(
        ctx,
        `UPDATE payroll_rule_validations SET note = 'x' WHERE org_id = $1::uuid`,
        [org.orgId],
        { bypass: true },
      ),
    ).rejects.toThrow();
    const audit = await tenantStorage.run(
      { bypass: true },
      async () =>
        await ctx.prisma.auditEvent.findMany({
          where: { orgId: org.orgId, action: { startsWith: "payroll.rules_" } },
          orderBy: { createdAt: "asc" },
        }),
    );
    expect(audit.map((a) => a.action)).toEqual([
      "payroll.rules_validated",
      "payroll.rules_validation_withdrawn",
    ]);
  });
});
