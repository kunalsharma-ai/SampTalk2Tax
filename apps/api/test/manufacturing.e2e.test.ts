import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Manufacturing against the real API and database (INV-014/015/016): bills of materials with
 * scrap and conversion costs, versions, production orders issuing materials to work in progress,
 * absorbing labour and overhead, finishing goods at the cost built up (partial and final),
 * closing with a variance, standard-costed finished goods, the valuation including work in
 * progress, and the checks and permissions.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let I: string;
let M: string;
let wip: string;
let fg: string;
let pv: string;
const ids: Record<string, string> = {};

const journal = async (id: string) =>
  (
    await ctx
      .http()
      .get(`${org.base}/journals/${id}`)
      .set(owner.auth)
      .expect(200)
  ).body;
const lines = (j: {
  lines: { accountId: string; debit: string; credit: string }[];
}) =>
  j.lines.map((l) => [
    l.accountId,
    Number(l.debit)
      ? `Dr ${Number(l.debit).toFixed(2)}`
      : `Cr ${Number(l.credit).toFixed(2)}`,
  ]);
const account = (b: Record<string, unknown>) =>
  ctx.http().post(`${org.base}/accounts`).set(owner.auth).send(b).expect(201);
const item = async (code: string, extra: Record<string, unknown> = {}) =>
  (
    await ctx
      .http()
      .post(`${I}/items`)
      .set(owner.auth)
      .send({
        code,
        name: code,
        unit: "pcs",
        inventoryAccountId: org.acc["1300"],
        cogsAccountId: org.acc["5000"],
        ...extra,
      })
      .expect(201)
  ).body.id as string;
const receive = (id: string, quantity: string, unitCost: string) =>
  ctx
    .http()
    .post(`${I}/items/${id}/movements`)
    .set(owner.auth)
    .send({
      kind: "RECEIPT",
      date: T,
      quantity,
      unitCost,
      counterAccountId: org.acc["2100"],
    })
    .expect(201);
const post = (path: string, body: Record<string, unknown> = {}, as = owner) =>
  ctx.http().post(`${M}${path}`).set(as.auth).send(body);
const order = async (bomId: string, quantity: string) =>
  (
    await post("/orders", {
      bomId,
      quantity,
      startDate: T,
      wipAccountId: wip,
      varianceAccountId: pv,
    }).expect(201)
  ).body as { id: string; number: string };
const movementEntry = async (itemId: string, movementId: string) =>
  (
    await ctx.http().get(`${I}/items/${itemId}`).set(owner.auth).expect(200)
  ).body.movements.find((m: { id: string }) => m.id === movementId)
    .entryId as string;

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Factory Owner");
  viewer = await registerUser(ctx, "Factory Viewer");
  org = await createOrg(ctx, owner, { name: "Table Works" });
  I = `${org.base}/inventory`;
  M = `${org.base}/manufacturing`;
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
  wip = (
    await account({
      code: "1320",
      name: "Work in Progress",
      type: "ASSET",
      subtype: "INVENTORY",
    })
  ).body.id;
  fg = (
    await account({
      code: "1330",
      name: "Finished Goods",
      type: "ASSET",
      subtype: "INVENTORY",
    })
  ).body.id;
  pv = (
    await account({
      code: "5150",
      name: "Production Variance",
      type: "EXPENSE",
      subtype: "COST_OF_SALES",
    })
  ).body.id;
  ids.wood = await item("WOOD");
  ids.screws = await item("SCREWS");
  ids.table = await item("TABLE", { inventoryAccountId: fg });
  await receive(ids.wood, "100", "12.5");
  await receive(ids.screws, "500", "0.4");
});
afterAll(async () => {
  await ctx?.app.close();
});

const bomBody = () => ({
  itemId: ids.table,
  outputQuantity: "10",
  components: [
    { itemId: ids.wood, quantity: "20", scrapPercent: "5" },
    { itemId: ids.screws, quantity: "80" },
  ],
  conversion: [
    { label: "Labour", accountId: org.acc["6100"], amount: "500" },
    { label: "Overhead", accountId: org.acc["6300"], amount: "250" },
  ],
});

