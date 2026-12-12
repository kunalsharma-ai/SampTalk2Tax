import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * The market research template against the real API and database (PROJ-020 to PROJ-033): the
 * optional accounts, a research quotation and its sales quotation, fieldwork, cost per interview
 * and per complete, sample supplier budgets and payments, margins and currency exposure.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const shift = (iso: string, d: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + d * 86_400_000)
    .toISOString()
    .slice(0, 10);

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let R: string;
let sheetId: string;
let project: string;
let customer: string;
let panelA: string;
let panelB: string;
let acc: Record<string, string>;

const quote = () => ({
  completes: "400",
  incidencePercent: "25",
  lengthMinutes: "15",
  suppliers: [
    { vendorId: panelA, completes: "300", costPerComplete: "250" },
    { vendorId: panelB, completes: "100", costPerComplete: "400" },
  ],
  incentivePerComplete: "50",
  programming: "15000",
  dataProcessing: "10000",
  otherCosts: "0",
  managementPercent: "10",
  marginPercent: "40",
});

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Research Owner");
  viewer = await registerUser(ctx, "Research Viewer");
  org = await createOrg(ctx, owner, { name: "Insight Research" });
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  const fy = fiscalYearForDate(T, 4);
  for (const y of [fy - 1, fy, fy + 1])
    await ctx
      .http()
      .post(`${org.base}/periods/fiscal-years`)
      .set(owner.auth)
      .send({ fiscalYear: y });
  const mk = async (body: Record<string, unknown>) =>
    (
      await ctx
        .http()
        .post(`${org.base}/contacts`)
        .set(owner.auth)
        .send(body)
        .expect(201)
    ).body.id as string;
  customer = await mk({ name: "Globex Brands", isCustomer: true });
  panelA = await mk({ name: "Panel One", isVendor: true });
  panelB = await mk({ name: "Panel Two", isVendor: true });
  project = (
    await ctx
      .http()
      .post(`${org.base}/dimensions`)
      .set(owner.auth)
      .send({
        type: "PROJECT",
        code: "MR101",
        name: "Brand tracker wave 1",
        contactId: customer,
      })
      .expect(201)
  ).body.id;
  sheetId = (
    await ctx
      .http()
      .post(`${org.base}/job-costing/sheets`)
      .set(owner.auth)
      .send({ projectId: project, kind: "PROJECT", budget: {} })
      .expect(201)
  ).body.id;
  R = `${org.base}/job-costing/sheets/${sheetId}/research`;
});
afterAll(async () => {
  await ctx.app.close();
});

