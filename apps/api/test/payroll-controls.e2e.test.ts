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

// Payroll controls (PAY-019 to PAY-032): approval before posting, cost allocation to departments
// and projects carried into the journal, payroll analysis, checks against last month, compliance.
const t = today();
const FY =
  Number(t.slice(5, 7)) >= 4
    ? Number(t.slice(0, 4))
    : Number(t.slice(0, 4)) - 1;
const APR = `${FY}-04`;
const MAY = `${FY}-05`;

let ctx: Ctx;
let owner: TestUser;
let admin: TestUser;
let approver: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
const emp: Record<string, string> = {};
const dim: Record<string, string> = {};
let apr: { id: string; journalEntryId: string | null };

const salary = (from: string, basic: string, hra: string) => ({
  effectiveFrom: from,
  components: [
    { code: "BASIC", name: "Basic", kind: "WAGES", monthlyAmount: basic },
    {
      code: "HRA",
      name: "House rent allowance",
      kind: "EXCLUDED",
      monthlyAmount: hra,
    },
  ],
});

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Payroll Preparer");
  admin = await registerUser(ctx, "Payroll Approver");
  approver = await registerUser(ctx, "Approver Without Salaries");
  org = await createOrg(ctx, owner);
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: admin.email, role: "ADMIN" })
    .expect(201);
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: approver.email, role: "APPROVER" })
    .expect(201);
  await ctx
    .http()
    .put(`${org.base}/payroll/settings`)
    .set(owner.auth)
    .send({
      pfEstablishmentCode: "MHBAN0012345000",
      esiEmployerCode: "31000123450001001",
    })
    .expect(200);
  await validatePayroll(ctx, org.base, owner.auth);
  for (const [type, code, name] of [
    ["DEPARTMENT", "D01", "Sales"],
    ["DEPARTMENT", "D02", "Operations"],
    ["PROJECT", "P01", "Warehouse build"],
  ])
    dim[name] = (
      await ctx
        .http()
        .post(`${org.base}/dimensions`)
        .set(owner.auth)
        .send({ type, code, name })
        .expect(201)
    ).body.id;
  const add = async (k: string, body: Record<string, unknown>) =>
    (emp[k] = (
      await ctx
        .http()
        .post(`${org.base}/payroll/employees`)
        .set(owner.auth)
        .send(body)
        .expect(201)
    ).body.id);
  const bank = {
    bankAccountName: "Salary holder",
    bankAccountNumber: "50100012345678",
    bankIfsc: "HDFC0001234",
  };
  await add("asha", {
    code: "E001",
    name: "Asha Kulkarni",
    pan: "ZZZPK1001Z",
    uan: "100200300400",
    dateOfJoining: `${APR}-01`,
    workStateCode: "27",
    ...bank,
    structure: salary(`${APR}-01`, "60000", "30000"),
  });
  await add("ravi", {
    code: "E002",
    name: "Ravi More",
    dateOfJoining: `${APR}-01`,
    workStateCode: "27",
    ...bank,
    structure: salary(`${APR}-01`, "10000", "5000"),
  });
});
afterAll(async () => {
  await ctx.app.close();
});

