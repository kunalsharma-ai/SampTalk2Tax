import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Inventory finance against the real API and database (NAV-025, INV-001/002/003/005/008/012):
 * stock items, receipts at cost, issues to cost of sales at weighted average cost, write-offs and
 * stock counts, each posted to the ledger; the valuation agreeing with the inventory account;
 * date order, reversal, archiving, permissions and tenant isolation.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const shift = (iso: string, days: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
const D1 = shift(T, -20);
const D2 = shift(T, -15);
const D3 = shift(T, -10);
const D4 = shift(T, -5);

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let I: string;
let bolts: string;

const journal = async (entryId: string) =>
  (
    await ctx
      .http()
      .get(`${org.base}/journals/${entryId}`)
      .set(owner.auth)
      .expect(200)
  ).body;
const lines = (j: {
  lines: { accountId: string; debit: string; credit: string }[];
}) =>
  Object.fromEntries(
    j.lines.map((l) => [
      l.accountId,
      Number(l.debit) ? `Dr ${l.debit}` : `Cr ${l.credit}`,
    ]),
  );
const move = (id: string, b: Record<string, unknown>, user = owner) =>
  ctx.http().post(`${I}/items/${id}/movements`).set(user.auth).send(b);

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Stock Owner");
  viewer = await registerUser(ctx, "Stock Viewer");
  outsider = await registerUser(ctx, "Stock Outsider");
  org = await createOrg(ctx, owner, { name: "Hardware Traders Pvt Ltd" });
  I = `${org.base}/inventory`;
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
});

afterAll(async () => {
  await ctx?.app.close();
});

