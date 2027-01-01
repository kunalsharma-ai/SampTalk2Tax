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

// Variable pay (PAY-008 commissions, PAY-010 overtime), attendance (PAY-012) and overtime
// prediction (PAY-029): each line lands on the month's payslip as a one-off earning.
const t = today();
const FY =
  Number(t.slice(5, 7)) >= 4
    ? Number(t.slice(0, 4))
    : Number(t.slice(0, 4)) - 1;
const APR = `${FY}-04`;
const MAY = `${FY}-05`;

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
const emp: Record<string, string> = {};

interface Slip {
  employee: { id: string; code: string };
  gross: string;
  net: string;
  lopDays: string;
  leaveLopDays: string;
  paidDays: string;
  earnings: { name: string; amount: string; kind: string }[];
}
const slipOf = async (runId: string, code: string) =>
  (
    (
      await ctx
        .http()
        .get(`${org.base}/payroll/runs/${runId}`)
        .set(owner.auth)
        .expect(200)
    ).body.payslips as Slip[]
  ).find((s) => s.employee.code === code)!;

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Payroll Inputs Owner");
  viewer = await registerUser(ctx, "Payroll Inputs Viewer");
  org = await createOrg(ctx, owner);
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  await ctx
    .http()
    .put(`${org.base}/payroll/settings`)
    .set(owner.auth)
    .send({})
    .expect(200);
  await validatePayroll(ctx, org.base, owner.auth);
  const structure = (basic: string) => ({
    effectiveFrom: `${APR}-01`,
    components: [
      { code: "BASIC", name: "Basic", kind: "WAGES", monthlyAmount: basic },
      { code: "HRA", name: "HRA", kind: "EXCLUDED", monthlyAmount: "10000" },
    ],
  });
  emp.asha = (
    await ctx
      .http()
      .post(`${org.base}/payroll/employees`)
      .set(owner.auth)
      .send({
        code: "E001",
        name: "Asha Kulkarni",
        pan: "ZZZPK1001Z",
        dateOfJoining: `${APR}-01`,
        structure: structure("26000"),
      })
      .expect(201)
  ).body.id;
  emp.ravi = (
    await ctx
      .http()
      .post(`${org.base}/payroll/employees`)
      .set(owner.auth)
      .send({
        code: "E002",
        name: "Ravi More",
        dateOfJoining: `${APR}-01`,
        structure: structure("20800"),
      })
      .expect(201)
  ).body.id;
});
afterAll(async () => {
  await ctx.app.close();
});

