import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Purchase commitments and budget checks on requisitions (PROC-009, PROC-017, PROC-019, PROC-020)
 * against the real API and database: an approved budget, a posted bill, an issued purchase order
 * partly billed, approved requisitions, the availability by account, and approval over budget
 * refused without a note and recorded with one.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const addDays = (iso: string, n: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

let ctx: Ctx;
let owner: TestUser;
let approver: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let R: string;
let C: string;
let fiscalYear: number;
let neededBy: string;
let vendor: string;

const ask = async (
  title: string,
  code: string,
  quantity: string,
  estimatedUnitPrice: string,
) => {
  const r = (
    await ctx
      .http()
      .post(R)
      .set(owner.auth)
      .send({
        title,
        neededBy,
        lines: [
          {
            description: title,
            quantity,
            estimatedUnitPrice,
            accountId: org.acc[code],
          },
        ],
      })
      .expect(201)
  ).body;
  return (
    await ctx.http().post(`${R}/${r.id}/submit`).set(owner.auth).expect(200)
  ).body;
};

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Commit Owner");
  approver = await registerUser(ctx, "Commit Approver");
  viewer = await registerUser(ctx, "Commit Viewer");
  outsider = await registerUser(ctx, "Commit Outsider");
  org = await createOrg(ctx, owner, { name: "Commitments Test Pvt Ltd" });
  R = `${org.base}/procurement/requisitions`;
  C = `${org.base}/procurement/commitments`;
  for (const [u, role] of [
    [approver, "APPROVER"],
    [viewer, "VIEWER"],
  ] as const)
    await ctx
      .http()
      .post(`${org.base}/members`)
      .set(owner.auth)
      .send({ email: u.email, role })
      .expect(201);
  const years = (
    await ctx.http().get(`${org.base}/budgets`).set(owner.auth).expect(200)
  ).body;
  fiscalYear = years.currentFiscalYear;
  const fyEnd = years.years.find(
    (y: { fiscalYear: number }) => y.fiscalYear === fiscalYear,
  ).to as string;
  neededBy = addDays(T, 20) < fyEnd ? addDays(T, 20) : fyEnd;

  // Approved budget: 10,000 a month on software (6400); nothing on travel (6700).
  const b = (
    await ctx
      .http()
      .post(`${org.base}/budgets`)
      .set(owner.auth)
      .send({ fiscalYear, name: "Plan", basis: "EMPTY" })
      .expect(201)
  ).body.budget;
  await ctx
    .http()
    .put(`${org.base}/budgets/${b.id}/lines`)
    .set(owner.auth)
    .send({
      lines: [{ accountId: org.acc["6400"], amounts: Array(12).fill("10000") }],
    })
    .expect(200);
  await ctx
    .http()
    .post(`${org.base}/budgets/${b.id}/submit`)
    .set(owner.auth)
    .expect(200);
  await ctx
    .http()
    .post(`${org.base}/budgets/${b.id}/approve`)
    .set(approver.auth)
    .expect(200);

  vendor = (
    await ctx
      .http()
      .post(`${org.base}/contacts`)
      .set(owner.auth)
      .send({ name: "Cloud Seats Ltd", isVendor: true })
      .expect(201)
  ).body.id;
  // Posted directly: 20,000.
  await ctx
    .http()
    .post(`${org.base}/purchases/documents`)
    .set(owner.auth)
    .send({
      kind: "BILL",
      contactId: vendor,
      issueDate: T,
      dueDate: T,
      reference: "CS-1",
      post: true,
      lines: [
        { accountId: org.acc["6400"], quantity: "1", unitPrice: "20000" },
      ],
    })
    .expect(201);
  // Ordered 10 seats at 3,000; 4 received and billed (12,000 posted); 18,000 still committed.
  const P = `${org.base}/purchases/orders`;
  const po = (
    await ctx
      .http()
      .post(P)
      .set(owner.auth)
      .send({
        contactId: vendor,
        orderDate: T,
        expectedDate: T,
        lines: [
          {
            accountId: org.acc["6400"],
            description: "Design seats",
            quantity: "10",
            unitPrice: "3000",
          },
        ],
      })
      .expect(201)
  ).body;
  await ctx.http().post(`${P}/${po.id}/issue`).set(owner.auth).expect(200);
  await ctx
    .http()
    .post(`${P}/${po.id}/receipts`)
    .set(owner.auth)
    .send({
      receiptDate: T,
      lines: [{ orderLineId: po.lines[0].id, quantity: "4" }],
    })
    .expect(201);
  const billed = (
    await ctx
      .http()
      .post(`${P}/${po.id}/bill`)
      .set(owner.auth)
      .send({ issueDate: T, reference: "CS-2" })
      .expect(201)
  ).body;
  await ctx
    .http()
    .post(`${org.base}/purchases/documents/${billed.documentId}/post`)
    .set(owner.auth)
    .send({})
    .expect(200);
  // A draft order commits nothing.
  await ctx
    .http()
    .post(P)
    .set(owner.auth)
    .send({
      contactId: vendor,
      orderDate: T,
      expectedDate: T,
      lines: [
        {
          accountId: org.acc["6400"],
          description: "Not issued",
          quantity: "1",
          unitPrice: "99999",
        },
      ],
    })
    .expect(201);
}, 120_000);
afterAll(async () => {
  await ctx?.app.close();
});