describe("inventory finance", () => {
  it("adds a stock item with its accounts, and refuses wrong accounts and a repeated code", async () => {
    const r = await ctx
      .http()
      .post(`${I}/items`)
      .set(owner.auth)
      .send({
        code: "BOLT-M8",
        name: "M8 bolts",
        unit: "pcs",
        inventoryAccountId: org.acc["1300"],
        cogsAccountId: org.acc["5000"],
        reorderLevel: "20",
      })
      .expect(201);
    bolts = r.body.id;
    expect(r.body).toMatchObject({
      code: "BOLT-M8",
      onHand: "0",
      value: "0.00",
      averageCost: "0.0000",
      status: "ACTIVE",
      accounts: { inventory: { code: "1300" }, cogs: { code: "5000" } },
    });
    const bad = await ctx
      .http()
      .post(`${I}/items`)
      .set(owner.auth)
      .send({
        code: "X 1",
        name: "Bad",
        unit: "pcs",
        inventoryAccountId: org.acc["1120"],
        cogsAccountId: org.acc["6200"],
      })
      .expect(422);
    expect(bad.body.details.issues).toEqual([
      "Use letters, digits, dots, dashes, slashes or underscores in the code",
      "Hold the stock in an inventory asset account",
      "Charge stock sold to a cost of sales account",
    ]);
    const dup = await ctx
      .http()
      .post(`${I}/items`)
      .set(owner.auth)
      .send({
        code: "bolt-m8",
        name: "Again",
        unit: "pcs",
        inventoryAccountId: org.acc["1300"],
        cogsAccountId: org.acc["5000"],
      })
      .expect(409);
    expect(dup.body.error).toBe("DUPLICATE_CODE");
  });

  it("receives stock at cost: Dr inventory, Cr the payable", async () => {
    const r = await move(bolts, {
      kind: "RECEIPT",
      date: D1,
      quantity: "100",
      unitCost: "10",
      counterAccountId: org.acc["2100"],
      reference: "GRN-1",
    }).expect(201);
    expect(r.body.number).toMatch(/^SM-\d{6}$/);
    expect(r.body.item).toMatchObject({
      onHand: "100",
      value: "1000.00",
      averageCost: "10.0000",
    });
    const m = r.body.item.movements[0];
    expect(lines(await journal(m.entryId))).toEqual({
      [org.acc["1300"]]: "Dr 1000.00",
      [org.acc["2100"]]: "Cr 1000.00",
    });
    await move(bolts, {
      kind: "RECEIPT",
      date: D2,
      quantity: "50",
      unitCost: "13",
      counterAccountId: org.acc["1120"],
    }).expect(201);
  });

  it("issues at weighted average cost to cost of sales", async () => {
    // (1000 + 650) / 150 = 11.00 a unit.
    const r = await move(bolts, {
      kind: "ISSUE",
      date: D3,
      quantity: "30",
    }).expect(201);
    const m = r.body.item.movements.at(-1);
    expect(m).toMatchObject({
      kind: "ISSUE",
      quantity: "-30",
      value: "-330.00",
      unitCost: "11.0000",
      onHandAfter: "120",
      valueAfter: "1320.00",
      counterAccount: { code: "5000" },
    });
    expect(lines(await journal(m.entryId))).toEqual({
      [org.acc["5000"]]: "Dr 330.00",
      [org.acc["1300"]]: "Cr 330.00",
    });
  });

  it("refuses to take out more than is on hand, a date before the latest movement, and the wrong account", async () => {
    const over = await move(bolts, {
      kind: "ISSUE",
      date: D3,
      quantity: "500",
    }).expect(422);
    expect(over.body.details.issues).toEqual([
      "Only 120 on hand; you cannot take out 500",
    ]);
    const early = await move(bolts, {
      kind: "ISSUE",
      date: D1,
      quantity: "1",
    }).expect(422);
    expect(early.body.details.issues[0]).toMatch(
      /^The latest movement on this item is dated/,
    );
    const wrong = await move(bolts, {
      kind: "WRITE_OFF",
      date: D3,
      quantity: "1",
      counterAccountId: org.acc["1120"],
    }).expect(422);
    expect(wrong.body.details.issues).toEqual([
      "Choose the expense account for the difference",
    ]);
    const future = await move(bolts, {
      kind: "ISSUE",
      date: shift(T, 3),
      quantity: "1",
    }).expect(422);
    expect(future.body.details.issues).toContain(
      "A movement cannot be dated in the future",
    );
  });

  it("writes off damaged stock and adjusts to a stock count, against an expense", async () => {
    const w = await move(bolts, {
      kind: "WRITE_OFF",
      date: D4,
      quantity: "5",
      counterAccountId: org.acc["7300"],
      note: "Rusted",
    }).expect(201);
    expect(w.body.item).toMatchObject({ onHand: "115", value: "1265.00" });
    const c = await move(bolts, {
      kind: "ADJUSTMENT",
      date: D4,
      quantity: "112",
      counterAccountId: org.acc["7300"],
    }).expect(201);
    const m = c.body.item.movements.at(-1);
    expect(m).toMatchObject({
      kind: "ADJUSTMENT",
      counted: "112",
      quantity: "-3",
      value: "-33.00",
      onHandAfter: "112",
    });
    expect(lines(await journal(m.entryId))).toEqual({
      [org.acc["7300"]]: "Dr 33.00",
      [org.acc["1300"]]: "Cr 33.00",
    });
  });

  it("values stock and agrees with the inventory account, then shows a difference a journal makes", async () => {
    const v = (
      await ctx.http().get(`${I}/valuation`).set(viewer.auth).expect(200)
    ).body;
    expect(v.total).toBe("1232.00");
    expect(
      v.items.find((i: { code: string }) => i.code === "BOLT-M8"),
    ).toMatchObject({
      onHand: "112",
      value: "1232.00",
      averageCost: "11.0000",
      belowReorder: false,
    });
    expect(
      v.accounts.find((a: { code: string }) => a.code === "1300"),
    ).toMatchObject({
      stockValue: "1232.00",
      ledgerBalance: "1232.00",
      difference: "0.00",
      agrees: true,
    });
    // A date before the issue: 150 units worth 1650.
    const past = (
      await ctx
        .http()
        .get(`${I}/valuation`)
        .query({ asOf: D2 })
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(past.items[0]).toMatchObject({ onHand: "150", value: "1650.00" });
    expect(past.agrees).toBe(true);
    await ctx
      .http()
      .post(`${org.base}/journals`)
      .set(owner.auth)
      .send({
        date: D4,
        memo: "Freight on stock",
        lines: [
          { accountId: org.acc["1300"], debit: "40.00" },
          { accountId: org.acc["1120"], credit: "40.00" },
        ],
        post: true,
      })
      .expect(201);
    const after = (
      await ctx.http().get(`${I}/valuation`).set(owner.auth).expect(200)
    ).body;
    expect(
      after.accounts.find((a: { code: string }) => a.code === "1300"),
    ).toMatchObject({
      ledgerBalance: "1272.00",
      difference: "40.00",
      agrees: false,
    });
    expect(after.agrees).toBe(false);
  });

  it("reverses the latest movement and puts the item back", async () => {
    const before = (
      await ctx.http().get(`${I}/items/${bolts}`).set(owner.auth).expect(200)
    ).body;
    const latest = before.movements.at(-1);
    expect(latest.canReverse).toBe(true);
    expect(
      before.movements.filter((m: { canReverse: boolean }) => m.canReverse),
    ).toHaveLength(1);
    const r = await ctx
      .http()
      .post(`${I}/items/${bolts}/reverse`)
      .set(owner.auth)
      .send({ date: T, reason: "Count was wrong" })
      .expect(200);
    expect(r.body).toMatchObject({ onHand: "115", value: "1265.00" });
    expect(r.body.movements.at(-1)).toMatchObject({
      reversed: true,
      reversedOn: T,
    });
    const rev = await journal(r.body.movements.at(-1).reversalEntryId);
    expect(lines(rev)).toEqual({
      [org.acc["1300"]]: "Dr 33.00",
      [org.acc["7300"]]: "Cr 33.00",
    });
    expect(r.body.movements.at(-2).canReverse).toBe(true);
  });

  it("values stock found on an empty item at the cost given, and archives only an empty item", async () => {
    const nuts = (
      await ctx
        .http()
        .post(`${I}/items`)
        .set(owner.auth)
        .send({
          code: "NUT-M8",
          name: "M8 nuts",
          unit: "pcs",
          inventoryAccountId: org.acc["1300"],
          cogsAccountId: org.acc["5000"],
          reorderLevel: "10",
        })
        .expect(201)
    ).body.id;
    const noCost = await move(nuts, {
      kind: "ADJUSTMENT",
      date: D4,
      quantity: "8",
      counterAccountId: org.acc["7300"],
    }).expect(422);
    expect(noCost.body.details.issues).toEqual([
      "Nothing is on hand to take a cost from: give the unit cost of the stock found",
    ]);
    const found = await move(nuts, {
      kind: "ADJUSTMENT",
      date: D4,
      quantity: "8",
      unitCost: "2.5",
      counterAccountId: org.acc["7300"],
    }).expect(201);
    expect(found.body.item).toMatchObject({
      onHand: "8",
      value: "20.00",
      belowReorder: true,
    });
    const list = (
      await ctx.http().get(`${I}/items`).set(owner.auth).expect(200)
    ).body;
    expect(list.totals).toMatchObject({ count: 2, belowReorder: 1 });
    const stuck = await ctx
      .http()
      .put(`${I}/items/${nuts}`)
      .set(owner.auth)
      .send({ status: "ARCHIVED" })
      .expect(422);
    expect(stuck.body.details.issues).toEqual([
      "Issue, write off or count out the stock on hand before archiving the item",
    ]);
    await move(nuts, { kind: "ISSUE", date: T, quantity: "8" }).expect(201);
    await ctx
      .http()
      .put(`${I}/items/${nuts}`)
      .set(owner.auth)
      .send({ status: "ARCHIVED", reorderLevel: null })
      .expect(200);
    expect(
      (
        await ctx.http().get(`${I}/items`).set(owner.auth).expect(200)
      ).body.items.map((i: { code: string }) => i.code),
    ).toEqual(["BOLT-M8"]);
    const archived = await move(nuts, {
      kind: "RECEIPT",
      date: T,
      quantity: "1",
      unitCost: "1",
      counterAccountId: org.acc["2100"],
    }).expect(422);
    expect(archived.body.error).toBe("ITEM_ARCHIVED");
  });

  it("records the changes in the audit trail", async () => {
    const audit = (
      await ctx
        .http()
        .get(`${org.base}/audit-events?entityType=stock_item&limit=100`)
        .set(owner.auth)
        .expect(200)
    ).body;
    const actions = ((audit.items ?? audit) as { action: string }[]).map(
      (e) => e.action,
    );
    expect(actions).toEqual(
      expect.arrayContaining([
        "stock_item.created",
        "stock_item.updated",
        "stock_movement.posted",
        "stock_movement.reversed",
      ]),
    );
  });

  it("lets a viewer read but not move or add stock, and hides it from other organisations", async () => {
    await ctx.http().get(`${I}/items/${bolts}`).set(viewer.auth).expect(200);
    await move(bolts, { kind: "ISSUE", date: T, quantity: "1" }, viewer).expect(
      403,
    );
    await ctx
      .http()
      .post(`${I}/items`)
      .set(viewer.auth)
      .send({
        code: "V-1",
        name: "V",
        unit: "pcs",
        inventoryAccountId: org.acc["1300"],
        cogsAccountId: org.acc["5000"],
      })
      .expect(403);
    const other = await createOrg(ctx, outsider, { name: "Other Traders" });
    await ctx
      .http()
      .get(`${other.base}/inventory/items/${bolts}`)
      .set(outsider.auth)
      .expect(404);
    await ctx.http().get(`${I}/items`).set(outsider.auth).expect(404);
    expect(
      (
        await ctx
          .http()
          .get(`${other.base}/inventory/items`)
          .set(outsider.auth)
          .expect(200)
      ).body.items,
    ).toEqual([]);
  });
});
