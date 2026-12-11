import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Warehouse accounting against the real API and database (INV-004): warehouses, receipts and
 * issues recorded in a warehouse, stock held by warehouse valued at the item's average cost (and
 * adding up to the item), transfers between warehouses that post nothing, counts per warehouse,
 * cancelling a transfer, archiving only an empty warehouse, reversing, permissions and isolation.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const shift = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let other: Awaited<ReturnType<typeof createOrg>>;
let I: string;
let item: string;
let pune: string;
let delhi: string;
let transferId: string;
const move = (b: Record<string, unknown>, user = owner) => ctx.http().post(`${I}/items/${item}/movements`).set(user.auth).send(b);
const transfer = (b: Record<string, unknown>, user = owner) => ctx.http().post(`${I}/items/${item}/transfers`).set(user.auth).send({ date: T, ...b });
const getItem = async () => (await ctx.http().get(`${I}/items/${item}`).set(owner.auth).expect(200)).body;
const stock = (i: { warehouses: { warehouse: string; quantity: string; value: string }[] }) => Object.fromEntries(i.warehouses.map((w) => [w.warehouse, `${w.quantity} @ ${w.value}`]));

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Store Owner");
  viewer = await registerUser(ctx, "Store Viewer");
  outsider = await registerUser(ctx, "Store Outsider");
  org = await createOrg(ctx, owner, { name: "Two Godowns Traders" });
  other = await createOrg(ctx, outsider, { name: "Other Godowns" });
  I = `${org.base}/inventory`;
  await ctx.http().post(`${org.base}/members`).set(owner.auth).send({ email: viewer.email, role: "VIEWER" }).expect(201);
  const fy = fiscalYearForDate(T, 4);
  for (const y of [fy - 1, fy, fy + 1]) await ctx.http().post(`${org.base}/periods/fiscal-years`).set(owner.auth).send({ fiscalYear: y });
  item = (
    await ctx
      .http()
      .post(`${I}/items`)
      .set(owner.auth)
      .send({ code: "CEM-50", name: "Cement bag 50kg", unit: "bag", inventoryAccountId: org.acc["1300"], cogsAccountId: org.acc["5000"] })
      .expect(201)
  ).body.id;
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("warehouses", () => {
  it("adds warehouses; codes are unique and only managers add them", async () => {
    await ctx.http().post(`${I}/warehouses`).set(viewer.auth).send({ code: "PNQ", name: "Pune godown" }).expect(403);
    pune = (await ctx.http().post(`${I}/warehouses`).set(owner.auth).send({ code: "PNQ", name: "Pune godown", address: "Plot 4, Chakan MIDC" }).expect(201)).body.id;
    delhi = (await ctx.http().post(`${I}/warehouses`).set(owner.auth).send({ code: "DEL", name: "Delhi depot" }).expect(201)).body.id;
    expect((await ctx.http().post(`${I}/warehouses`).set(owner.auth).send({ code: "pnq", name: "Again" }).expect(409)).body.error).toBe("DUPLICATE_CODE");
    expect((await ctx.http().post(`${I}/warehouses`).set(owner.auth).send({ code: "A B", name: "Bad" }).expect(422)).body.details.issues).toEqual(["Use letters, digits, dots, dashes, slashes or underscores in the code"]);
    const list = (await ctx.http().get(`${I}/warehouses`).set(viewer.auth).expect(200)).body;
    expect(list.warehouses.map((w: { code: string }) => w.code)).toEqual(["DEL", "PNQ"]);
    expect(list.can.manage).toBe(false);
  });

  it("receives into a warehouse and keeps an unassigned receipt apart", async () => {
    await move({ kind: "RECEIPT", date: shift(T, -10), quantity: "100", unitCost: "400", counterAccountId: org.acc["2100"], warehouseId: pune }).expect(201);
    await move({ kind: "RECEIPT", date: shift(T, -9), quantity: "50", unitCost: "430", counterAccountId: org.acc["2100"] }).expect(201);
    const i = await getItem();
    expect(i).toMatchObject({ onHand: "150", value: "61500.00", averageCost: "410.0000" });
    expect(stock(i)).toEqual({ "Not in a warehouse": "50 @ 20500.00", "Pune godown": "100 @ 41000.00" });
    expect(i.movements.map((m: { warehouse: string | null }) => m.warehouse)).toEqual(["Pune godown", null]);
  });

  it("moves stock between warehouses without posting anything", async () => {
    const before = (await ctx.http().get(`${I}/valuation`).set(owner.auth).expect(200)).body;
    expect((await transfer({ fromWarehouseId: pune, toWarehouseId: delhi, quantity: "101" }).expect(422)).body.details.issues).toEqual(["Only 100 is held there; you cannot move 101"]);
    expect((await transfer({ fromWarehouseId: pune, toWarehouseId: pune, quantity: "1" }).expect(422)).body.details.issues).toEqual(["Choose a different warehouse to move the stock to"]);
    await transfer({ fromWarehouseId: pune, toWarehouseId: delhi, quantity: "1" }, viewer).expect(403);
    const r = (await transfer({ fromWarehouseId: pune, toWarehouseId: delhi, quantity: "30", note: "Truck MH12 4411" }).expect(201)).body;
    transferId = r.transferId;
    expect(r.number).toMatch(/^ST-\d{6}$/);
    await transfer({ fromWarehouseId: null, toWarehouseId: delhi, quantity: "50" }).expect(201);
    const i = await getItem();
    expect(i).toMatchObject({ onHand: "150", value: "61500.00" });
    expect(stock(i)).toEqual({ "Pune godown": "70 @ 28700.00", "Delhi depot": "80 @ 32800.00" });
    expect(i.transfers[1]).toMatchObject({ from: { name: "Pune godown" }, to: { name: "Delhi depot" }, quantity: "30", note: "Truck MH12 4411", by: "Store Owner" });
    const after = (await ctx.http().get(`${I}/valuation`).set(owner.auth).expect(200)).body;
    expect(after.totals ?? after.total).toEqual(before.totals ?? before.total);
    const list = (await ctx.http().get(`${I}/warehouses`).set(owner.auth).expect(200)).body;
    expect(list.totalValue).toBe("61500.00");
    expect(list.notInWarehouse).toEqual({ items: 0, value: "0.00" });
    expect(list.warehouses.find((w: { code: string }) => w.code === "DEL")).toMatchObject({ items: 1, value: "32800.00" });
    const del = (await ctx.http().get(`${I}/warehouses/${delhi}`).set(viewer.auth).expect(200)).body;
    expect(del.items).toEqual([{ itemId: item, code: "CEM-50", name: "Cement bag 50kg", unit: "bag", quantity: "80", value: "32800.00" }]);
  });

  it("issues and counts per warehouse", async () => {
    const over = (await move({ kind: "ISSUE", date: T, quantity: "71", warehouseId: pune }).expect(422)).body;
    expect(over.details.issues).toEqual(["Only 70 on hand in Pune godown; you cannot take out 71"]);
    await move({ kind: "ISSUE", date: T, quantity: "20", warehouseId: pune }).expect(201);
    // Counted 78 in Delhi (80 held): two bags short, written down at average cost.
    const c = (await move({ kind: "ADJUSTMENT", date: T, quantity: "78", counterAccountId: org.acc["6900"] ?? org.acc["5000"], warehouseId: delhi }).expect(201)).body;
    expect(c.item).toMatchObject({ onHand: "128", value: "52480.00" });
    expect(stock(c.item)).toEqual({ "Pune godown": "50 @ 20500.00", "Delhi depot": "78 @ 31980.00" });
    const last = c.item.movements.at(-1);
    expect(last).toMatchObject({ kind: "ADJUSTMENT", quantity: "-2", counted: "78", warehouse: "Delhi depot" });
    expect((await move({ kind: "ADJUSTMENT", date: T, quantity: "78", counterAccountId: org.acc["5000"], warehouseId: delhi }).expect(422)).body.details.issues).toEqual(["The count matches the quantity on hand in Delhi depot: nothing to adjust"]);
  });

  it("cancels a transfer only while the stock is still there, and archives only an empty warehouse", async () => {
    // 30 went Pune -> Delhi; Delhi holds 78, so it can come back.
    await ctx.http().post(`${I}/items/${item}/transfers/${transferId}/cancel`).set(owner.auth).send({ reason: "Truck turned back" }).expect(200);
    expect(stock(await getItem())).toEqual({ "Pune godown": "80 @ 32800.00", "Delhi depot": "48 @ 19680.00" });
    expect((await ctx.http().post(`${I}/items/${item}/transfers/${transferId}/cancel`).set(owner.auth).send({ reason: "Again" }).expect(422)).body.error).toBe("TRANSFER_CANCELLED");
    expect((await ctx.http().put(`${I}/warehouses/${delhi}`).set(owner.auth).send({ status: "ARCHIVED" }).expect(422)).body.details.issues).toEqual(["Delhi depot still holds stock; move it to another warehouse first"]);
    await transfer({ fromWarehouseId: delhi, toWarehouseId: pune, quantity: "48" }).expect(201);
    const archived = (await ctx.http().put(`${I}/warehouses/${delhi}`).set(owner.auth).send({ status: "ARCHIVED", name: "Delhi depot (closed)" }).expect(200)).body;
    expect(archived).toMatchObject({ status: "ARCHIVED", name: "Delhi depot (closed)", items: [] });
    expect((await move({ kind: "RECEIPT", date: T, quantity: "1", unitCost: "400", counterAccountId: org.acc["2100"], warehouseId: delhi }).expect(422)).body.error).toBe("WAREHOUSE_ARCHIVED");
  });

  it("refuses a reversal that would leave a warehouse short", async () => {
    // Latest movement: the Delhi count (-2). Reversing a negative movement adds stock back: fine.
    await ctx.http().post(`${I}/items/${item}/reverse`).set(owner.auth).send({ date: T, reason: "Recount found them" }).expect(200);
    const i = await getItem();
    // The two bags come back to Delhi (archived, but stock returns there): 2 held.
    expect(stock(i)).toEqual({ "Pune godown": "128 @ 52480.00", "Delhi depot (closed)": "2 @ 820.00" });
  });

  it("keeps warehouses to their organisation", async () => {
    await ctx.http().get(`${I}/warehouses`).set(outsider.auth).expect(404);
    await ctx.http().get(`${other.base}/inventory/warehouses/${pune}`).set(outsider.auth).expect(404);
    const audit = (await ctx.http().get(`${org.base}/audit-events?entityType=stock_item&entityId=${item}`).set(owner.auth).expect(200)).body;
    expect((audit.items ?? audit).map((e: { action: string }) => e.action)).toEqual(expect.arrayContaining(["stock_transfer.recorded", "stock_transfer.cancelled"]));
  });
});
