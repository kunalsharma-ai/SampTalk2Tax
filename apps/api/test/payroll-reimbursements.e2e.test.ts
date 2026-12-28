import { addDays } from "@talk2tax/accounting-engine";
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
 * Expense claims paid with salaries (PAY-009) against the real API and database: an approved claim
 * of an employee joins a draft pay run and is added to their net pay; posting moves it from
 * reimbursements payable into net salaries payable; paying net salaries reimburses the claim with
 * that payment's date and bank; a claim in a run cannot be reimbursed or voided on its own; voiding
 * the run gives the claim back; claims of non-employees are refused with the reason.
 */
const T = today();
const APR = `${Number(T.slice(0, 4)) - (T.slice(5, 7) < "04" ? 1 : 0)}-04`;
let ctx: Ctx;
let owner: TestUser;
let approver: TestUser;
let viewer: TestUser;
let asha: TestUser;
let meena: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
const claims: Record<string, { id: string; number: string }> = {};
let ashaEmployee = "";

type Line = { accountId: string; debit: string; credit: string };
const http = () => ctx.http();
const R = (runId: string) => `${org.base}/payroll/runs/${runId}/reimbursements`;
const runOf = async (id: string) =>
  (
    await http()
      .get(`${org.base}/payroll/runs/${id}`)
      .set(owner.auth)
      .expect(200)
  ).body;
const claimOf = async (id: string) =>
  (
    await http()
      .get(`${org.base}/expense-claims/${id}`)
      .set(owner.auth)
      .expect(200)
  ).body;
const netPay = (run: {
  liabilities: { liability: string; amount: string }[];
}) => run.liabilities.find((l) => l.liability === "NET_PAY")!.amount;