describe("bills of materials", () => {
  it("checks a bill in plain words", async () => {
    const r = await post("/boms", {
      itemId: ids.table,
      outputQuantity: "0",
      components: [{ itemId: ids.table, quantity: "1" }],
      conversion: [
        { label: "Labour", accountId: org.acc["1120"], amount: "10" },
      ],
    }).expect(422);
    expect(r.body.details.issues).toEqual([
      "Say how many units one batch makes, such as 100",
      "Component 1: an item cannot be made from itself",
      "Conversion cost 1: absorb it from an expense account (such as wages or factory overhead) or a payable",
    ]);
    await post("/boms", bomBody(), viewer).expect(403);
  });

  it("rolls up the cost of a batch and keeps versions", async () => {
    const first = (
      await post("/boms", { ...bomBody(), conversion: [] }).expect(201)
    ).body;
    const second = (await post("/boms", bomBody()).expect(201)).body;
    expect([first.version, second.version]).toEqual([1, 2]);
    ids.bom = second.id;
    const b = (
      await ctx
        .http()
        .get(`${M}/boms/${second.id}`)
        .set(viewer.auth)
        .expect(200)
    ).body;
    expect(b.rollup).toEqual({
      material: "294.50",
      conversion: "750.00",
      total: "1044.50",
      unitCost: "104.4500",
      complete: true,
      missingCosts: [],
    });
    expect(b.components.map((c: { required: string }) => c.required)).toEqual([
      "21",
      "80",
    ]);
    expect(
      b.versions.map((v: { version: number; status: string }) => [
        v.version,
        v.status,
      ]),
    ).toEqual([
      [2, "ACTIVE"],
      [1, "SUPERSEDED"],
    ]);
    const list = (await ctx.http().get(`${M}/boms`).set(owner.auth).expect(200))
      .body.boms;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      version: 2,
      unitCost: "104.4500",
      item: { code: "TABLE" },
    });
    const scaled = (
      await ctx
        .http()
        .get(`${M}/boms/${second.id}?quantity=25`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(scaled.rollup.total).toBe("2611.25");
    expect(
      (
        await post("/orders", {
          bomId: first.id,
          quantity: "5",
          startDate: T,
          wipAccountId: wip,
          varianceAccountId: pv,
        }).expect(422)
      ).body.details.issues,
    ).toEqual([
      "This bill of materials has been replaced or archived; use the item's current bill",
    ]);
  });
});

