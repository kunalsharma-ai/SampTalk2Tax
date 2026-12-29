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
 * Professional tax for states that are not built in (PAY-025) against the real API and database:
 * an employee working in Karnataka has no professional tax until the organisation enters a
 * schedule; then the pay run deducts it, with the source on the payslip. Schedules are checked,
 * kept as entered and withdrawn with a reason; Maharashtra cannot be replaced; permissions.
 * The slabs here are synthetic, not any state's real rates.
 */
const T = today();
const APR = `${Number(T.slice(0, 4)) - (T.slice(5, 7) < "04" ? 1 : 0)}-04`;
let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
const http = () => ctx.http();
const S = () => `${org.base}/payroll/pt-schedules`;
const schedule = {
  stateCode: "29",
  effectiveFrom: APR,
  slabs: {
    GENERAL: [
      { above: "15000", monthly: "150" },
      { above: "25000", monthly: "200", february: "300" },
    ],
  },
  source: "Test schedule, not real rates",
};

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "PT Schedules Owner");
  viewer = await registerUser(ctx, "PT Schedules Viewer");
  org = await createOrg(ctx, owner, { name: "PT Schedules Pvt Ltd" });
  await http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  await http()
    .put(`${org.base}/payroll/settings`)
    .set(owner.auth)
    .send({})
    .expect(200);
  await validatePayroll(ctx, org.base, owner.auth);
  await http()
    .post(`${org.base}/payroll/employees`)
    .set(owner.auth)
    .send({
      code: "E001",
      name: "Kavya B",
      workStateCode: "29",
      dateOfJoining: `${APR}-01`,
      structure: {
        effectiveFrom: `${APR}-01`,
        components: [
          {
            code: "BASIC",
            name: "Basic",
            kind: "WAGES",
            monthlyAmount: "30000",
          },
        ],
      },
    })
    .expect(201);
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("professional tax schedules (PAY-025)", () => {
  it("shows a state employees work in that has no professional tax yet", async () => {
    const r = (await http().get(S()).set(owner.auth).expect(200)).body;
    expect(r.builtIn).toEqual([{ stateCode: "27", state: "Maharashtra" }]);
    expect(r.uncovered).toEqual([
      { stateCode: "29", state: "Karnataka", employees: 1 },
    ]);
    const run = (
      await http()
        .post(`${org.base}/payroll/runs`)
        .set(owner.auth)
        .send({ period: APR, payDate: `${APR}-30` })
        .expect(201)
    ).body;
    expect(run.payslips[0].pt).toMatchObject({ amount: "0.00" });
    expect(run.payslips[0].pt.note).toMatch(/not built in; enter its slabs/);
    await http()
      .delete(`${org.base}/payroll/runs/${run.id}`)
      .set(owner.auth)
      .expect(200);
  });

  it("refuses bad schedules, Maharashtra, and people who cannot manage payroll", async () => {
    const over = await http()
      .post(S())
      .set(owner.auth)
      .send({
        ...schedule,
        slabs: { GENERAL: [{ above: "10000", monthly: "250" }] },
      })
      .expect(422);
    expect(over.body.message).toMatch(
      /above the Rs 2,500 limit of Article 276\(2\)/,
    );
    const mh = await http()
      .post(S())
      .set(owner.auth)
      .send({ ...schedule, stateCode: "27" })
      .expect(422);
    expect(mh.body.message).toMatch(/built in/);
    await http().post(S()).set(viewer.auth).send(schedule).expect(403);
    await http()
      .post(S())
      .set(owner.auth)
      .send({ ...schedule, slabs: { GENERAL: [] } })
      .expect(400);
  });

  it("deducts the entered slabs in the pay run, with the source on the payslip", async () => {
    const s = (
      await http().post(S()).set(owner.auth).send(schedule).expect(201)
    ).body;
    expect(s).toMatchObject({
      state: "Karnataka",
      status: "ACTIVE",
      slabs: { WOMAN: [] },
    });
    await http().post(S()).set(owner.auth).send(schedule).expect(409);
    expect((await http().get(S()).set(viewer.auth).expect(403)).status).toBe(
      403,
    );
    expect(
      (await http().get(S()).set(owner.auth).expect(200)).body.uncovered,
    ).toEqual([]);
    const run = (
      await http()
        .post(`${org.base}/payroll/runs`)
        .set(owner.auth)
        .send({ period: APR, payDate: `${APR}-30` })
        .expect(201)
    ).body;
    expect(run.payslips[0].pt.amount).toBe("200.00");
    expect(run.payslips[0].pt.note).toMatch(
      /Karnataka: schedule entered by the organisation from .* \(Test schedule, not real rates\)/,
    );
    await http()
      .delete(`${org.base}/payroll/runs/${run.id}`)
      .set(owner.auth)
      .expect(200);

    // Withdrawn, it no longer applies.
    await http()
      .post(`${S()}/${s.id}/withdraw`)
      .set(owner.auth)
      .send({ reason: "" })
      .expect(400);
    const w = (
      await http()
        .post(`${S()}/${s.id}/withdraw`)
        .set(owner.auth)
        .send({ reason: "Entered for the wrong year" })
        .expect(200)
    ).body;
    expect(w.status).toBe("WITHDRAWN");
    await http()
      .post(`${S()}/${s.id}/withdraw`)
      .set(owner.auth)
      .send({ reason: "Again" })
      .expect(409);
    const again = (
      await http()
        .post(`${org.base}/payroll/runs`)
        .set(owner.auth)
        .send({ period: APR, payDate: `${APR}-30` })
        .expect(201)
    ).body;
    expect(again.payslips[0].pt.amount).toBe("0.00");
  });
});
