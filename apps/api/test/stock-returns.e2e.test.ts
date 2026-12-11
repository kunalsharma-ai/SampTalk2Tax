import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Stock returns against the real API and database (INV-006, INV-007): a customer return brings
 * goods back at the cost they were issued at, a return to the vendor sends them back at the cost
 * they came in at; limits against the original movement and what is on hand; the last stock taking
 * all its value; journals, valuation, reversal and permissions.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const shift = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let I: string;
let paint: string;
let r1: string;
let r2: string;
let i1: string;
const item = async () => (await ctx.http().get(`${I}/items/${paint}`).set(owner.auth).expect(200)).body;
const journal = async (id: string) => (await ctx.http().get(`${org.base}/journals/${id}`).set(owner.auth).expect(200)).body;
const lines = (j: { lines: { accountId: string; debit: string; credit: string }[] }) =>
  Object.fromEntries(j.lines.map((l) => [l.accountId, Number(l.debit) ? `Dr ${l.debit}` : `Cr ${l.credit}`]));
const ret = (b: Record<string, unknown>, user = owner) => ctx.http().post(`${I}/items/${paint}/returns`).set(user.auth).send({ date: T, ...b });
const move = (b: Record<string, unknown>) => ctx.http().post(`${I}/items/${paint}/movements`).set(owner.auth).send(b).expect(201).then((r) => r.body.movementId as string);

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Return Stock Owner");
  viewer = await registerUser(ctx, "Return Stock Viewer");
  org = await createOrg(ctx, owner, { name: "Paint Returns Traders" });
  I = `${org.base}/inventory`;
  await ctx.http().post(`${org.base}/members`).set(owner.auth).send({ email: viewer.email, role: "VIEWER" }).expect(201);
  const fy = fiscalYearForDate(T, 4);
  for (const y of [fy - 1, fy, fy + 1]) await ctx.http().post(`${org.base}/periods/fiscal-years`).set(owner.auth).send({ fiscalYear: y });
  paint = (await ctx.http().post(`${I}/items`).set(owner.auth).send({ code: "PAINT-20L", name: "Wall paint 20 litre", unit: "tin", inventoryAccountId: org.acc["1300"], cogsAccountId: org.acc["5000"] }).expect(201)).body.id;
  r1 = await move({ kind: "RECEIPT", date: shift(T, -9), quantity: "10", unitCost: "1000", counterAccountId: org.acc["2100"] });
  r2 = await move({ kind: "RECEIPT", date: shift(T, -8), quantity: "5", unitCost: "1300", counterAccountId: org.acc["2100"] });
  // 15 tins worth 16,500: 1,100 a tin. Six sold at 1,100.
  i1 = await move({ kind: "ISSUE", date: shift(T, -5), quantity: "6" });
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("stock returns", () => {
  it("brings a customer's goods back at the cost they were issued at", async () => {
    await ret({ kind: "CUSTOMER", movementId: i1, quantity: "2" }, viewer).expect(403);
    expect((await ret({ kind: "CUSTOMER", movementId: r1, quantity: "2" }).expect(422)).body.details.issues).toEqual(["A customer return is made against an issue of the stock"]);
    const r = (await ret({ kind: "CUSTOMER", movementId: i1, quantity: "2", reference: "CN-14" }).expect(201)).body;
    expect(r.number).toMatch(/^SM-\d{6}$/);
    const i = await item();
    expect(i).toMatchObject({ onHand: "11", value: "12100.00", averageCost: "1100.0000" });
    const m = i.movements.at(-1);
    expect(m).toMatchObject({ kind: "CUSTOMER_RETURN", quantity: "2", value: "2200.00", returnOf: i1, reference: "CN-14" });
    expect(lines(await journal(m.entryId))).toEqual({ [org.acc["1300"]]: "Dr 2200.00", [org.acc["5000"]]: "Cr 2200.00" });
    expect((await ret({ kind: "CUSTOMER", movementId: i1, quantity: "5" }).expect(422)).body.details.issues).toEqual(["Only 4 of that movement is left to return"]);
  });

  it("sends goods back to the vendor at the cost they came in at", async () => {
    expect((await ret({ kind: "VENDOR", movementId: i1, quantity: "1" }).expect(422)).body.details.issues).toEqual(["A return to the vendor is made against a receipt of the stock"]);
    expect((await ret({ kind: "VENDOR", movementId: r2, quantity: "6" }).expect(422)).body.details.issues).toEqual(["Only 5 of that movement is left to return"]);
    await ret({ kind: "VENDOR", movementId: r2, quantity: "3", note: "Wrong shade" }).expect(201);
    const i = await item();
    // 11 tins worth 12,100 less 3 at 1,300.
    expect(i).toMatchObject({ onHand: "8", value: "8200.00", averageCost: "1025.0000" });
    const m = i.movements.at(-1);
    expect(m).toMatchObject({ kind: "VENDOR_RETURN", quantity: "-3", value: "-3900.00" });
    expect(lines(await journal(m.entryId))).toEqual({ [org.acc["2100"]]: "Dr 3900.00", [org.acc["1300"]]: "Cr 3900.00" });
  });

  it("takes all the value with the last stock, the difference to cost of sales", async () => {
    expect((await ret({ kind: "VENDOR", movementId: r1, quantity: "9" }).expect(422)).body.details.issues).toEqual(["Only 8 on hand; you cannot send back 9"]);
    await ret({ kind: "VENDOR", movementId: r1, quantity: "8" }).expect(201);
    const i = await item();
    expect(i).toMatchObject({ onHand: "0", value: "0.00" });
    const m = i.movements.at(-1);
    expect(lines(await journal(m.entryId))).toEqual({ [org.acc["2100"]]: "Dr 8000.00", [org.acc["5000"]]: "Dr 200.00", [org.acc["1300"]]: "Cr 8200.00" });
    const v = (await ctx.http().get(`${I}/valuation`).set(owner.auth).expect(200)).body;
    expect(v.agrees).toBe(true);
  });

  it("reverses a return like any latest movement", async () => {
    await ctx.http().post(`${I}/items/${paint}/reverse`).set(owner.auth).send({ date: T, reason: "Vendor refused the return" }).expect(200);
    expect(await item()).toMatchObject({ onHand: "8", value: "8200.00" });
    // The reversed return no longer counts against the receipt.
    expect((await ret({ kind: "VENDOR", movementId: r1, quantity: "9" }).expect(422)).body.details.issues).toEqual(["Only 8 on hand; you cannot send back 9"]);
    const v = (await ctx.http().get(`${I}/valuation`).set(owner.auth).expect(200)).body;
    expect(v.agrees).toBe(true);
  });
});