describe("market research template", () => {
  it("is optional: its accounts are added only when applied", async () => {
    let t = (
      await ctx
        .http()
        .get(`${org.base}/job-costing/research-template`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(t.applied).toBe(false);
    expect(t.accounts.map((a: { state: string }) => a.state)).toEqual([
      "MISSING",
      "MISSING",
      "MISSING",
      "MISSING",
    ]);
    await ctx
      .http()
      .post(`${org.base}/job-costing/research-template/apply`)
      .set(viewer.auth)
      .expect(403);
    t = (
      await ctx
        .http()
        .post(`${org.base}/job-costing/research-template/apply`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(t.added).toEqual(["5310", "5320", "5330", "5340"]);
    expect(t.applied).toBe(true);
    acc = Object.fromEntries(
      (
        await ctx.http().get(`${org.base}/accounts`).set(owner.auth).expect(200)
      ).body.map((a: { code: string; id: string }) => [a.code, a.id]),
    );
  });

  it("quotes a study bottom-up and drafts the sales quotation", async () => {
    const bad = await ctx
      .http()
      .put(`${R}/quote`)
      .set(owner.auth)
      .send({ ...quote(), completes: "500" })
      .expect(422);
    expect(bad.body.message).toMatch(/do not cover the completes/);
    const r = (
      await ctx
        .http()
        .put(`${R}/quote`)
        .set(owner.auth)
        .send(quote())
        .expect(200)
    ).body;
    expect(r.quote).toMatchObject({
      totalCost: "176000.00",
      price: "293333.33",
      costPerComplete: "440.00",
      interviewsNeeded: 1600,
    });
    // The template's accounts now count in the sheet's categories, and the price is the expected revenue.
    const sheet = (
      await ctx
        .http()
        .get(`${org.base}/job-costing/sheets/${sheetId}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(
      sheet.categoryAccounts
        .map((c: { account: { code: string } }) => c.account.code)
        .sort(),
    ).toEqual(["5310", "5320", "5330", "5340"]);
    const q = (
      await ctx
        .http()
        .post(`${R}/quotation`)
        .set(owner.auth)
        .send({ date: T, validUntil: shift(T, 30), accountId: acc["4200"] })
        .expect(201)
    ).body;
    const sq = (
      await ctx
        .http()
        .get(`${org.base}/sales/quotes/${q.quotationId}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(sq.total).toBe("293333.33");
    expect(sq.contact.name).toBe("Globex Brands");
    expect(q.research.quotationId).toBe(q.quotationId);
  });

  it("records fieldwork and gives cost per interview, per complete and supplier budgets", async () => {
    const wrong = await ctx
      .http()
      .post(`${R}/fieldwork`)
      .set(owner.auth)
      .send({ date: T, vendorId: panelA, interviews: "10", completes: "20" })
      .expect(422);
    expect(wrong.body.message).toMatch(/cannot be more than the interviews/);
    await ctx
      .http()
      .post(`${R}/fieldwork`)
      .set(owner.auth)
      .send({ date: T, vendorId: panelA, interviews: "600", completes: "150" })
      .expect(200);
    // A sample bill from Panel One, part paid, and the programming bill.
    const bill = (
      await ctx
        .http()
        .post(`${org.base}/purchases/documents`)
        .set(owner.auth)
        .send({
          kind: "BILL",
          contactId: panelA,
          issueDate: T,
          post: true,
          lines: [
            {
              accountId: acc["5310"],
              quantity: "150",
              unitPrice: "250",
              projectId: project,
            },
          ],
        })
        .expect(201)
    ).body;
    await ctx
      .http()
      .post(`${org.base}/purchases/payments`)
      .set(owner.auth)
      .send({
        contactId: panelA,
        date: T,
        bankAccountId: acc["1120"],
        amount: "20000",
        reference: "NEFT-P1",
        allocations: [{ documentId: bill.id, amount: "20000" }],
      })
      .expect(201);
    await ctx
      .http()
      .post(`${org.base}/purchases/documents`)
      .set(owner.auth)
      .send({
        kind: "BILL",
        contactId: panelB,
        issueDate: T,
        post: true,
        lines: [
          {
            accountId: acc["5330"],
            quantity: "1",
            unitPrice: "15000",
            projectId: project,
          },
        ],
      })
      .expect(201);
    const r = (await ctx.http().get(R).set(viewer.auth).expect(200)).body;
    expect(r.fieldwork).toMatchObject({ interviews: "600", completes: "150" });
    expect(r.actuals.totalCost).toBe("52500.00");
    expect(r.actuals.costPerInterview).toBe("87.50");
    expect(r.actuals.costPerComplete).toBe("350.00");
    expect(r.actuals.completesLeft).toBe("250");
    const sample = r.actuals.lines.find(
      (l: { costType: string }) => l.costType === "SAMPLE",
    );
    expect(sample).toMatchObject({
      quoted: "115000.00",
      actual: "37500.00",
      variance: "-77500.00",
    });
    const a = r.suppliers.find(
      (s: { vendor: { name: string } }) => s.vendor.name === "Panel One",
    );
    expect(a).toMatchObject({
      budget: "75000.00",
      completes: "150",
      billed: "37500.00",
      paid: "20000.00",
      outstanding: "17500.00",
      remaining: "37500.00",
      toBill: "0.00",
      over: false,
    });
  });

  it("shows currency exposure and lists studies with quoted and actual margins", async () => {
    await ctx
      .http()
      .put(`${org.base}/fx/rates`)
      .set(owner.auth)
      .send({ currency: "USD", date: shift(T, -3), rate: "83" })
      .expect(200);
    await ctx
      .http()
      .post(`${org.base}/sales/documents`)
      .set(owner.auth)
      .send({
        kind: "INVOICE",
        contactId: customer,
        issueDate: shift(T, -2),
        dueDate: shift(T, 28),
        currency: "USD",
        post: true,
        lines: [
          {
            accountId: acc["4200"],
            quantity: "1",
            unitPrice: "1000",
            projectId: project,
          },
        ],
      })
      .expect(201);
    await ctx
      .http()
      .put(`${org.base}/fx/rates`)
      .set(owner.auth)
      .send({ currency: "USD", date: T, rate: "85" })
      .expect(200);
    const r = (await ctx.http().get(R).set(owner.auth).expect(200)).body;
    expect(r.exposure).toEqual([
      expect.objectContaining({
        currency: "USD",
        receivable: "1000.00",
        net: "1000.00",
        booked: "83000.00",
        current: "85000.00",
        unrealised: "2000.00",
      }),
    ]);
    const list = (
      await ctx
        .http()
        .get(`${org.base}/job-costing/research`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(list.studies).toEqual([
      expect.objectContaining({
        price: "293333.33",
        quotedMarginPercent: "40.0",
        revenue: "83000.00",
        cost: "52500.00",
        marginPercent: "36.7",
        completes: "150",
        quotedCompletes: "400",
      }),
    ]);
  });
});