describe("production orders", () => {
  it("checks the accounts of a new order", async () => {
    const r = await post("/orders", {
      bomId: ids.bom,
      quantity: "0",
      startDate: T,
      wipAccountId: fg,
      varianceAccountId: org.acc["1300"],
    }).expect(422);
    expect(r.body.details.issues).toEqual([
      "Give the quantity to make, above zero",
      "Work in progress needs its own account, not the finished item's inventory account",
      "Choose the expense account production variances go to",
    ]);
  });

  it("builds up work in progress and finishes goods at the cost built up", async () => {
    const o = await order(ids.bom, "10");
    expect(o.number).toMatch(/^MO-\d{6}$/);
    expect(
      (
        await post(`/orders/${o.id}/finish`, { date: T, quantity: "4" }).expect(
          422,
        )
      ).body.details.issues,
    ).toEqual(["Issue materials to the order before finishing goods"]);
    let r = (await post(`/orders/${o.id}/issue`, { date: T }).expect(200)).body;
    expect(
      r.materials.map((m: { issued: string; toIssue: string }) => [
        m.issued,
        m.toIssue,
      ]),
    ).toEqual([
      ["21", "0"],
      ["80", "0"],
    ]);
    expect(r.position.material).toBe("294.50");
    const issue = r.events[0];
    expect(
      lines(await journal(await movementEntry(ids.wood, issue.movementId))),
    ).toEqual([
      [wip, "Dr 262.50"],
      [org.acc["1300"], "Cr 262.50"],
    ]);
    // Nothing more planned: extra materials must be listed.
    expect(
      (await post(`/orders/${o.id}/issue`, { date: T }).expect(422)).body.error,
    ).toBe("NOTHING_TO_ISSUE");
    r = (
      await post(`/orders/${o.id}/issue`, {
        date: T,
        lines: [{ itemId: ids.screws, quantity: "10" }],
      }).expect(200)
    ).body;
    expect(r.position.material).toBe("298.50");
    expect(
      (
        await post(`/orders/${o.id}/issue`, {
          date: T,
          lines: [{ itemId: ids.table, quantity: "1" }],
        }).expect(422)
      ).body.details.issues,
    ).toEqual(["Line 1: that item is not in the bill of materials"]);
    r = (await post(`/orders/${o.id}/conversion`, { date: T }).expect(200))
      .body;
    expect(r.position.conversion).toBe("750.00");
    expect(r.position.balance).toBe("1048.50");
    expect(r.conversionAppliedFor).toBe("10");
    r = (
      await post(`/orders/${o.id}/finish`, { date: T, quantity: "4" }).expect(
        200,
      )
    ).body;
    expect(r.position).toMatchObject({
      completedQuantity: "4",
      completedValue: "419.40",
      balance: "629.10",
    });
    expect(r.status).toBe("OPEN");
    // Screws: 10 more used than the bill allows for 4 tables (32 allowed, 90 issued).
    expect(r.materials[1].usage).toEqual({
      allowed: "32",
      quantity: "58",
      value: "23.20",
    });
    expect(
      (
        await post(`/orders/${o.id}/finish`, { date: T, quantity: "7" }).expect(
          422,
        )
      ).body.details.issues[0],
    ).toMatch(/Only 6 more are planned/);
    r = (
      await post(`/orders/${o.id}/finish`, {
        date: T,
        quantity: "6",
        final: true,
      }).expect(200)
    ).body;
    expect(r.status).toBe("COMPLETED");
    expect(r.position).toMatchObject({
      completedQuantity: "10",
      completedValue: "1048.50",
      balance: "0.00",
      unitCost: "104.8500",
    });
    expect(r.materials[1].usage).toEqual({
      allowed: "80",
      quantity: "10",
      value: "4.00",
    });
    const fin = r.events.at(-1);
    expect(
      lines(await journal(await movementEntry(ids.table, fin.movementId))),
    ).toEqual([
      [fg, "Dr 629.10"],
      [wip, "Cr 629.10"],
    ]);
    const t = (
      await ctx
        .http()
        .get(`${I}/items/${ids.table}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect([t.onHand, t.value]).toEqual(["10", "1048.50"]);
    // Production movements are corrected on the order, not reversed on the item.
    expect(
      (
        await ctx
          .http()
          .post(`${I}/items/${ids.table}/reverse`)
          .set(owner.auth)
          .send({ date: T, reason: "oops" })
          .expect(422)
      ).body.error,
    ).toBe("PRODUCTION_MOVEMENT");
    expect(
      (await post(`/orders/${o.id}/conversion`, { date: T }).expect(422)).body
        .error,
    ).toBe("ORDER_NOT_OPEN");
    const v = (
      await ctx.http().get(`${I}/valuation`).set(owner.auth).expect(200)
    ).body;
    expect(
      v.accounts.find((a: { accountId: string }) => a.accountId === wip),
    ).toMatchObject({
      workInProgress: "0.00",
      ledgerBalance: "0.00",
      agrees: true,
    });
  });

  it("closes an unfinished order, sending what is left to the variance account", async () => {
    const o = await order(ids.bom, "5");
    await post(`/orders/${o.id}/issue`, { date: T }).expect(200);
    let v = (await ctx.http().get(`${I}/valuation`).set(owner.auth).expect(200))
      .body;
    const w = v.accounts.find(
      (a: { accountId: string }) => a.accountId === wip,
    );
    expect(w).toMatchObject({
      workInProgress: "147.25",
      ledgerBalance: "147.25",
      agrees: true,
    });
    expect(v.workInProgress).toBe("147.25");
    const list = (
      await ctx
        .http()
        .get(`${M}/orders?status=OPEN`)
        .set(viewer.auth)
        .expect(200)
    ).body;
    expect(list.inProgress).toBe("147.25");
    expect(list.orders.map((x: { number: string }) => x.number)).toEqual([
      o.number,
    ]);
    await post(
      `/orders/${o.id}/close`,
      { date: T, reason: "Line stopped" },
      viewer,
    ).expect(403);
    expect(
      (
        await post(`/orders/${o.id}/close`, { date: T, reason: " " }).expect(
          400,
        )
      ).body,
    ).toBeTruthy();
    const r = (
      await post(`/orders/${o.id}/close`, {
        date: T,
        reason: "Line stopped",
      }).expect(200)
    ).body;
    expect(r.status).toBe("CLOSED");
    expect(r.position).toMatchObject({
      closedVariance: "147.25",
      balance: "0.00",
    });
    v = (await ctx.http().get(`${I}/valuation`).set(owner.auth).expect(200))
      .body;
    expect(
      v.accounts.find((a: { accountId: string }) => a.accountId === wip),
    ).toMatchObject({
      workInProgress: "0.00",
      ledgerBalance: "0.00",
      agrees: true,
    });
    const c = await order(ids.bom, "1");
    expect((await post(`/orders/${c.id}/cancel`).expect(200)).body.status).toBe(
      "CANCELLED",
    );
    expect((await post(`/orders/${o.id}/cancel`).expect(422)).body.error).toBe(
      "CANNOT_CANCEL",
    );
  });

  it("brings standard-costed goods in at standard with the difference as a variance", async () => {
    const stdItem = await item("STOOL", {
      inventoryAccountId: fg,
      costingMethod: "STANDARD",
      standardCost: "45",
      varianceAccountId: pv,
    });
    const b = (
      await post("/boms", {
        itemId: stdItem,
        outputQuantity: "1",
        components: [{ itemId: ids.wood, quantity: "4" }],
        conversion: [],
      }).expect(201)
    ).body;
    const o = await order(b.id, "2");
    await post(`/orders/${o.id}/issue`, { date: T }).expect(200);
    const r = (
      await post(`/orders/${o.id}/finish`, {
        date: T,
        quantity: "2",
        final: true,
      }).expect(200)
    ).body;
    expect(r.position.completedValue).toBe("100.00");
    const s = (
      await ctx.http().get(`${I}/items/${stdItem}`).set(owner.auth).expect(200)
    ).body;
    expect([s.onHand, s.value]).toEqual(["2", "90.00"]);
    const j = await journal(
      await movementEntry(stdItem, r.events.at(-1).movementId),
    );
    expect(lines(j)).toEqual([
      [fg, "Dr 90.00"],
      [pv, "Dr 10.00"],
      [wip, "Cr 100.00"],
    ]);
  });
});