describe("purchase commitments and budget checks (PROC-009/017/019/020)", () => {
  let first: { id: string };

  it("shows a requisition that fits within the budget, and approves it without a note", async () => {
    const r = await ask("Analytics licences", "6400", "5", "5000");
    first = r;
    expect(r.budgetCheck).toMatchObject({
      fiscalYear,
      overBudget: false,
      summary: `Fits the FY${fiscalYear} budget.`,
    });
    expect(r.budgetCheck.lines).toEqual([
      expect.objectContaining({
        accountId: org.acc["6400"],
        requested: "25000.00",
        availableBefore: "70000.00",
        availableAfter: "45000.00",
        state: "WITHIN",
        overBy: null,
        account: expect.objectContaining({ code: "6400" }),
      }),
    ]);
    const done = (
      await ctx
        .http()
        .post(`${R}/${r.id}/decide`)
        .set(approver.auth)
        .send({ decision: "APPROVE" })
        .expect(200)
    ).body;
    expect(done).toMatchObject({
      status: "APPROVED",
      overBudgetApproved: false,
    });
  });

  it("adds posted spend, open order value and approved requisitions up by account", async () => {
    const c = (await ctx.http().get(C).set(viewer.auth).expect(200)).body;
    expect(c).toMatchObject({
      fiscalYear,
      budget: expect.objectContaining({ name: "Plan" }),
    });
    const sw = c.accounts.find(
      (a: { accountId: string }) => a.accountId === org.acc["6400"],
    );
    expect(sw).toMatchObject({
      budget: "120000.00",
      actual: "32000.00",
      ordered: "18000.00",
      requisitioned: "25000.00",
      committed: "43000.00",
      available: "45000.00",
      usedPercent: "62.5",
      state: "WITHIN",
    });
    expect(c.orders).toEqual([
      expect.objectContaining({
        vendor: "Cloud Seats Ltd",
        amount: "18000.00",
        account: expect.objectContaining({ code: "6400" }),
      }),
    ]);
    expect(c.requisitions).toEqual([
      expect.objectContaining({ requisitionId: first.id, amount: "25000.00" }),
    ]);
    expect(c.totals).toMatchObject({
      ordered: "18000.00",
      requisitioned: "25000.00",
      committed: "43000.00",
      over: 0,
      near: 0,
    });
  });

  it("refuses to approve a requisition over the budget without a note, then records it with one", async () => {
    const r = await ask("More licences", "6400", "10", "5000");
    expect(r.budgetCheck.overBudget).toBe(true);
    expect(r.budgetCheck.lines[0]).toMatchObject({
      availableBefore: "45000.00",
      availableAfter: "-5000.00",
      overBy: "5000.00",
      state: "OVER",
    });
    const refused = (
      await ctx
        .http()
        .post(`${R}/${r.id}/decide`)
        .set(approver.auth)
        .send({ decision: "APPROVE" })
        .expect(409)
    ).body;
    expect(refused.error).toBe("OVER_BUDGET_NOTE_REQUIRED");
    expect(refused.details.issues).toEqual([
      "6400 Software and Subscriptions goes 5000.00 over its budget",
    ]);
    const ok = (
      await ctx
        .http()
        .post(`${R}/${r.id}/decide`)
        .set(approver.auth)
        .send({
          decision: "APPROVE",
          note: "Agreed with the CFO; next year's plan absorbs it",
        })
        .expect(200)
    ).body;
    expect(ok).toMatchObject({ status: "APPROVED", overBudgetApproved: true });
    const audit = (
      await ctx
        .http()
        .get(
          `${org.base}/audit-events?entityType=purchase_requisition&limit=100`,
        )
        .set(owner.auth)
        .expect(200)
    ).body;
    const ev = (audit.items ?? audit).find(
      (e: { action: string; entityId: string }) =>
        e.action === "requisition.approved" && e.entityId === r.id,
    );
    expect(ev.data.budget).toMatchObject({
      fiscalYear,
      overBudget: true,
      lines: [
        expect.objectContaining({
          state: "OVER",
          requested: "50000.00",
          availableBefore: "45000.00",
        }),
      ],
    });

    const c = (await ctx.http().get(C).set(owner.auth).expect(200)).body;
    expect(
      c.accounts.find(
        (a: { accountId: string }) => a.accountId === org.acc["6400"],
      ),
    ).toMatchObject({ available: "-5000.00", state: "OVER" });
    expect(c.totals.over).toBe(1);
  });

  it("rejecting never needs the budget, and accounts without a budget are shown but never block", async () => {
    const r = await ask("Client visit flights", "6700", "1", "1000");
    expect(r.budgetCheck).toMatchObject({
      overBudget: false,
      summary: `No approved FY${fiscalYear} budget covers these accounts.`,
    });
    expect(r.budgetCheck.lines[0]).toMatchObject({
      state: "NO_BUDGET",
      availableBefore: null,
    });
    await ctx
      .http()
      .post(`${R}/${r.id}/decide`)
      .set(approver.auth)
      .send({ decision: "APPROVE" })
      .expect(200);
    const big = await ask("Even more licences", "6400", "100", "5000");
    await ctx
      .http()
      .post(`${R}/${big.id}/decide`)
      .set(approver.auth)
      .send({ decision: "REJECT", note: "Too many" })
      .expect(200);
    const c = (await ctx.http().get(C).set(owner.auth).expect(200)).body;
    expect(
      c.accounts.find(
        (a: { accountId: string }) => a.accountId === org.acc["6700"],
      ),
    ).toMatchObject({
      budget: null,
      requisitioned: "1000.00",
      state: "NO_BUDGET",
    });
    expect(c.totals.requisitioned).toBe("76000.00");
  });

  it("an ordered requisition stops counting as requisitioned once it is a purchase order", async () => {
    await ctx
      .http()
      .post(`${R}/${first.id}/quotes`)
      .set(owner.auth)
      .send({
        vendorId: vendor,
        receivedOn: T,
        validUntil: addDays(T, 10),
        leadTimeDays: 3,
        lines: [
          {
            lineId: (
              await ctx
                .http()
                .get(`${R}/${first.id}`)
                .set(owner.auth)
                .expect(200)
            ).body.lines[0].id,
            unitPrice: "4800",
          },
        ],
      })
      .expect(201);
    const q = (
      await ctx.http().get(`${R}/${first.id}`).set(owner.auth).expect(200)
    ).body.quotes[0];
    const awarded = (
      await ctx
        .http()
        .post(`${R}/${first.id}/award`)
        .set(owner.auth)
        .send({ quoteId: q.id })
        .expect(200)
    ).body;
    expect(awarded.budgetCheck).toBeNull();
    const c = (await ctx.http().get(C).set(owner.auth).expect(200)).body;
    // The draft order it created commits nothing until it is issued.
    expect(
      c.accounts.find(
        (a: { accountId: string }) => a.accountId === org.acc["6400"],
      ),
    ).toMatchObject({ requisitioned: "50000.00", ordered: "18000.00" });
  });

  it("checks the year asked for, and keeps organisations apart", async () => {
    const next = (
      await ctx
        .http()
        .get(`${C}?fiscalYear=${fiscalYear + 1}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(next).toMatchObject({
      fiscalYear: fiscalYear + 1,
      budget: null,
      accounts: [],
    });
    await ctx.http().get(`${C}?fiscalYear=abc`).set(owner.auth).expect(400);
    await ctx.http().get(C).set(outsider.auth).expect(404);
    const other = await createOrg(ctx, outsider, { name: "Other Co" });
    const theirs = (
      await ctx
        .http()
        .get(`${other.base}/procurement/commitments`)
        .set(outsider.auth)
        .expect(200)
    ).body;
    expect(theirs).toMatchObject({
      budget: null,
      accounts: [],
      orders: [],
      requisitions: [],
    });
  });
});
