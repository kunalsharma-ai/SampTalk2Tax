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

// Salary advances and employee loans (PAY-013, PAY-014): paid from the bank, recovered from net
// pay by pay runs, repaid directly, and voided when paid by mistake.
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
const emp: Record<string, string> = {};

interface Loan {
  id: string;
  reference: string;
  status: string;
  outstanding: string;
  recovered: string;
  repaid: string;
  issueJournalEntryId: string;
  schedule: { period: string; amount: string; after: string }[];
  recoveries: { payRunId: string; amount: string; reversed: boolean }[];
}
interface Run {
  id: string;
  status: string;
  journalEntryId: string;
  loanRecoveries: string;
  totals: { net: string };
  liabilities: { liability: string; amount: string }[];
  payslips: { employee: { code: string }; net: string; loanRecovery: string }[];
  remittances: {
    id: string;
    liability: string;
    amount: string;
    status: string;
  }[];
}
type Line = {
  accountId: string;
  debit: string;
  credit: string;
  description: string;
};
const http = () => ctx.http();
const journal = async (id: string) =>
  (await http().get(`${org.base}/journals/${id}`).set(owner.auth).expect(200))
    .body as { lines: Line[] };
const loan = async (id: string) =>
  (
    await http()
      .get(`${org.base}/payroll/loans/${id}`)
      .set(owner.auth)
      .expect(200)
  ).body as Loan;
const issue = (body: Record<string, unknown>) =>
  http()
    .post(`${org.base}/payroll/loans`)
    .set(owner.auth)
    .send({
      bankAccountId: org.acc["1120"],
      issuedOn: `${APR}-02`,
      firstRecoveryMonth: APR,
      ...body,
    });

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Employee Loans Owner");
  viewer = await registerUser(ctx, "Employee Loans Viewer");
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
  const structure = (basic: string) => ({
    effectiveFrom: `${APR}-01`,
    components: [
      { code: "BASIC", name: "Basic", kind: "WAGES", monthlyAmount: basic },
      { code: "HRA", name: "HRA", kind: "EXCLUDED", monthlyAmount: "10000" },
    ],
  });
  for (const [k, code, name, basic] of [
    ["asha", "E001", "Asha Kulkarni", "26000"],
    ["ravi", "E002", "Ravi More", "20800"],
  ] as const)
    emp[k] = (
      await http()
        .post(`${org.base}/payroll/employees`)
        .set(owner.auth)
        .send({
          code,
          name,
          dateOfJoining: `${APR}-01`,
          structure: structure(basic),
        })
        .expect(201)
    ).body.id;
});
afterAll(async () => {
  await ctx.app.close();
});