describe("variable pay on the payslip (PAY-008, PAY-010)", () => {
  let run: { id: string };
  it("adds commission and overtime to the draft payslip", async () => {
    run = (
      await ctx
        .http()
        .post(`${org.base}/payroll/runs`)
        .set(owner.auth)
        .send({ period: APR, payDate: `${APR}-30` })
        .expect(201)
    ).body;
    const before = await slipOf(run.id, "E001");
    expect(before.gross).toBe("36000.00");

    const ot = (
      await ctx
        .http()
        .post(`${org.base}/payroll/inputs`)
        .set(owner.auth)
        .send({
          employeeId: emp.asha,
          period: APR,
          kind: "OVERTIME",
          description: "Stock count",
          hours: "6",
        })
        .expect(201)
    ).body;
    // 26,000 wages / (26 days x 8 hours) = 125 an hour, twice that for overtime.
    expect(ot).toMatchObject({
      rate: "250.00",
      amount: "1500.00",
      countsAsWages: false,
      refreshedRun: "PAY-000001",
    });
    await ctx
      .http()
      .post(`${org.base}/payroll/inputs`)
      .set(owner.auth)
      .send({
        employeeId: emp.asha,
        period: APR,
        kind: "COMMISSION",
        description: "April sales",
        base: "200000",
        rate: "2",
      })
      .expect(201);
    const after = await slipOf(run.id, "E001");
    expect(after.gross).toBe("41500.00");
    expect(after.earnings.map((e) => [e.name, e.amount])).toEqual(
      expect.arrayContaining([
        ["Overtime: Stock count", "1500.00"],
        ["Commission: April sales", "4000.00"],
      ]),
    );

    const bad = await ctx
      .http()
      .post(`${org.base}/payroll/inputs`)
      .set(owner.auth)
      .send({
        employeeId: emp.asha,
        period: APR,
        kind: "OVERTIME",
        description: "x",
        hours: "0",
      })
      .expect(422);
    expect(bad.body.details.issues[0]).toMatch(/hours/);
    await ctx
      .http()
      .post(`${org.base}/payroll/inputs`)
      .set(viewer.auth)
      .send({
        employeeId: emp.asha,
        period: APR,
        kind: "INCENTIVE",
        description: "x",
        amount: "1",
      })
      .expect(403);
  });

  it("removes a line and works the payslip out again", async () => {
    const list = (
      await ctx
        .http()
        .get(`${org.base}/payroll/inputs?period=${APR}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(list).toMatchObject({
      total: "5500.00",
      run: { number: "PAY-000001", status: "DRAFT" },
    });
    const commission = list.inputs.find(
      (x: { kind: string }) => x.kind === "COMMISSION",
    );
    await ctx
      .http()
      .delete(`${org.base}/payroll/inputs/${commission.id}`)
      .set(owner.auth)
      .expect(200);
    expect((await slipOf(run.id, "E001")).gross).toBe("37500.00");
  });

  it("takes overtime and unpaid absence from an attendance file", async () => {
    const r = (
      await ctx
        .http()
        .post(`${org.base}/payroll/attendance/import`)
        .set(owner.auth)
        .send({
          period: APR,
          fileName: "april.csv",
          csv: "Employee code,Days present,Unpaid absence,Overtime hours\nE001,30,0,4\nE002,28,2,0\nE009,1,0,0\n",
        })
        .expect(200)
    ).body;
    expect(r).toMatchObject({
      imported: 2,
      issues: ["Line 4: no employee with code E009"],
      refreshedRun: "PAY-000001",
    });
    const asha = await slipOf(run.id, "E001");
    // Manual overtime 1,500 plus 4 hours from attendance at 250.
    expect(asha.gross).toBe("38500.00");
    const ravi = await slipOf(run.id, "E002");
    expect(ravi.leaveLopDays).toBe("2.0");
    expect(ravi.paidDays).toBe("28.0");
    // Importing again replaces the attendance overtime instead of adding to it.
    await ctx
      .http()
      .post(`${org.base}/payroll/attendance/import`)
      .set(owner.auth)
      .send({ period: APR, csv: "code,present,ot\nE001,30,2\n" })
      .expect(200);
    expect((await slipOf(run.id, "E001")).gross).toBe("38000.00");
    const list = (
      await ctx
        .http()
        .get(`${org.base}/payroll/inputs?period=${APR}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(
      list.attendance
        .map((a: { employee: { code: string }; overtimeHours: string }) => [
          a.employee.code,
          a.overtimeHours,
        ])
        .sort(),
    ).toEqual([
      ["E001", "2"],
      ["E002", "0"],
    ]);
    expect(
      (
        await ctx
          .http()
          .post(`${org.base}/payroll/attendance/import`)
          .set(owner.auth)
          .send({ period: APR, csv: "name\nx" })
          .expect(422)
      ).body.error,
    ).toBe("INVALID_ATTENDANCE");
  });

  it("locks a posted month and predicts overtime from posted months", async () => {
    await ctx
      .http()
      .post(`${org.base}/payroll/runs/${run.id}/post`)
      .set(owner.auth)
      .expect(200);
    expect(
      (
        await ctx
          .http()
          .post(`${org.base}/payroll/inputs`)
          .set(owner.auth)
          .send({
            employeeId: emp.asha,
            period: APR,
            kind: "INCENTIVE",
            description: "Late",
            amount: "100",
          })
          .expect(409)
      ).body.error,
    ).toBe("PERIOD_POSTED");
    const f = (
      await ctx
        .http()
        .get(`${org.base}/payroll/overtime-forecast`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(f.basedOn).toEqual([APR]);
    expect(f.rows).toHaveLength(1);
    expect(f.rows[0]).toMatchObject({
      employee: { code: "E001" },
      predictedHours: "8.0",
      predictedCost: "2000.00",
    });
    // Inputs for a month with no run yet are kept and picked up when the run is created.
    await ctx
      .http()
      .post(`${org.base}/payroll/inputs`)
      .set(owner.auth)
      .send({
        employeeId: emp.ravi,
        period: MAY,
        kind: "ARREARS",
        description: "April increment",
        amount: "800",
      })
      .expect(201);
    const may = (
      await ctx
        .http()
        .post(`${org.base}/payroll/runs`)
        .set(owner.auth)
        .send({ period: MAY, payDate: `${MAY}-31` })
        .expect(201)
    ).body;
    const ravi = await slipOf(may.id, "E002");
    expect(
      ravi.earnings.find((e) => e.name === "Arrears: April increment"),
    ).toMatchObject({ amount: "800.00", kind: "WAGES" });
  });
});
