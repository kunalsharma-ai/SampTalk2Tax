import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Project purchasing, cash flow and closure against the real API and database (PROJ-005, 006,
 * 011, 012, 019): a purchase order linked to the project as a commitment, project-tagged bills
 * and their vendor payments split by the project's share, contractor costs, the cash flow by
 * month, and closing the project only once what is left is settled or explained.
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
let P: string;
let sheetId: string;
let project: string;
let customer: string;
let vendor: string;
let po: { id: string; reference: string; lines: { id: string }[] };

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Purchasing Owner");
  viewer = await registerUser(ctx, "Purchasing Viewer");
  org = await createOrg(ctx, owner, { name: "Fitout Works" });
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
  customer = (
    await ctx
      .http()
      .post(`${org.base}/contacts`)
      .set(owner.auth)
      .send({ name: "Lotus Retail", isCustomer: true })
      .expect(201)
  ).body.id;
  vendor = (
    await ctx
      .http()
      .post(`${org.base}/contacts`)
      .set(owner.auth)
      .send({ name: "Bala Electricals", isVendor: true })
      .expect(201)
  ).body.id;
  project = (
    await ctx
      .http()
      .post(`${org.base}/dimensions`)
      .set(owner.auth)
      .send({
        type: "PROJECT",
        code: "SHOP1",
        name: "Shop fit-out",
        contactId: customer,
      })
      .expect(201)
  ).body.id;
  sheetId = (
    await ctx
      .http()
      .post(`${org.base}/job-costing/sheets`)
      .set(owner.auth)
      .send({
        projectId: project,
        kind: "PROJECT",
        budget: { SUBCONTRACT: "20000" },
        categoryAccounts: [
          { accountId: org.acc["6600"], category: "SUBCONTRACT" },
        ],
      })
      .expect(201)
  ).body.id;
  P = `${org.base}/job-costing/sheets/${sheetId}/purchasing`;
  po = (
    await ctx
      .http()
      .post(`${org.base}/purchases/orders`)
      .set(owner.auth)
      .send({
        contactId: vendor,
        orderDate: T,
        matchMode: "TWO_WAY",
        lines: [
          {
            accountId: org.acc["6600"],
            description: "Wiring",
            quantity: "1",
            unitPrice: "8000",
          },
        ],
      })
      .expect(201)
  ).body;
  await ctx
    .http()
    .post(`${org.base}/purchases/orders/${po.id}/issue`)
    .set(owner.auth)
    .expect(200);
});
afterAll(async () => {
  await ctx.app.close();
});