describe("employee loans and advances (PAY-013, PAY-014)", () => {
  let asha: Loan;
  let ravi: Loan;
  let run: Run;

  it("refuses a recovery larger than the loan, and people without payroll access", async () => {
    const bad = await issue({
      employeeId: emp.asha,
      kind: "LOAN",
      principal: "1000",
      monthlyInstalment: "2000",
    }).expect(422);
    expect(JSON.stringify(bad.body)).toContain(
      "The monthly recovery cannot be more than the amount",
    );
    await http().get(`${org.base}/payroll/loans`).set(viewer.auth).expect(403);
  });

  it("pays a loan out of the bank with a schedule of recoveries", async () => {
    asha = (
      await issue({
        employeeId: emp.asha,
        kind: "LOAN",
        principal: "30000",
        monthlyInstalment: "12000",
        note: "Medical",
      }).expect(201)
    ).body;
    expect(asha.reference).toMatch(/^EL-\d{4}$/);
    expect(asha.status).toBe("ACTIVE");
    expect(asha.schedule.map((s) => s.amount)).toEqual([
      "12000.00",
      "12000.00",
      "6000.00",
    ]);
    const j = await journal(asha.issueJournalEntryId);
    expect(j.lines.find((l) => l.accountId === org.acc["1120"])!.credit).toBe(
      "30000.00",
    );
    expect(j.lines.find((l) => l.debit === "30000.00")).toBeTruthy();
    ravi = (
      await issue({
        employeeId: emp.ravi,
        kind: "ADVANCE",
        principal: "5000",
        monthlyInstalment: "5000",
        firstRecoveryMonth: `${FY}-05`,
      }).expect(201)
    ).body;
    const list = (
      await http().get(`${org.base}/payroll/loans`).set(owner.auth).expect(200)
    ).body;
    expect(list.outstanding).toBe("35000.00");
    expect(list.active).toBe(2);
  });

  it("recovers the month's instalment from net pay in the pay run", async () => {
    run = (
      await http()
        .post(`${org.base}/payroll/runs`)
        .set(owner.auth)
        .send({ period: APR, payDate: `${APR}-30` })
        .expect(201)
    ).body;
    const a = run.payslips.find((p) => p.employee.code === "E001")!;
    const r = run.payslips.find((p) => p.employee.code === "E002")!;
    expect(a.loanRecovery).toBe("12000.00");
    expect(r.loanRecovery).toBe("0.00"); // the advance starts in May
    expect(run.loanRecoveries).toBe("12000.00");
    const netPay = run.liabilities.find((l) => l.liability === "NET_PAY")!;
    expect(netPay.amount).toBe((Number(run.totals.net) - 12000).toFixed(2)); // not money

    run = (
      await http()
        .post(`${org.base}/payroll/runs/${run.id}/post`)
        .set(owner.auth)
        .expect(200)
    ).body;
    const j = await journal(run.journalEntryId);
    const recovery = j.lines.find(
      (l) => l.description === "Loan and advance recoveries",
    )!;
    expect(recovery.credit).toBe("12000.00");
    const net = j.lines.find((l) => l.description === "Net salaries payable")!;
    expect(net.credit).toBe((Number(run.totals.net) - 12000).toFixed(2)); // not money
    const after = await loan(asha.id);
    expect(after.outstanding).toBe("18000.00");
    expect(after.recovered).toBe("12000.00");
    expect(after.schedule[0]!.period).toBe(`${FY}-05`);

    const slip = (
      await http()
        .get(`${org.base}/payroll/runs/${run.id}/payslips/${emp.asha}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(slip.loanRecovery).toBe("12000.00");
    expect(slip.paidToBank).toBe((Number(a.net) - 12000).toFixed(2)); // not money
  });

  it("pays only what is left of net salaries", async () => {
    run = (
      await http()
        .post(`${org.base}/payroll/runs/${run.id}/payments`)
        .set(owner.auth)
        .send({
          liability: "NET_PAY",
          date: `${APR}-30`,
          bankAccountId: org.acc["1120"],
          reference: "SAL-APR",
        })
        .expect(201)
    ).body;
    const paid = run.remittances.find((x) => x.liability === "NET_PAY")!;
    expect(paid.amount).toBe((Number(run.totals.net) - 12000).toFixed(2)); // not money
  });

  it("gives the recovery back when the run is voided", async () => {
    const paid = run.remittances.find((x) => x.liability === "NET_PAY")!;
    await http()
      .post(`${org.base}/payroll/runs/${run.id}/payments/${paid.id}/void`)
      .set(owner.auth)
      .send({ reason: "Wrong batch" })
      .expect(200);
    await http()
      .post(`${org.base}/payroll/runs/${run.id}/void`)
      .set(owner.auth)
      .send({ reason: "Redo" })
      .expect(200);
    const after = await loan(asha.id);
    expect(after.outstanding).toBe("30000.00");
    expect(after.recoveries.every((r) => r.reversed)).toBe(true);
  });

  it("takes a direct repayment and closes the loan once paid off", async () => {
    await http()
      .post(`${org.base}/payroll/loans/${asha.id}/repay`)
      .set(owner.auth)
      .send({
        date: `${APR}-20`,
        amount: "40000",
        bankAccountId: org.acc["1120"],
        reference: "UPI",
      })
      .expect(422);
    const done = (
      await http()
        .post(`${org.base}/payroll/loans/${asha.id}/repay`)
        .set(owner.auth)
        .send({
          date: `${APR}-20`,
          amount: "30000",
          bankAccountId: org.acc["1120"],
          reference: "UPI 4471",
        })
        .expect(200)
    ).body as Loan;
    expect(done.status).toBe("CLOSED");
    expect(done.repaid).toBe("30000.00");
    await http()
      .post(`${org.base}/payroll/loans/${asha.id}/void`)
      .set(owner.auth)
      .send({ reason: "x" })
      .expect(409);
  });

  it("voids an advance paid by mistake and reverses its payment", async () => {
    const v = (
      await http()
        .post(`${org.base}/payroll/loans/${ravi.id}/void`)
        .set(owner.auth)
        .send({ reason: "Paid twice" })
        .expect(200)
    ).body as Loan;
    expect(v.status).toBe("VOID");
    const list = (
      await http().get(`${org.base}/payroll/loans`).set(owner.auth).expect(200)
    ).body;
    expect(list.outstanding).toBe("0.00");
    const audit = await ctx.db
      .collection("audit_events")
      .find({
        orgId: org.orgId,
        action: {
          $in: [
            "payroll.loan_issued",
            "payroll.loan_repaid",
            "payroll.loan_voided",
          ],
        },
      })
      .toArray();
    expect(audit.length).toBe(4);
  });
});
