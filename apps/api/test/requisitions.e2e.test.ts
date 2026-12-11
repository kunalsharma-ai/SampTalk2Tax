import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  startSmtpStandIn,
  type SmtpStandIn,
} from "../../../test-support/smtp-stand-in.mjs";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Purchase requisitions, requests for quotation and quotation comparison (PROC-001..005) against
 * the real API, database and SMTP: asking to buy, approval by someone else, emailing vendors for
 * quotes, recording and comparing quotes, awarding one into a draft purchase order, refusals,
 * permissions and tenant isolation.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const addDays = (iso: string, n: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

let ctx: Ctx;
let smtp: SmtpStandIn;
let owner: TestUser;
let approver: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let R: string;
let req: { id: string; lines: { id: string; description: string }[] };
const v: Record<string, string> = {};

const body = (o: Record<string, unknown> = {}) => ({
  title: "Chairs and desks for the new office",
  justification: "Ten new joiners in January",
  neededBy: addDays(T, 30),
  lines: [
    {
      description: "Ergonomic chair",
      quantity: "10",
      unit: "pcs",
      estimatedUnitPrice: "4500",
      accountId: org.acc["6200"],
    },
    {
      description: "Standing desk",
      quantity: "4",
      estimatedUnitPrice: "4000",
      accountId: org.acc["6200"],
    },
  ],
  ...o,
});
const quote = (
  vendor: string,
  prices: [string, string],
  o: Record<string, unknown> = {},
) => ({
  vendorId: v[vendor],
  receivedOn: T,
  validUntil: addDays(T, 20),
  leadTimeDays: 7,
  lines: [
    { lineId: req.lines[0].id, unitPrice: prices[0] },
    { lineId: req.lines[1].id, unitPrice: prices[1] },
  ].filter((l) => l.unitPrice),
  ...o,
});

beforeAll(async () => {
  smtp = await startSmtpStandIn();
  ctx = await bootApp({
    SMTP_URL: smtp.url,
    EMAIL_FROM: "Talk2Tax <robot@talk2tax.test>",
  });
  owner = await registerUser(ctx, "Buyer Owner");
  approver = await registerUser(ctx, "Purchase Approver");
  viewer = await registerUser(ctx, "Purchase Viewer");
  org = await createOrg(ctx, owner, { name: "Requisition Test Pvt Ltd" });
  R = `${org.base}/procurement/requisitions`;
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: approver.email, role: "APPROVER" })
    .expect(201);
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  for (const [name, email] of [
    ["Acme Furniture", "sales@acme.test"],
    ["Bharat Office", "quotes@bharat.test"],
    ["Chandra Traders", null],
  ] as const) {
    v[name] = (
      await ctx
        .http()
        .post(`${org.base}/contacts`)
        .set(owner.auth)
        .send({ name, isVendor: true, ...(email ? { email } : {}) })
        .expect(201)
    ).body.id;
  }
  v.customer = (
    await ctx
      .http()
      .post(`${org.base}/contacts`)
      .set(owner.auth)
      .send({ name: "Only A Customer", isCustomer: true })
      .expect(201)
  ).body.id;
}, 120_000);
afterAll(async () => {
  await ctx?.app.close();
  await smtp?.close();
});