async function approved(
  key: string,
  who: TestUser,
  amount: string,
  ago: number,
) {
  const x = (
    await http()
      .post(`${org.base}/expense-claims`)
      .set(who.auth)
      .send({
        title: `Visit ${key}`,
        lines: [
          {
            date: addDays(T, -ago - 1),
            accountId: org.acc["6600"],
            merchant: "Synthetic Travels",
            amount,
          },
        ],
      })
      .expect(201)
  ).body;
  await http()
    .post(`${org.base}/expense-claims/${x.id}/submit`)
    .set(who.auth)
    .send({})
    .expect(200);
  claims[key] = (
    await http()
      .post(`${org.base}/expense-claims/${x.id}/approve`)
      .set(approver.auth)
      .send({ date: addDays(T, -ago) })
      .expect(200)
  ).body;
}

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Payroll Claims Owner");
  approver = await registerUser(ctx, "Payroll Claims Approver");
  viewer = await registerUser(ctx, "Payroll Claims Viewer");
  asha = await registerUser(ctx, "Asha Payroll Claims");
  meena = await registerUser(ctx, "Meena Not Employee");
  org = await createOrg(ctx, owner, { name: "Claims Through Payroll Pvt Ltd" });
  for (const [u, role] of [
    [approver, "APPROVER"],
    [viewer, "VIEWER"],
    [asha, "EMPLOYEE"],
    [meena, "EMPLOYEE"],
  ] as const)
    await http()
      .post(`${org.base}/members`)
      .set(owner.auth)
      .send({ email: u.email, role })
      .expect(201);
  await http()
    .put(`${org.base}/payroll/settings`)
    .set(owner.auth)
    .send({})
    .expect(200);
  await validatePayroll(ctx, org.base, owner.auth);
  const structure = {
    effectiveFrom: `${APR}-01`,
    components: [
      { code: "BASIC", name: "Basic", kind: "WAGES", monthlyAmount: "30000" },
    ],
  };
  ashaEmployee = (
    await http()
      .post(`${org.base}/payroll/employees`)
      .set(owner.auth)
      .send({
        code: "E001",
        name: "Asha P",
        email: asha.email.toUpperCase(),
        dateOfJoining: `${APR}-01`,
        structure,
      })
      .expect(201)
  ).body.id;
  await approved("a1", asha, "1800.00", 3);
  await approved("a2", asha, "700.00", 2);
  await approved("m1", meena, "400.00", 1);
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("expense claims paid with salaries (PAY-009)", () => {
  let runId = "";
  let baseNet = "";

  it("lists the claims a draft run can pay, and why others cannot", async () => {
    const run = (
      await http()
        .post(`${org.base}/payroll/runs`)
        .set(owner.auth)
        .send({ period: APR, payDate: `${APR}-30` })
        .expect(201)
    ).body;
    runId = run.id;
    baseNet = netPay(run);
    const r = (await http().get(R(runId)).set(owner.auth).expect(200)).body;
    expect(r.included).toEqual([]);
    expect(r.available.map((c: { number: string }) => c.number)).toEqual([
      claims.a1!.number,
      claims.a2!.number,
    ]);
    expect(r.available[0]).toMatchObject({
      amount: "1800.00",
      employee: { id: ashaEmployee },
    });
    expect(r.unavailable).toHaveLength(1);
    expect(r.unavailable[0]).toMatchObject({
      number: claims.m1!.number,
      issues: ["The claimant is not an employee (no employee has their email)"],
    });
    await http().get(R(runId)).set(viewer.auth).expect(403);
  });

  it("refuses a claim of someone who is not an employee, and people who cannot pay claims", async () => {
    const bad = await http()
      .post(R(runId))
      .set(owner.auth)
      .send({ claimIds: [claims.m1!.id] })
      .expect(409);
    expect(bad.body.error).toBe("CLAIM_NOT_PAYABLE_BY_PAYROLL");
    await http()
      .post(R(runId))
      .set(approver.auth)
      .send({ claimIds: [claims.a1!.id] })
      .expect(403);
    await http()
      .post(R(runId))
      .set(owner.auth)
      .send({ claimIds: [] })
      .expect(400);
  });

  it("adds claims to the employee's net pay in the draft", async () => {
    await http()
      .post(R(runId))
      .set(owner.auth)
      .send({ claimIds: [claims.a1!.id, claims.a2!.id] })
      .expect(200);
    const run = await runOf(runId);
    expect(run.reimbursements).toBe("2500.00");
    expect(netPay(run)).toBe((Number(baseNet) + 2500).toFixed(2)); // not money
    expect(run.payslips[0].reimbursement).toBe("2500.00");
    const again = await http()
      .post(R(runId))
      .set(owner.auth)
      .send({ claimIds: [claims.a1!.id] })
      .expect(409);
    expect(JSON.stringify(again.body)).toContain(
      "It is already in this pay run",
    );
    // The claim is now settled by the run, not on its own.
    const own = await http()
      .post(`${org.base}/expense-claims/${claims.a2!.id}/reimburse`)
      .set(owner.auth)
      .send({ bankAccountId: org.acc["1120"], date: T })
      .expect(409);
    expect(own.body.error).toBe("CLAIM_IN_PAY_RUN");
    await http()
      .post(`${org.base}/expense-claims/${claims.a2!.id}/void`)
      .set(owner.auth)
      .send({ date: T, reason: "Mistake" })
      .expect(409);
    // Taking one out gives it back.
    await http()
      .delete(`${R(runId)}/${claims.a2!.id}`)
      .set(owner.auth)
      .expect(200);
    expect((await runOf(runId)).reimbursements).toBe("1800.00");
  });

  it("posts the claim into net salaries payable and reimburses it when salaries are paid", async () => {
    const posted = (
      await http()
        .post(`${org.base}/payroll/runs/${runId}/post`)
        .set(owner.auth)
        .send({})
        .expect(200)
    ).body;
    expect(posted.status).toBe("POSTED");
    expect(netPay(posted)).toBe((Number(baseNet) + 1800).toFixed(2)); // not money
    const r = (await http().get(R(runId)).set(owner.auth).expect(200)).body;
    expect(r.included).toHaveLength(1);
    expect(r.included[0]).toMatchObject({
      number: claims.a1!.number,
      status: "POSTED",
      amount: "1800.00",
    });
    const je = (
      await http()
        .get(`${org.base}/journals/${r.included[0].journalEntryId}`)
        .set(owner.auth)
        .expect(200)
    ).body as { lines: Line[] };
    expect(je.lines.map((l) => [l.debit, l.credit])).toEqual([
      ["1800.00", "0.00"],
      ["0.00", "1800.00"],
    ]);
    expect((await claimOf(claims.a1!.id)).status).toBe("APPROVED");
    // The salary bank file pays Asha her salary plus the claim.
    const transfers = (
      await http()
        .get(`${org.base}/payroll/runs/${runId}/salary-transfers`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(JSON.stringify(transfers)).toContain(
      (Number(baseNet) + 1800).toFixed(2),
    ); // not money

    const paid = (
      await http()
        .post(`${org.base}/payroll/runs/${runId}/payments`)
        .set(owner.auth)
        .send({
          liability: "NET_PAY",
          date: T,
          bankAccountId: org.acc["1120"],
          reference: "SAL-BATCH-1",
        })
        .expect(201)
    ).body;
    const payment = paid.remittances.find(
      (x: { liability: string }) => x.liability === "NET_PAY",
    );
    expect(payment.amount).toBe((Number(baseNet) + 1800).toFixed(2)); // not money
    const c = await claimOf(claims.a1!.id);
    expect(c.status).toBe("REIMBURSED");
    expect(c.reimbursedOn).toBe(T);
    expect(
      (await http().get(R(runId)).set(owner.auth).expect(200)).body.included[0]
        .status,
    ).toBe("PAID");
    // The payment settled the claim for good.
    const v = await http()
      .post(`${org.base}/payroll/runs/${runId}/payments/${payment.id}/void`)
      .set(owner.auth)
      .send({ date: T, reason: "Wrong batch" })
      .expect(409);
    expect(v.body.error).toBe("PAYMENT_REIMBURSED_CLAIMS");
  });

  it("keeps the reimbursements account reconciled", async () => {
    const r = (
      await http()
        .get(`${org.base}/expense-reconciliation`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(r.items).toEqual([]);
    expect(r.reconciled).toBe(true);
  });

  it("gives a claim back when a posted run is voided", async () => {
    const run = (
      await http()
        .post(`${org.base}/payroll/runs`)
        .set(owner.auth)
        .send({
          period: `${APR.slice(0, 4)}-05`,
          payDate: `${APR.slice(0, 4)}-05-31`,
        })
        .expect(201)
    ).body;
    await http()
      .post(R(run.id))
      .set(owner.auth)
      .send({ claimIds: [claims.a2!.id] })
      .expect(200);
    await http()
      .post(`${org.base}/payroll/runs/${run.id}/post`)
      .set(owner.auth)
      .send({})
      .expect(200);
    await http()
      .post(`${org.base}/payroll/runs/${run.id}/void`)
      .set(owner.auth)
      .send({ date: T, reason: "Redo" })
      .expect(200);
    expect(
      (await http().get(R(run.id)).set(owner.auth).expect(200)).body.included,
    ).toEqual([]);
    // Now it can be reimbursed on its own again.
    const c = (
      await http()
        .post(`${org.base}/expense-claims/${claims.a2!.id}/reimburse`)
        .set(owner.auth)
        .send({ bankAccountId: org.acc["1120"], date: T })
        .expect(200)
    ).body;
    expect(c.status).toBe("REIMBURSED");
  });
});