describe("cost allocation (PAY-020)", () => {
  it("validates and saves how an employee is split", async () => {
    const bad = await ctx
      .http()
      .put(`${org.base}/payroll/allocations/${emp.asha}`)
      .set(owner.auth)
      .send({
        splits: [
          { departmentId: dim.Sales, projectId: null, percent: "60" },
          { departmentId: dim.Operations, projectId: null, percent: "30" },
        ],
      })
      .expect(422);
    expect(bad.body.details.issues).toContain(
      "The shares add up to 90%, not 100%",
    );
    const wrong = await ctx
      .http()
      .put(`${org.base}/payroll/allocations/${emp.asha}`)
      .set(owner.auth)
      .send({
        splits: [
          {
            departmentId: dim["Warehouse build"],
            projectId: null,
            percent: "100",
          },
        ],
      })
      .expect(422);
    expect(wrong.body.details.issues[0]).toMatch(/department not found/);
    const ok = await ctx
      .http()
      .put(`${org.base}/payroll/allocations/${emp.asha}`)
      .set(owner.auth)
      .send({
        splits: [
          { departmentId: dim.Sales, projectId: null, percent: "60" },
          {
            departmentId: dim.Operations,
            projectId: dim["Warehouse build"],
            percent: "40",
          },
        ],
      })
      .expect(200);
    expect(
      ok.body.splits.map(
        (s: {
          department: string;
          project: string | null;
          percent: string;
        }) => [s.department, s.project, s.percent],
      ),
    ).toEqual([
      ["Sales", null, "60"],
      ["Operations", "Warehouse build", "40"],
    ]);
    const list = (
      await ctx
        .http()
        .get(`${org.base}/payroll/allocations`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(
      list.departments.map((d: { name: string }) => d.name).sort(),
    ).toEqual(["Operations", "Sales"]);
    expect(
      list.employees.find(
        (e: { employeeId: string }) => e.employeeId === emp.ravi,
      ).splits,
    ).toEqual([]);
    await ctx
      .http()
      .put(`${org.base}/payroll/allocations/${emp.asha}`)
      .set(approver.auth)
      .send({ splits: [] })
      .expect(403);
  });
});

describe("approval before posting (PAY-019) and checks (PAY-027, PAY-031, PAY-032)", () => {
  it("needs approval when the policy says so, by someone who did not prepare the run", async () => {
    await ctx
      .http()
      .put(`${org.base}/payroll/controls/policy`)
      .set(owner.auth)
      .send({ requireApproval: true, netChangeThresholdPercent: "20" })
      .expect(200);
    apr = (
      await ctx
        .http()
        .post(`${org.base}/payroll/runs`)
        .set(owner.auth)
        .send({ period: APR, payDate: `${APR}-30` })
        .expect(201)
    ).body;

    const c = (
      await ctx
        .http()
        .get(`${org.base}/payroll/runs/${apr.id}/controls`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(c.approval).toMatchObject({
      required: true,
      approved: false,
      approvals: [],
    });
    const codes = c.checks.map(
      (x: { code: string; employees: string[] }) =>
        `${x.code}:${x.employees.join(",")}`,
    );
    expect(codes).toContain("SHARED_BANK_ACCOUNT:Asha Kulkarni,Ravi More");
    expect(codes).toContain("MISSING_PAN:Ravi More");
    expect(codes).toContain("MISSING_UAN:Ravi More");
    expect(JSON.stringify(c)).not.toContain("50100012345678");
    expect(c.comparedWith).toBeNull();

    expect(
      (
        await ctx
          .http()
          .post(`${org.base}/payroll/runs/${apr.id}/post`)
          .set(owner.auth)
          .expect(409)
      ).body.error,
    ).toBe("APPROVAL_REQUIRED");
    expect(
      (
        await ctx
          .http()
          .post(`${org.base}/payroll/runs/${apr.id}/approve`)
          .set(owner.auth)
          .send({})
          .expect(403)
      ).body.error,
    ).toBe("OWN_PAY_RUN");
    // An approver who cannot see salaries cannot approve them.
    expect(
      (
        await ctx
          .http()
          .post(`${org.base}/payroll/runs/${apr.id}/approve`)
          .set(approver.auth)
          .send({})
          .expect(403)
      ).body.error,
    ).toBe("FORBIDDEN");
    await ctx
      .http()
      .get(`${org.base}/payroll/runs/${apr.id}/controls`)
      .set(approver.auth)
      .expect(403);

    const ok = (
      await ctx
        .http()
        .post(`${org.base}/payroll/runs/${apr.id}/approve`)
        .set(admin.auth)
        .send({ note: "Checked against offer letters" })
        .expect(200)
    ).body;
    expect(ok.approval).toMatchObject({ required: true, approved: true });
    expect(ok.approval.approvals[0]).toMatchObject({
      approvedBy: "Payroll Approver",
      note: "Checked against offer letters",
      current: true,
    });
    expect(
      (
        await ctx
          .http()
          .post(`${org.base}/payroll/runs/${apr.id}/approve`)
          .set(admin.auth)
          .send({})
          .expect(409)
      ).body.error,
    ).toBe("ALREADY_APPROVED");
  });

  it("drops the approval when a payslip changes after it", async () => {
    await ctx
      .http()
      .put(`${org.base}/payroll/runs/${apr.id}/payslips/${emp.ravi}`)
      .set(owner.auth)
      .send({ lopDays: "2", oneOffs: [] })
      .expect(200);
    const c = (
      await ctx
        .http()
        .get(`${org.base}/payroll/runs/${apr.id}/controls`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(c.approval.approved).toBe(false);
    expect(c.approval.approvals[0].current).toBe(false);
    expect(
      (
        await ctx
          .http()
          .post(`${org.base}/payroll/runs/${apr.id}/post`)
          .set(owner.auth)
          .expect(409)
      ).body.message,
    ).toMatch(/changed after it was approved/);
    await ctx
      .http()
      .post(`${org.base}/payroll/runs/${apr.id}/approve`)
      .set(admin.auth)
      .send({ note: "Loss of pay agreed" })
      .expect(200);
    apr = (
      await ctx
        .http()
        .post(`${org.base}/payroll/runs/${apr.id}/post`)
        .set(owner.auth)
        .expect(200)
    ).body;
  });

  it("splits the salary debits in the journal by department and project", async () => {
    const run = (
      await ctx
        .http()
        .get(`${org.base}/payroll/runs/${apr.id}`)
        .set(owner.auth)
        .expect(200)
    ).body as { payslips: { employee: { code: string }; gross: string }[] };
    const asha = run.payslips.find((p) => p.employee.code === "E001")!.gross;
    const ravi = run.payslips.find((p) => p.employee.code === "E002")!.gross;
    const j = (
      await ctx
        .http()
        .get(`${org.base}/journals/${apr.journalEntryId}`)
        .set(owner.auth)
        .expect(200)
    ).body as {
      lines: {
        accountId: string;
        debit: string;
        departmentId: string | null;
        projectId: string | null;
        description: string;
      }[];
    };
    const salaries = j.lines.filter((l) => l.description === "Gross salaries");
    const by = (d: string | null, p: string | null) =>
      salaries.find(
        (l) => (l.departmentId ?? null) === d && (l.projectId ?? null) === p,
      );
    expect(Number(by(dim.Sales, null)!.debit)).toBeCloseTo(
      Number(asha) * 0.6,
      2,
    );
    expect(
      Number(by(dim.Operations, dim["Warehouse build"])!.debit),
    ).toBeCloseTo(Number(asha) * 0.4, 2);
    expect(Number(by(null, null)!.debit)).toBeCloseTo(Number(ravi), 2);
    expect(salaries).toHaveLength(3);
  });

  it("flags a big change in net pay against the month before", async () => {
    await ctx
      .http()
      .post(`${org.base}/payroll/employees/${emp.asha}/salaries`)
      .set(owner.auth)
      .send(salary(`${MAY}-01`, "90000", "45000"))
      .expect(201);
    const may = (
      await ctx
        .http()
        .post(`${org.base}/payroll/runs`)
        .set(owner.auth)
        .send({ period: MAY, payDate: `${MAY}-31` })
        .expect(201)
    ).body;
    const c = (
      await ctx
        .http()
        .get(`${org.base}/payroll/runs/${may.id}/controls`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(c.comparedWith).toMatchObject({ period: APR });
    const jump = c.checks.find(
      (x: { code: string }) => x.code === "NET_PAY_CHANGE",
    );
    expect(jump).toMatchObject({ employees: ["Asha Kulkarni"] });
    expect(jump.message).toMatch(/net pay up/);
  });
});

describe("analysis (PAY-021, PAY-022) and compliance (PAY-032)", () => {
  it("shares posted payroll cost by department and by project", async () => {
    const d = (
      await ctx
        .http()
        .get(`${org.base}/payroll/analysis?from=${APR}&to=${MAY}&by=DEPARTMENT`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(d.runs).toBe(1);
    expect(d.periods).toEqual([APR]);
    const names = d.rows.map((r: { name: string }) => r.name).sort();
    expect(names).toEqual(["No department", "Operations", "Sales"]);
    const sales = d.rows.find((r: { name: string }) => r.name === "Sales");
    expect(sales.byPeriod[APR].people).toBe("0.6");
    const p = (
      await ctx
        .http()
        .get(`${org.base}/payroll/analysis?from=${APR}&to=${APR}&by=PROJECT`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(p.rows.map((r: { name: string }) => r.name).sort()).toEqual([
      "No project",
      "Warehouse build",
    ]);
    await ctx
      .http()
      .get(`${org.base}/payroll/analysis?from=${MAY}&to=${APR}`)
      .set(owner.auth)
      .expect(422);
  });

  it("lists statutory amounts still to pay and missing employee records", async () => {
    const c = (
      await ctx
        .http()
        .get(`${org.base}/payroll/compliance`)
        .set(owner.auth)
        .expect(200)
    ).body;
    const tds = c.remittances.find(
      (r: { liability: string; period: string }) =>
        r.liability === "TDS" && r.period === APR,
    );
    const pf = c.remittances.find(
      (r: { liability: string; period: string }) =>
        r.liability === "PF" && r.period === APR,
    );
    expect(pf).toMatchObject({ dueDate: `${MAY}-15` });
    if (tds) expect(tds.dueDate).toBe(`${MAY}-07`);
    expect(c.records.map((r: { code: string }) => r.code)).toEqual(
      expect.arrayContaining(["MISSING_PAN", "SHARED_BANK_ACCOUNT"]),
    );
    expect(JSON.stringify(c)).not.toContain("50100012345678");
  });
});
