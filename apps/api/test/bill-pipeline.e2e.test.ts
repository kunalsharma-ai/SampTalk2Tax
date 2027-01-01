import { addDays } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * The bill pipeline (WFLOW-020) against the real API and database: a draft bill waits to be
 * posted; a large one waits for approval, then for posting once approved; a reused vendor invoice
 * number holds a bill at the duplicate check until reviewed; a posted bill waits to be put on the
 * payment schedule, and is through once paid in full.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

let ctx: Ctx;
let owner: TestUser;
let approver: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let P: string;
let vendor = "";

const bill = async (reference: string, unitPrice: string, post = false) =>
  (
    await ctx
      .http()
      .post(`${org.base}/purchases/documents`)
      .set(owner.auth)
      .send({
        kind: "BILL",
        contactId: vendor,
        issueDate: T,
        dueDate: addDays(T, 30),
        reference,
        post,
        lines: [
          {
            accountId: org.acc["6600"],
            description: "Office supplies",
            quantity: "1",
            unitPrice,
          },
        ],
      })
      .expect(201)
  ).body.id as string;
type Step = { step: string; state: string; detail: string };
const get = async (id: string) =>
  (await ctx.http().get(`${P}/${id}`).set(owner.auth).expect(200)).body as {
    current: string | null;
    overall: string;
    steps: Step[];
  };
const state = (r: { steps: Step[] }, step: string) =>
  r.steps.find((s) => s.step === step)!;

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Pipeline Owner");
  approver = await registerUser(ctx, "Pipeline Approver");
  org = await createOrg(ctx, owner, { name: "Pipeline Traders" });
  P = `${org.base}/purchases/bill-pipeline`;
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: approver.email, role: "APPROVER" })
    .expect(201);
  vendor = (
    await ctx
      .http()
      .post(`${org.base}/contacts`)
      .set(owner.auth)
      .send({ name: "Stationery House", isVendor: true })
      .expect(201)
  ).body.id;
  await ctx
    .http()
    .put(`${org.base}/approval-policies/BILL`)
    .set(owner.auth)
    .send({ minAmount: "50000", requireDifferentApprover: true })
    .expect(200);
});
afterAll(async () => ctx?.app.close());

describe("bill pipeline", () => {
  it("shows a small draft waiting to be posted, then to be scheduled, then through once paid", async () => {
    const id = await bill("SH-1", "1200.00");
    let r = await get(id);
    expect(r).toMatchObject({ current: "POSTED", overall: "ATTENTION" });
    expect(state(r, "EXTRACTED")).toMatchObject({
      state: "SKIPPED",
      detail: "Entered by hand, not read from a file",
    });
    expect(state(r, "APPROVAL").state).toBe("SKIPPED");
    expect(state(r, "PAYMENT").state).toBe("WAITING");

    await ctx
      .http()
      .post(`${org.base}/purchases/documents/${id}/post`)
      .set(owner.auth)
      .send({})
      .expect(200);
    r = await get(id);
    expect(r).toMatchObject({ current: "PAYMENT", overall: "ATTENTION" });
    expect(state(r, "PAYMENT").detail).toBe(
      `Due ${addDays(T, 30)}; not on the payment schedule yet`,
    );

    await ctx
      .http()
      .put(`${org.base}/purchases/payment-schedule/bills/${id}`)
      .set(owner.auth)
      .send({ payDate: addDays(T, 25) })
      .expect(200);
    r = await get(id);
    expect(r).toMatchObject({ current: "PAYMENT", overall: "IN_PROGRESS" });
    expect(state(r, "PAYMENT")).toMatchObject({
      state: "DONE",
      detail: `Planned for ${addDays(T, 25)}`,
    });

    await ctx
      .http()
      .post(`${org.base}/purchases/payments`)
      .set(owner.auth)
      .send({
        contactId: vendor,
        date: T,
        bankAccountId: org.acc["1120"],
        amount: "1200.00",
        allocations: [{ documentId: id, amount: "1200.00" }],
      })
      .expect(201);
    expect(await get(id)).toMatchObject({ current: null, overall: "DONE" });
  });

  it("holds a large bill for approval, and a reused invoice number until reviewed", async () => {
    const big = await bill("SH-2", "80000.00");
    let r = await get(big);
    expect(state(r, "APPROVAL")).toMatchObject({
      state: "ATTENTION",
      detail: "Ask for approval",
    });
    expect(state(r, "POSTED").state).toBe("WAITING");
    const req = (
      await ctx
        .http()
        .post(`${org.base}/approvals`)
        .set(owner.auth)
        .send({ documentId: big })
        .expect(201)
    ).body;
    expect(state(await get(big), "APPROVAL").detail).toBe(
      "Waiting for an approver",
    );
    await ctx
      .http()
      .post(`${org.base}/approvals/${req.id}/approve`)
      .set(approver.auth)
      .send({})
      .expect(200);
    r = await get(big);
    expect(state(r, "APPROVAL").state).toBe("DONE");
    expect(r.current).toBe("POSTED");

    const again = await bill("SH 1", "900.00");
    r = await get(again);
    expect(r.current).toBe("DUPLICATES");
    expect(state(r, "DUPLICATES").detail).toMatch(
      /^Vendor invoice number used before/,
    );
    await ctx
      .http()
      .post(`${org.base}/purchases/bill-checks/${again}/review`)
      .set(owner.auth)
      .send({ note: "A separate delivery; the vendor reuses numbers" })
      .expect(200);
    r = await get(again);
    expect(state(r, "DUPLICATES").state).toBe("DONE");
    expect(r.current).toBe("POSTED");
  });

  it("counts bills on the board by the step they stand at", async () => {
    const b = (await ctx.http().get(P).set(owner.auth).expect(200)).body;
    expect(b.board).toMatchObject({ POSTED: 2, THROUGH: 1 });
    expect(b.summary).toEqual({ bills: 3, attention: 2, through: 1 });
    expect(b.items[0].overall).toBe("ATTENTION");
    const through = (
      await ctx
        .http()
        .get(P)
        .query({ step: "THROUGH" })
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(
      through.items.map((i: { reference: string }) => i.reference),
    ).toEqual(["SH-1"]);
    await ctx.http().get(P).query({ step: "NOPE" }).set(owner.auth).expect(400);
  });
});
