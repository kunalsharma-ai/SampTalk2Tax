import {
  payrollCalendar,
  DEFAULT_PAY_CALENDAR,
} from "@talk2tax/accounting-engine";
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

// Payroll calendars (PAY-004): pay day, inputs cut-off and approval dates per month, and where
// each month's run and statutory payments stand.
const t = today();
const FY =
  Number(t.slice(5, 7)) >= 4
    ? Number(t.slice(0, 4))
    : Number(t.slice(0, 4)) - 1;
const APR = `${FY}-04`;

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
const http = () => ctx.http();
const calendar = async (months = 2) =>
  (
    await http()
      .get(`${org.base}/payroll/calendar?from=${APR}&months=${months}`)
      .set(owner.auth)
      .expect(200)
  ).body;

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Calendar Owner");
  viewer = await registerUser(ctx, "Calendar Viewer");
  org = await createOrg(ctx, owner);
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
      name: "Asha Kulkarni",
      dateOfJoining: `${APR}-01`,
      structure: {
        effectiveFrom: `${APR}-01`,
        components: [
          {
            code: "BASIC",
            name: "Basic",
            kind: "WAGES",
            monthlyAmount: "26000",
          },
        ],
      },
    })
    .expect(201);
});
afterAll(async () => {
  await ctx.app.close();
});

describe("payroll calendars (PAY-004)", () => {
  it("lists pay days, cut-offs and statutory due dates on the default calendar", async () => {
    await http()
      .get(`${org.base}/payroll/calendar?from=${APR}`)
      .set(viewer.auth)
      .expect(403);
    const c = await calendar();
    const expected = payrollCalendar(APR, 2, DEFAULT_PAY_CALENDAR);
    expect(
      c.months.map(
        (m: { payDate: string; inputsCutoff: string; approveBy: string }) => [
          m.payDate,
          m.inputsCutoff,
          m.approveBy,
        ],
      ),
    ).toEqual(expected.map((m) => [m.payDate, m.inputsCutoff, m.approveBy]));
    expect(c.months[0].statutory).toEqual([
      { liability: "PF", dueDate: `${FY}-05-15`, paidOn: null },
      { liability: "ESI", dueDate: `${FY}-05-15`, paidOn: null },
      { liability: "TDS", dueDate: `${FY}-05-07`, paidOn: null },
      { liability: "PT", dueDate: `${FY}-05-31`, paidOn: null },
    ]);
    expect(c.months[0].next).toBe("CREATE_RUN_LATE");
  });

  it("changes the pay day and flags one after the 7th of the next month", async () => {
    await http()
      .put(`${org.base}/payroll/calendar/settings`)
      .set(viewer.auth)
      .send({
        payDay: { kind: "LAST_WORKING_DAY" },
        inputsCutoffDays: 5,
        approvalDays: 2,
        weekend: [0, 6],
      })
      .expect(403);
    const bad = await http()
      .put(`${org.base}/payroll/calendar/settings`)
      .set(owner.auth)
      .send({
        payDay: { kind: "DAY_OF_MONTH", day: 31 },
        inputsCutoffDays: 1,
        approvalDays: 2,
        weekend: [0],
      })
      .expect(422);
    expect(JSON.stringify(bad.body)).toContain(
      "The pay day must be the 1st to the 28th",
    );
    await http()
      .put(`${org.base}/payroll/calendar/settings`)
      .set(owner.auth)
      .send({
        payDay: { kind: "DAY_OF_NEXT_MONTH", day: 10 },
        inputsCutoffDays: 5,
        approvalDays: 2,
        weekend: [0, 6],
      })
      .expect(200);
    const c = await calendar(1);
    expect(c.settings.payDay).toEqual({ kind: "DAY_OF_NEXT_MONTH", day: 10 });
    expect(c.months[0].payDate.slice(0, 7)).toBe(`${FY}-05`);
    expect(c.months[0].late).toBe(true);
    await http()
      .put(`${org.base}/payroll/calendar/settings`)
      .set(owner.auth)
      .send({
        payDay: { kind: "LAST_WORKING_DAY" },
        inputsCutoffDays: 5,
        approvalDays: 2,
        weekend: [0, 6],
      })
      .expect(200);
  });

  it("follows the month's run from draft to paid", async () => {
    const run = (
      await http()
        .post(`${org.base}/payroll/runs`)
        .set(owner.auth)
        .send({ period: APR, payDate: `${APR}-30` })
        .expect(201)
    ).body;
    expect((await calendar(1)).months[0]).toMatchObject({
      next: "POST_LATE",
      run: { id: run.id, status: "DRAFT" },
    });
    await http()
      .post(`${org.base}/payroll/runs/${run.id}/post`)
      .set(owner.auth)
      .expect(200);
    expect((await calendar(1)).months[0].next).toBe("PAY_LATE");
    await http()
      .post(`${org.base}/payroll/runs/${run.id}/payments`)
      .set(owner.auth)
      .send({
        liability: "NET_PAY",
        date: `${APR}-30`,
        bankAccountId: org.acc["1120"],
        reference: "SAL-APR",
      })
      .expect(201);
    await http()
      .post(`${org.base}/payroll/runs/${run.id}/payments`)
      .set(owner.auth)
      .send({
        liability: "PT",
        date: `${FY}-05-20`,
        bankAccountId: org.acc["1120"],
        reference: "PT-APR",
      });
    const m = (await calendar(1)).months[0];
    expect(m).toMatchObject({ next: "DONE", salariesPaidOn: `${APR}-30` });
    const audit = await ctx.db
      .collection("audit_events")
      .countDocuments({ orgId: org.orgId, action: "payroll.calendar_changed" });
    expect(audit).toBe(2);
  });
});