describe("purchase requisitions (PROC-001..005)", () => {
  it("saves a requisition as a draft with its estimate, and refuses a bad one", async () => {
    const r = (
      await ctx.http().post(R).set(owner.auth).send(body()).expect(201)
    ).body;
    req = r;
    expect(r).toMatchObject({
      number: expect.stringMatching(/^PR-\d{6}$/),
      status: "DRAFT",
      estimatedTotal: "61000.00",
      requestedBy: "Buyer Owner",
      can: { edit: true, decide: false },
    });
    expect(
      r.lines.map((l: { estimate: string; account: { code: string } }) => [
        l.estimate,
        l.account.code,
      ]),
    ).toEqual([
      ["45000.00", "6200"],
      ["16000.00", "6200"],
    ]);
    const bad = await ctx
      .http()
      .post(R)
      .set(owner.auth)
      .send(
        body({
          neededBy: addDays(T, -1),
          lines: [
            {
              description: "Cash",
              quantity: "1",
              estimatedUnitPrice: "10",
              accountId: org.acc["1120"],
            },
          ],
        }),
      )
      .expect(422);
    expect(bad.body.details.issues).toEqual([
      "The date it is needed by has passed",
      "Line 1: charge it to an expense, inventory, prepaid or fixed asset account",
    ]);
  });

  it("is submitted, cannot be approved by the asker, and is approved by someone else", async () => {
    await ctx.http().post(`${R}/${req.id}/submit`).set(owner.auth).expect(200);
    const self = await ctx
      .http()
      .post(`${R}/${req.id}/decide`)
      .set(owner.auth)
      .send({ decision: "APPROVE" })
      .expect(403);
    expect(self.body.error).toBe("OWN_REQUISITION");
    await ctx
      .http()
      .put(`${R}/${req.id}`)
      .set(owner.auth)
      .send(body())
      .expect(409);
    const noReason = await ctx
      .http()
      .post(`${R}/${req.id}/decide`)
      .set(approver.auth)
      .send({ decision: "REJECT" })
      .expect(422);
    expect(noReason.body.details.issues).toEqual(["Say why it is rejected"]);
    const list = (await ctx.http().get(R).set(approver.auth).expect(200)).body;
    expect(list.counts.waiting).toBe(1);
    const ok = (
      await ctx
        .http()
        .post(`${R}/${req.id}/decide`)
        .set(approver.auth)
        .send({ decision: "APPROVE", note: "Within the office budget" })
        .expect(200)
    ).body;
    expect(ok).toMatchObject({
      status: "APPROVED",
      decidedBy: "Purchase Approver",
      decisionNote: "Within the office budget",
    });
  });

  it("asks vendors for quotes, emailing those with an address", async () => {
    const bad = await ctx
      .http()
      .post(`${R}/${req.id}/quote-requests`)
      .set(owner.auth)
      .send({ vendorIds: [v.customer], respondBy: addDays(T, 40) })
      .expect(422);
    expect(bad.body.details.issues).toEqual([
      "Every vendor must be a vendor contact",
      "Ask for replies before the date it is needed by",
    ]);
    const r = (
      await ctx
        .http()
        .post(`${R}/${req.id}/quote-requests`)
        .set(owner.auth)
        .send({
          vendorIds: [
            v["Acme Furniture"],
            v["Bharat Office"],
            v["Chandra Traders"],
          ],
          respondBy: addDays(T, 7),
          message: "Delivery to our Pune office.",
        })
        .expect(200)
    ).body;
    expect(
      r.quoteRequests.map(
        (q: {
          vendorName: string;
          emailedTo: string | null;
          emailError: string | null;
        }) => [q.vendorName, q.emailedTo, q.emailError],
      ),
    ).toEqual([
      ["Acme Furniture", "sales@acme.test", null],
      ["Bharat Office", "quotes@bharat.test", null],
      [
        "Chandra Traders",
        null,
        "No email address on the vendor: send the request yourself",
      ],
    ]);
    expect(smtp.messages.map((m) => m.to[0]).sort()).toEqual([
      "quotes@bharat.test",
      "sales@acme.test",
    ]);
    const m = smtp.messages.find((x) => x.to[0] === "sales@acme.test")!;
    expect(m.subject).toBe(
      `Request for quotation ${r.number}: Chairs and desks for the new office`,
    );
    expect(m.text).toContain("1. Ergonomic chair: 10 pcs");
    expect(m.text).toContain("Delivery to our Pune office.");
    // Asking again does not email the same vendors twice.
    await ctx
      .http()
      .post(`${R}/${req.id}/quote-requests`)
      .set(owner.auth)
      .send({ vendorIds: [v["Acme Furniture"]], respondBy: addDays(T, 7) })
      .expect(200);
    expect(smtp.messages).toHaveLength(2);
  });

  it("records quotes and compares them, recommending the lowest complete, valid one", async () => {
    await ctx
      .http()
      .post(`${R}/${req.id}/quotes`)
      .set(owner.auth)
      .send(quote("Acme Furniture", ["4400", "4100"]))
      .expect(201);
    await ctx
      .http()
      .post(`${R}/${req.id}/quotes`)
      .set(owner.auth)
      .send(
        quote("Bharat Office", ["4300", "4000"], {
          leadTimeDays: 10,
          reference: "BO/Q/88",
        }),
      )
      .expect(201);
    const partial = (
      await ctx
        .http()
        .post(`${R}/${req.id}/quotes`)
        .set(owner.auth)
        .send(quote("Chandra Traders", ["3900", ""]))
        .expect(201)
    ).body;
    const dup = await ctx
      .http()
      .post(`${R}/${req.id}/quotes`)
      .set(owner.auth)
      .send(quote("Acme Furniture", ["1", "1"]))
      .expect(409);
    expect(dup.body.error).toBe("QUOTE_EXISTS");
    const bad = await ctx
      .http()
      .post(`${R}/${req.id}/quotes`)
      .set(owner.auth)
      .send(
        quote("Acme Furniture", ["1", "1"], {
          receivedOn: addDays(T, 1),
          validUntil: T,
        }),
      )
      .expect(422);
    expect(bad.body.details.issues).toEqual([
      "The quote cannot be received in the future",
      "The quote must be valid on the day it was received",
    ]);
    const c = partial.comparison;
    expect(
      c.quotes.map(
        (q: {
          vendorName: string;
          total: string;
          complete: boolean;
          rank: number;
        }) => [q.vendorName, q.total, q.complete, q.rank],
      ),
    ).toEqual([
      ["Bharat Office", "59000.00", true, 1],
      ["Acme Furniture", "60400.00", true, 2],
      ["Chandra Traders", "39000.00", false, 3],
    ]);
    expect(c.recommendedId).toBe(
      partial.quotes.find(
        (q: { vendorName: string }) => q.vendorName === "Bharat Office",
      ).id,
    );
    expect(c.reasons).toEqual([
      "Bharat Office is the lowest complete, valid quote that arrives in time",
      "1400.00 less than Acme Furniture",
    ]);
    expect(
      c.bestByLine.map((b: { unitPrice: string; vendorName: string }) => [
        b.unitPrice,
        b.vendorName,
      ]),
    ).toEqual([
      ["3900", "Chandra Traders"],
      ["4000", "Bharat Office"],
    ]);
  });

  it("awards a quote into a draft purchase order, asking for a reason when it is not the recommended one", async () => {
    const r = (
      await ctx.http().get(`${R}/${req.id}`).set(owner.auth).expect(200)
    ).body;
    const id = (name: string) =>
      r.quotes.find((q: { vendorName: string }) => q.vendorName === name).id;
    const partial = await ctx
      .http()
      .post(`${R}/${req.id}/award`)
      .set(owner.auth)
      .send({ quoteId: id("Chandra Traders") })
      .expect(422);
    expect(partial.body.error).toBe("QUOTE_INCOMPLETE");
    const noReason = await ctx
      .http()
      .post(`${R}/${req.id}/award`)
      .set(owner.auth)
      .send({ quoteId: id("Acme Furniture") })
      .expect(422);
    expect(noReason.body.error).toBe("REASON_REQUIRED");
    await ctx
      .http()
      .post(`${R}/${req.id}/award`)
      .set(viewer.auth)
      .send({ quoteId: id("Bharat Office") })
      .expect(403);
    const done = (
      await ctx
        .http()
        .post(`${R}/${req.id}/award`)
        .set(owner.auth)
        .send({ quoteId: id("Bharat Office") })
        .expect(200)
    ).body;
    expect(done).toMatchObject({
      status: "ORDERED",
      awardedQuoteId: id("Bharat Office"),
      purchaseOrder: { status: "DRAFT" },
    });
    const po = (
      await ctx
        .http()
        .get(`${org.base}/purchases/orders/${done.purchaseOrder.id}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(po).toMatchObject({
      contact: { id: v["Bharat Office"] },
      total: "59000.00",
    });
    expect(
      po.lines.map(
        (l: { description: string; quantity: string; unitPrice: string }) => [
          l.description,
          Number(l.quantity),
          l.unitPrice,
        ],
      ),
    ).toEqual([
      ["Ergonomic chair", 10, "4300"],
      ["Standing desk", 4, "4000"],
    ]);
    await ctx
      .http()
      .post(`${R}/${req.id}/award`)
      .set(owner.auth)
      .send({ quoteId: id("Acme Furniture"), reason: "Again" })
      .expect(409);
    await ctx
      .http()
      .post(`${R}/${req.id}/cancel`)
      .set(owner.auth)
      .send({ reason: "Too late" })
      .expect(409);
  });

  it("lets a viewer ask to buy but not approve, cancels with a reason, and audits each step", async () => {
    const mine = (
      await ctx
        .http()
        .post(R)
        .set(viewer.auth)
        .send(body({ title: "Printer toner" }))
        .expect(201)
    ).body;
    await ctx
      .http()
      .post(`${R}/${mine.id}/submit`)
      .set(viewer.auth)
      .expect(200);
    await ctx
      .http()
      .post(`${R}/${mine.id}/decide`)
      .set(viewer.auth)
      .send({ decision: "APPROVE" })
      .expect(403);
    await ctx
      .http()
      .post(`${R}/${mine.id}/quote-requests`)
      .set(viewer.auth)
      .send({ vendorIds: [v["Acme Furniture"]], respondBy: addDays(T, 3) })
      .expect(403);
    const cancelled = (
      await ctx
        .http()
        .post(`${R}/${mine.id}/cancel`)
        .set(viewer.auth)
        .send({ reason: "Found spare toner" })
        .expect(200)
    ).body;
    expect(cancelled).toMatchObject({
      status: "CANCELLED",
      cancelReason: "Found spare toner",
    });
    const mineOnly = (
      await ctx
        .http()
        .get(R)
        .query({ mine: "true" })
        .set(viewer.auth)
        .expect(200)
    ).body;
    expect(mineOnly.items.map((i: { title: string }) => i.title)).toEqual([
      "Printer toner",
    ]);
    const audit = (
      await ctx
        .http()
        .get(
          `${org.base}/audit-events?entityType=purchase_requisition&limit=100`,
        )
        .set(owner.auth)
        .expect(200)
    ).body;
    const actions = ((audit.items ?? audit) as { action: string }[]).map(
      (e) => e.action,
    );
    expect(actions).toEqual(
      expect.arrayContaining([
        "requisition.created",
        "requisition.submitted",
        "requisition.approved",
        "requisition.quotes_requested",
        "requisition.quote_recorded",
        "requisition.awarded",
        "requisition.cancelled",
      ]),
    );
  });

  it("hides requisitions from other organisations", async () => {
    const outsider = await registerUser(ctx, "Requisition Outsider");
    const other = await createOrg(ctx, outsider, { name: "Other Buyers" });
    await ctx
      .http()
      .get(`${other.base}/procurement/requisitions/${req.id}`)
      .set(outsider.auth)
      .expect(404);
    await ctx.http().get(R).set(outsider.auth).expect(404);
  });
});
