import { randomUUID } from "node:crypto";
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

// Workforce planning: salary cost forecast (PAY-028), budget simulations (PAY-034) and cost
// optimisation from posted payroll (PAY-030).
const t = today();
const FY =
  Number(t.slice(5, 7)) >= 4
    ? Number(t.slice(0, 4))
    : Number(t.slice(0, 4)) - 1;
const APR = `${FY}-04`;
const MAY = `${FY}-05`;
const JUN = `${FY}-06`;
const JUL = `${FY}-07`;
const AUG = `${FY}-08`;

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
const emp: Record<string, string> = {};
const dim: Record<string, string> = {};
const http = () => ctx.http();

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Workforce Owner");
  viewer = await registerUser(ctx, "Workforce Viewer");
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
  for (const [code, name] of [
    ["D01", "Sales"],
    ["D02", "Operations"],
  ])
    dim[name] = (
      await http()
        .post(`${org.base}/dimensions`)
        .set(owner.auth)
        .send({ type: "DEPARTMENT", code, name })
        .expect(201)
    ).body.id;
  const add = async (
    code: string,
    name: string,
    basic: string,
    dept: string,
  ) => {
    const id = (
      await http()
        .post(`${org.base}/payroll/employees`)
        .set(owner.auth)
        .send({
          code,
          name,
          dateOfJoining: `${APR}-01`,
          structure: {
            effectiveFrom: `${APR}-01`,
            components: [
              {
                code: "BASIC",
                name: "Basic",
                kind: "WAGES",
                monthlyAmount: basic,
              },
            ],
          },
        })
        .expect(201)
    ).body.id as string;
    await http()
      .put(`${org.base}/payroll/allocations/${id}`)
      .set(owner.auth)
      .send({
        splits: [{ departmentId: dim[dept], projectId: null, percent: "100" }],
      })
      .expect(200);
    return id;
  };
  emp.asha = await add("E001", "Asha Kulkarni", "60000", "Operations");
  emp.ravi = await add("E002", "Ravi More", "30000", "Sales");
});
afterAll(async () => {
  await ctx.app.close();
});

const scenario = {
  name: "Hire an analyst, Asha leaves",
  from: JUN,
  months: 3,
  budget: "260000",
  changes: [
    {
      kind: "HIRE",
      label: "Analyst",
      departmentId: null as string | null,
      monthlyGross: "25000",
      month: JUL,
      count: 1,
    },
    { kind: "LEAVER", employeeId: "", month: AUG },
    {
      kind: "INCREMENT",
      percent: "10",
      month: JUN,
      departmentId: null as string | null,
    },
  ],
};

describe("salary cost forecast and simulations (PAY-028, PAY-034)", () => {
  it("forecasts salary cost by month and department; viewers cannot see it", async () => {
    await http()
      .get(`${org.base}/payroll/workforce/forecast?from=${JUN}&months=3`)
      .set(viewer.auth)
      .expect(403);
    const f = (
      await http()
        .get(`${org.base}/payroll/workforce/forecast?from=${JUN}&months=3`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(
      f.forecast.months.map((m: { headcount: number; total: string }) => [
        m.headcount,
        m.total,
      ]),
    ).toEqual([
      [2, "90000.00"],
      [2, "90000.00"],
      [2, "90000.00"],
    ]);
    expect(
      f.forecast.months[0].byDepartment.map(
        (d: { department: string; total: string }) => [d.department, d.total],
      ),
    ).toEqual([
      ["Operations", "60000.00"],
      ["Sales", "30000.00"],
    ]);
  });

  it("refuses a change about someone who is not an employee", async () => {
    const bad = {
      ...scenario,
      changes: [{ kind: "LEAVER", employeeId: randomUUID(), month: AUG }],
    };
    const r = await http()
      .post(`${org.base}/payroll/workforce/simulate`)
      .set(owner.auth)
      .send(bad)
      .expect(422);
    expect(JSON.stringify(r.body)).toContain("Change 1: Choose who leaves");
  });

  it("saves a scenario and compares it with the plan and the budget", async () => {
    scenario.changes[0]!.departmentId = dim.Operations!;
    (scenario.changes[1] as { employeeId: string }).employeeId = emp.asha!;
    scenario.changes[2]!.departmentId = dim.Sales!;
    await http()
      .post(`${org.base}/payroll/workforce/scenarios`)
      .set(viewer.auth)
      .send(scenario)
      .expect(403);
    const s = (
      await http()
        .post(`${org.base}/payroll/workforce/scenarios`)
        .set(owner.auth)
        .send(scenario)
        .expect(201)
    ).body;
    // June 93,000 (Ravi +10%); July 118,000 (analyst); August 58,000 (Asha gone).
    expect(
      s.comparison.months.map((m: { scenario: string }) => m.scenario),
    ).toEqual(["93000.00", "118000.00", "58000.00"]);
    expect(s.comparison).toMatchObject({
      baseline: "270000.00",
      scenario: "269000.00",
      difference: "-1000.00",
      budgetVariance: "9000.00",
      fitsBudget: false,
      headcountChange: 0,
    });
    expect(
      s.byDepartment.map((d: { department: string; total: string }) => [
        d.department,
        d.total,
      ]),
    ).toEqual([
      ["Operations", "170000.00"],
      ["Sales", "99000.00"],
    ]);
    expect(s.changes[1].describe).toBe(
      `Asha Kulkarni (E001) leaves from August ${FY}`,
    );
    const list = (
      await http()
        .get(`${org.base}/payroll/workforce/scenarios`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(list).toHaveLength(1);
    const again = (
      await http()
        .put(`${org.base}/payroll/workforce/scenarios/${s.id}`)
        .set(owner.auth)
        .send({ ...scenario, budget: "300000" })
        .expect(200)
    ).body;
    expect(again.comparison.fitsBudget).toBe(true);
    await http()
      .delete(`${org.base}/payroll/workforce/scenarios/${s.id}`)
      .set(owner.auth)
      .expect(200);
    await http()
      .get(`${org.base}/payroll/workforce/scenarios/${s.id}`)
      .set(owner.auth)
      .expect(404);
  });
});

describe("cost optimisation (PAY-030)", () => {
  it("finds routine overtime in posted months and uses the employer rate from payslips", async () => {
    for (const period of [APR, MAY]) {
      await http()
        .post(`${org.base}/payroll/inputs`)
        .set(owner.auth)
        .send({
          employeeId: emp.ravi,
          period,
          kind: "OVERTIME",
          description: "Peak season",
          hours: "20",
          rate: "300",
        })
        .expect(201);
      const run = (
        await http()
          .post(`${org.base}/payroll/runs`)
          .set(owner.auth)
          .send({ period, payDate: `${period}-28` })
          .expect(201)
      ).body;
      await http()
        .post(`${org.base}/payroll/runs/${run.id}/post`)
        .set(owner.auth)
        .expect(200);
    }
    const o = (
      await http()
        .get(`${org.base}/payroll/workforce/optimisation`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(o.basedOn).toEqual([APR, MAY]);
    const ot = o.suggestions.find(
      (s: { code: string }) => s.code === "OVERTIME_HEAVY",
    );
    // 6,000 overtime on 36,000 gross: the premium half of it (2x rate) is the saving.
    expect(ot).toMatchObject({
      employeeId: emp.ravi,
      monthlySaving: "3000.00",
      severity: "MEDIUM",
    });
    const f = (
      await http()
        .get(`${org.base}/payroll/workforce/forecast?from=${JUN}&months=1`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(Number(f.averageEmployerRate)).toBeGreaterThan(0); // not money
  });
});
