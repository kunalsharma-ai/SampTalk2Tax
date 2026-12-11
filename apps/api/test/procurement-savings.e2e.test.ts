import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Procurement savings and repeat purchases (PROC-026, PROC-027) against the real API and database:
 * the same item billed by two vendors at different prices, a foreign-currency bill converted at its
 * rate, the expected next purchase, permissions and isolation.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const addDays = (iso: string, n: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
const v: Record<string, string> = {};

const bill = (
  vendor: string,
  daysAgo: number,
  description: string,
  quantity: string,
  unitPrice: string,
  ref: string,
  extra: Record<string, unknown> = {},
) =>
  ctx
    .http()
    .post(`${org.base}/purchases/documents`)
    .set(owner.auth)
    .send({
      kind: "BILL",
      contactId: v[vendor],
      issueDate: addDays(T, -daysAgo),
      dueDate: addDays(T, -daysAgo),
      reference: ref,
      post: true,
      lines: [{ accountId: org.acc["6600"], description, quantity, unitPrice }],
      ...extra,
    })
    .expect(201);

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Savings Owner");
  viewer = await registerUser(ctx, "Savings Viewer");
  outsider = await registerUser(ctx, "Savings Outsider");
  org = await createOrg(ctx, owner, { name: "Savings Test Pvt Ltd" });
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  for (const fy of new Set(
    [addDays(T, -300), T].map((d) => fiscalYearForDate(d, 4)),
  ))
    await ctx
      .http()
      .post(`${org.base}/periods/fiscal-years`)
      .set(owner.auth)
      .send({ fiscalYear: fy });
  for (const name of ["Acme Stationers", "Bharat Paper", "Global Toner"])
    v[name] = (
      await ctx
        .http()
        .post(`${org.base}/contacts`)
        .set(owner.auth)
        .send({ name, isVendor: true })
        .expect(201)
    ).body.id;
  await bill("Acme Stationers", 280, "A4 paper ream", "10", "300", "AS-1");
  await bill("Acme Stationers", 220, "A4 paper reams", "10", "310", "AS-2");
  await bill("Bharat Paper", 160, "Paper A4 ream", "20", "280", "BP-1");
  await bill("Acme Stationers", 100, "A4 paper ream", "10", "320", "AS-3");
  await bill("Global Toner", 50, "Toner cartridge", "2", "50", "GT-1", {
    currency: "USD",
    exchangeRate: "83.5",
  });
  await bill("Acme Stationers", 400, "A4 paper ream", "100", "1", "AS-OLD");
}, 120_000);
afterAll(async () => {
  await ctx?.app.close();
});

describe("procurement savings and repeat purchases (PROC-026, PROC-027)", () => {
  it("shows what buying every purchase at the lowest price would have saved, from the last year only", async () => {
    const r = (
      await ctx
        .http()
        .get(`${org.base}/procurement/savings`)
        .set(viewer.auth)
        .expect(200)
    ).body;
    expect(r).toMatchObject({
      currency: "INR",
      to: T,
      from: addDays(T, -365),
      summary: { saving: "900.00", itemsWithSaving: 1, repeatItems: 1 },
    });
    expect(r.savings).toHaveLength(1);
    expect(r.savings[0]).toMatchObject({
      description: "A4 paper ream",
      account: { code: "6600" },
      purchases: 4,
      quantity: "50",
      spend: "14900.00",
      bestUnitPrice: "280.00",
      bestVendor: "Bharat Paper",
      saving: "900.00",
    });
    expect(
      r.savings[0].vendors.map(
        (x: { vendorName: string; averageUnitPrice: string }) => [
          x.vendorName,
          x.averageUnitPrice,
        ],
      ),
    ).toEqual([
      ["Bharat Paper", "280.00"],
      ["Acme Stationers", "310.00"],
    ]);
  });

  it("expects the next purchase of an item bought regularly", async () => {
    const r = (
      await ctx
        .http()
        .get(`${org.base}/procurement/savings`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(r.repeats).toHaveLength(1);
    expect(r.repeats[0].repeat).toEqual({
      everyDays: 60,
      nextExpected: addDays(T, -40),
      typicalQuantity: "10",
      overdue: true,
    });
    expect(r.summary.dueSoon).toBe(1);
  });

  it("keeps organisations apart", async () => {
    await ctx
      .http()
      .get(`${org.base}/procurement/savings`)
      .set(outsider.auth)
      .expect(404);
    const other = await createOrg(ctx, outsider, { name: "Other Savings Co" });
    expect(
      (
        await ctx
          .http()
          .get(`${other.base}/procurement/savings`)
          .set(outsider.auth)
          .expect(200)
      ).body,
    ).toMatchObject({ savings: [], repeats: [], summary: { saving: "0.00" } });
  });
});
