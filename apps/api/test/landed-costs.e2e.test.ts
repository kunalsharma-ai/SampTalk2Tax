import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Landed costs against the real API and database (INV-009): freight spread over stock receipts
 * by value or quantity raises the items' stock value and average cost; the share of goods already
 * sold goes to cost of sales; the journals, the valuation agreeing with the ledger, checks,
 * reversal, permissions and isolation.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const shift = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let I: string;
let cement: string;
let steel: string;
let rCement: string;
let rSteel: string;
const item = async (id: string) => (await ctx.http().get(`${I}/items/${id}`).set(owner.auth).expect(200)).body;
const journal = async (id: string) => (await ctx.http().get(`${org.base}/journals/${id}`).set(owner.auth).expect(200)).body;
const lines = (j: { lines: { accountId: string; debit: string; credit: string }[] }) =>
  Object.fromEntries(j.lines.map((l) => [l.accountId, Number(l.debit) ? `Dr ${l.debit}` : `Cr ${l.credit}`]));
const post = (b: Record<string, unknown>, user = owner) =>
  ctx
    .http()
    .post(`${I}/landed-costs`)
    .set(user.auth)
    .send({ date: T, description: "Freight", amount: "5000", basis: "VALUE", counterAccountId: org.acc["2100"], receiptIds: [rCement, rSteel], ...b });

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Landed Owner");
  viewer = await registerUser(ctx, "Landed Viewer");
  outsider = await registerUser(ctx, "Landed Outsider");
  org = await createOrg(ctx, owner, { name: "Landed Cost Traders" });
  I = `${org.base}/inventory`;
  await ctx.http().post(`${org.base}/members`).set(owner.auth).send({ email: viewer.email, role: "VIEWER" }).expect(201);
  const fy = fiscalYearForDate(T, 4);
  for (const y of [fy - 1, fy, fy + 1]) await ctx.http().post(`${org.base}/periods/fiscal-years`).set(owner.auth).send({ fiscalYear: y });
  const add = async (code: string, name: string) =>
    (await ctx.http().post(`${I}/items`).set(owner.auth).send({ code, name, unit: "pcs", inventoryAccountId: org.acc["1300"], cogsAccountId: org.acc["5000"] }).expect(201)).body.id;
  cement = await add("CEM", "Cement bag");
  steel = await add("STL", "Steel rod");
  const receive = async (id: string, quantity: string, unitCost: string) =>
    (await ctx.http().post(`${I}/items/${id}/movements`).set(owner.auth).send({ kind: "RECEIPT", date: shift(T, -6), quantity, unitCost, counterAccountId: org.acc["2100"] }).expect(201)).body.movementId;
  rCement = await receive(cement, "100", "400");
  rSteel = await receive(steel, "50", "1200");
  // Half the steel is already sold.
  await ctx.http().post(`${I}/items/${steel}/movements`).set(owner.auth).send({ kind: "ISSUE", date: shift(T, -3), quantity: "25" }).expect(201);
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("landed costs", () => {
  it("checks a landed cost before posting it", async () => {
    await post({}, viewer).expect(403);
    expect((await post({ amount: "0", basis: "WEIGHT" }).expect(400)).body.error).toBeTruthy();
    expect((await post({ amount: "0" }).expect(422)).body.details.issues).toEqual(["The amount must be more than zero"]);
    expect((await post({ counterAccountId: org.acc["5000"] }).expect(422)).body.details.issues).toEqual(["Say where it was paid from or is owed: a payable, accrual, bank or cash account"]);
    const early = (await post({ date: shift(T, -7) }).expect(422)).body.details.issues;
    expect(early).toEqual(expect.arrayContaining([expect.stringMatching(/was received on .*; date the landed cost on or after it/)]));
    const issue = (await item(steel)).movements.find((m: { kind: string }) => m.kind === "ISSUE").id;
    expect((await post({ receiptIds: [issue] }).expect(422)).body.details.issues).toEqual(["Choose stock receipts of this organisation"]);
    const recent = (await ctx.http().get(`${I}/landed-costs/receipts`).set(viewer.auth).expect(200)).body.receipts;
    expect(recent.map((r: { item: { code: string } }) => r.item.code).sort()).toEqual(["CEM", "STL"]);
  });

  it("spreads freight by value: stock on hand takes it, goods sold go to cost of sales", async () => {
    const r = (await post({ reference: "LR-7781" }).expect(201)).body;
    expect(r.batch).toMatch(/^LC-\d{6}$/);
    expect(r.movements).toHaveLength(2);
    const c = await item(cement);
    // 40,000 of 100,000 received: 2,000 of the 5,000, all still on hand.
    expect(c).toMatchObject({ onHand: "100", value: "42000.00", averageCost: "420.0000" });
    const s = await item(steel);
    // 60,000 of 100,000: 3,000; 25 of the 50 left, so 1,500 to stock and 1,500 to cost of sales.
    expect(s).toMatchObject({ onHand: "25", value: "31500.00", averageCost: "1260.0000" });
    const lc = s.movements.at(-1);
    expect(lc).toMatchObject({ kind: "LANDED_COST", quantity: "0", value: "1500.00", note: "Freight", reference: "LR-7781" });
    expect(lines(await journal(lc.entryId))).toEqual({ [org.acc["1300"]]: "Dr 1500.00", [org.acc["5000"]]: "Dr 1500.00", [org.acc["2100"]]: "Cr 3000.00" });
    expect(lines(await journal(c.movements.at(-1).entryId))).toEqual({ [org.acc["1300"]]: "Dr 2000.00", [org.acc["2100"]]: "Cr 2000.00" });
    const v = (await ctx.http().get(`${I}/valuation`).set(owner.auth).expect(200)).body;
    expect(v.total).toBe("73500.00");
    expect(v.agrees).toBe(true);
    const list = (await ctx.http().get(`${I}/landed-costs`).set(viewer.auth).expect(200)).body.landedCosts;
    expect(list[0]).toMatchObject({ batch: r.batch, description: "Freight", basis: "VALUE", total: "5000.00", toStock: "3500.00", toCostOfSales: "1500.00", reversed: false });
    const recent = (await ctx.http().get(`${I}/landed-costs/receipts`).set(owner.auth).expect(200)).body.receipts;
    expect(recent.find((x: { id: string }) => x.id === rSteel).landedSoFar).toBe("3000.00");
  });

  it("spreads by quantity, keeping the shares to the amount", async () => {
    const r = (await post({ description: "Unloading", amount: "100", basis: "QUANTITY" }).expect(201)).body;
    // 100 and 50 units: 66.67 and 33.33.
    const c = await item(cement);
    expect(c.value).toBe("42066.67");
    const s = await item(steel);
    // 33.33 for steel, half of it still on hand (rounded half to even).
    expect(s.movements.at(-1).value).toBe("16.66");
    const list = (await ctx.http().get(`${I}/landed-costs`).set(owner.auth).expect(200)).body.landedCosts;
    expect(list.find((b: { batch: string }) => b.batch === r.batch)).toMatchObject({ total: "100.00", basis: "QUANTITY" });
  });

  it("reverses a landed cost movement like any latest movement", async () => {
    await ctx.http().post(`${I}/items/${steel}/reverse`).set(owner.auth).send({ date: T, reason: "Unloading was billed to the customer" }).expect(200);
    const s = await item(steel);
    expect(s.value).toBe("31500.00");
    const v = (await ctx.http().get(`${I}/valuation`).set(owner.auth).expect(200)).body;
    expect(v.agrees).toBe(true);
  });

  it("keeps landed costs to the organisation", async () => {
    await ctx.http().get(`${I}/landed-costs`).set(outsider.auth).expect(404);
    const theirs = await createOrg(ctx, outsider, { name: "Other Landed Org" });
    expect((await ctx.http().post(`${theirs.base}/inventory/landed-costs`).set(outsider.auth).send({ date: T, description: "Freight", amount: "10", basis: "VALUE", counterAccountId: theirs.acc["2100"], receiptIds: [rCement] }).expect(422)).body.details.issues).toEqual(["Choose stock receipts of this organisation"]);
  });
});