describe("project purchasing, cash flow and closure", () => {
  it("links a purchase order as a commitment and refuses it on a second project", async () => {
    await ctx
      .http()
      .post(`${P}/orders`)
      .set(viewer.auth)
      .send({ purchaseOrderId: po.id })
      .expect(403);
    const r = (
      await ctx
        .http()
        .post(`${P}/orders`)
        .set(owner.auth)
        .send({ purchaseOrderId: po.id })
        .expect(200)
    ).body;
    expect(r.purchaseOrders).toHaveLength(1);
    expect(r.committed).toBe("8000.00");
    const other = (
      await ctx
        .http()
        .post(`${org.base}/dimensions`)
        .set(owner.auth)
        .send({ type: "PROJECT", code: "SHOP2", name: "Second shop" })
        .expect(201)
    ).body.id;
    const sheet2 = (
      await ctx
        .http()
        .post(`${org.base}/job-costing/sheets`)
        .set(owner.auth)
        .send({ projectId: other, kind: "PROJECT", budget: {} })
        .expect(201)
    ).body.id;
    const refused = await ctx
      .http()
      .post(`${org.base}/job-costing/sheets/${sheet2}/purchasing/orders`)
      .set(owner.auth)
      .send({ purchaseOrderId: po.id })
      .expect(422);
    expect(refused.body.message).toMatch(/already linked to another project/);
  });

  it("splits bills and their payments by the project's share, and runs the cash flow", async () => {
    // A bill from the order, all on the project, part paid.
    const bill = (
      await ctx
        .http()
        .post(`${org.base}/purchases/documents`)
        .set(owner.auth)
        .send({
          kind: "BILL",
          contactId: vendor,
          issueDate: T,
          dueDate: shift(T, 30),
          purchaseOrderId: po.id,
          post: true,
          lines: [
            {
              accountId: org.acc["6600"],
              quantity: "1",
              unitPrice: "8000",
              projectId: project,
              purchaseOrderLineId: po.lines[0]!.id,
            },
          ],
        })
    ).body;
    expect(bill.id, JSON.stringify(bill)).toBeTruthy();
    // A bill with 3,000 of 5,000 on the project: its payment is split 60%.
    const mixed = (
      await ctx
        .http()
        .post(`${org.base}/purchases/documents`)
        .set(owner.auth)
        .send({
          kind: "BILL",
          contactId: vendor,
          issueDate: T,
          dueDate: shift(T, 30),
          post: true,
          lines: [
            {
              accountId: org.acc["6600"],
              quantity: "1",
              unitPrice: "3000",
              projectId: project,
            },
            { accountId: org.acc["6400"], quantity: "1", unitPrice: "2000" },
          ],
        })
        .expect(201)
    ).body;
    await ctx
      .http()
      .post(`${org.base}/purchases/payments`)
      .set(owner.auth)
      .send({
        contactId: vendor,
        date: T,
        bankAccountId: org.acc["1120"],
        amount: "7500",
        reference: "NEFT-1",
        allocations: [
          { documentId: bill.id, amount: "5000" },
          { documentId: mixed.id, amount: "2500" },
        ],
      })
      .expect(201);
    // A customer invoice for the project, half paid.
    const inv = (
      await ctx
        .http()
        .post(`${org.base}/sales/documents`)
        .set(owner.auth)
        .send({
          kind: "INVOICE",
          contactId: customer,
          issueDate: T,
          dueDate: shift(T, 40),
          post: true,
          lines: [
            {
              accountId: org.acc["4200"],
              quantity: "1",
              unitPrice: "30000",
              projectId: project,
            },
          ],
        })
        .expect(201)
    ).body;
    await ctx
      .http()
      .post(`${org.base}/sales/payments`)
      .set(owner.auth)
      .send({
        contactId: customer,
        date: T,
        bankAccountId: org.acc["1120"],
        amount: "12000",
        allocations: [{ documentId: inv.id, amount: "12000" }],
      })
      .expect(201);

    const r = (await ctx.http().get(P).set(viewer.auth).expect(200)).body;
    expect(r.bills).toHaveLength(2);
    const mixedRow = r.bills.find((b: { id: string }) => b.id === mixed.id);
    expect(mixedRow).toMatchObject({
      projectAmount: "3000.00",
      sharePercent: "60.0",
      paid: "1500.00",
      outstanding: "1500.00",
    });
    expect(
      r.vendorPayments.map((p: { amount: string }) => p.amount).sort(),
    ).toEqual(["1500.00", "5000.00"]);
    expect(r.contractors).toEqual([
      expect.objectContaining({
        vendorName: "Bala Electricals",
        bills: 2,
        amount: "11000.00",
        paid: "6500.00",
        outstanding: "4500.00",
      }),
    ]);
    expect(r.committed).toBe("0.00"); // the order is fully billed
    expect(r.untaggedBills).toEqual([]);
    expect(r.cashFlow.received).toBe("12000.00");
    expect(r.cashFlow.paid).toBe("6500.00");
    expect(r.cashFlow.position).toBe("5500.00");
    expect(r.cashFlow.expectedIn).toBe("18000.00");
    expect(r.cashFlow.expectedOut).toBe("4500.00");
    const now = r.cashFlow.months.find(
      (m: { month: string }) => m.month === T.slice(0, 7),
    );
    expect(now.received).toBe("12000.00");
  });

  it("closes only when what is left is settled or explained, keeps the figures and reopens", async () => {
    // A draft invoice on the project blocks the close.
    const draft = (
      await ctx
        .http()
        .post(`${org.base}/sales/documents`)
        .set(owner.auth)
        .send({
          kind: "INVOICE",
          contactId: customer,
          issueDate: T,
          dueDate: T,
          lines: [
            {
              accountId: org.acc["4200"],
              quantity: "1",
              unitPrice: "500",
              projectId: project,
            },
          ],
        })
        .expect(201)
    ).body;
    let r = (await ctx.http().get(P).set(owner.auth).expect(200)).body;
    expect(
      r.closure.checks.map((c: { key: string; blocking: boolean }) => [
        c.key,
        c.blocking,
      ]),
    ).toEqual([
      ["DRAFT_INVOICES", true],
      ["UNPAID_INVOICES", false],
      ["UNPAID_BILLS", false],
    ]);
    const blocked = await ctx
      .http()
      .post(`${P}/close`)
      .set(owner.auth)
      .send({ date: T })
      .expect(422);
    expect(blocked.body.error).toBe("CLOSURE_BLOCKED");
    // The cost sheet no longer closes on its own.
    await ctx
      .http()
      .put(`${org.base}/job-costing/sheets/${sheetId}`)
      .set(owner.auth)
      .send({
        kind: "PROJECT",
        budget: { SUBCONTRACT: "20000" },
        status: "CLOSED",
      })
      .expect(422);
    await ctx
      .http()
      .delete(`${org.base}/sales/documents/${draft.id}`)
      .set(owner.auth)
      .expect((x) => expect(x.status).toBeLessThan(300));
    r = (
      await ctx
        .http()
        .post(`${P}/close`)
        .set(owner.auth)
        .send({ date: T })
        .expect(200)
    ).body;
    expect(r.status).toBe("CLOSED");
    expect(r.closure.history[0]).toMatchObject({
      closedOn: T,
      waived: [],
      snapshot: { cost: "11000.00", revenue: "30000.00", margin: "19000.00" },
    });
    await ctx
      .http()
      .post(`${P}/orders`)
      .set(owner.auth)
      .send({ purchaseOrderId: po.id })
      .expect(422);
    r = (await ctx.http().post(`${P}/reopen`).set(owner.auth).expect(200)).body;
    expect(r.status).toBe("OPEN");
    expect(r.closure.history[0].reopenedOn).toBe(T);
  });
});
