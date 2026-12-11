import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * FIFO and batch costing against the real API and database (INV-013, INV-010): issues FIFO from
 * the oldest receipt, batches issued at their own cost, landed costs and returns on layers,
 * reversal dropping out of the layers, method changes only when empty, valuation agreeing with
 * the ledger, and permissions.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const shift = (iso: string, days: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let I: string;
const get = async (id: string) =>
  (await ctx.http().get(`${I}/items/${id}`).set(owner.auth).expect(200)).body;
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
  Object.fromEntries(
    j.lines.map((l) => [
      l.accountId,
      Number(l.debit) ? `Dr ${l.debit}` : `Cr ${l.credit}`,
    ]),
  );
const move = (id: string, b: Record<string, unknown>) =>
  ctx
    .http()
    .post(`${I}/items/${id}/movements`)
    .set(owner.auth)
    .send({ date: T, ...b });
const newItem = async (code: string, costingMethod?: string) =>
  (
    await ctx
      .http()
      .post(`${I}/items`)
      .set(owner.auth)
      .send({
        code,
        name: `Item ${code}`,
        unit: "pcs",
        inventoryAccountId: org.acc["1300"],
        cogsAccountId: org.acc["5000"],
        ...(costingMethod ? { costingMethod } : {}),
      })
      .expect(201)
  ).body;

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Layers Owner");
  viewer = await registerUser(ctx, "Layers Viewer");
  org = await createOrg(ctx, owner, { name: "Layered Stock Traders" });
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

describe("FIFO costing", () => {
  it("issues from the oldest receipt first, across layers", async () => {
    const f = await newItem("FIFO-1", "FIFO");
    expect(f.costingMethod).toBe("FIFO");
    await move(f.id, {
      kind: "RECEIPT",
      date: shift(T, -6),
      quantity: "10",
      unitCost: "100",
      counterAccountId: org.acc["2100"],
    }).expect(201);
    await move(f.id, {
      kind: "RECEIPT",
      date: shift(T, -5),
      quantity: "10",
      unitCost: "130",
      counterAccountId: org.acc["2100"],
    }).expect(201);
    await move(f.id, {
      kind: "ISSUE",
      date: shift(T, -4),
      quantity: "12",
    }).expect(201);
    const i = await get(f.id);
    // 10 at 100 + 2 at 130 = 1,260 out; average costing would have taken 1,380.
    const issue = i.movements.at(-1);
    expect(issue).toMatchObject({
      kind: "ISSUE",
      quantity: "-12",
      value: "-1260.00",
      unitCost: "105.0000",
    });
    expect(
      issue.drawnFrom.map(
        (d: { number: string; quantity: string; value: string }) => [
          d.quantity,
          d.value,
        ],
      ),
    ).toEqual([
      ["10", "1000.00"],
      ["2", "260.00"],
    ]);
    expect(lines(await journal(issue.entryId))).toEqual({
      [org.acc["5000"]]: "Dr 1260.00",
      [org.acc["1300"]]: "Cr 1260.00",
    });
    expect(i).toMatchObject({
      onHand: "8",
      value: "1040.00",
      layersAgree: true,
    });
    expect(
      i.layers.map(
        (l: { quantity: string; value: string; unitCost: string }) => [
          l.quantity,
          l.value,
          l.unitCost,
        ],
      ),
    ).toEqual([["8", "1040.00", "130.0000"]]);
  });

  it("adds landed costs to the receipt's layer, keeping the part already sold out of stock", async () => {
    const f = await newItem("FIFO-LC", "FIFO");
    const r = (
      await move(f.id, {
        kind: "RECEIPT",
        date: shift(T, -6),
        quantity: "10",
        unitCost: "100",
        counterAccountId: org.acc["2100"],
      }).expect(201)
    ).body.movementId;
    await move(f.id, {
      kind: "RECEIPT",
      date: shift(T, -6),
      quantity: "10",
      unitCost: "200",
      counterAccountId: org.acc["2100"],
    }).expect(201);
    await move(f.id, {
      kind: "ISSUE",
      date: shift(T, -5),
      quantity: "6",
    }).expect(201);
    await ctx
      .http()
      .post(`${I}/landed-costs`)
      .set(owner.auth)
      .send({
        date: shift(T, -4),
        description: "Freight",
        amount: "500",
        basis: "VALUE",
        counterAccountId: org.acc["2100"],
        receiptIds: [r],
      })
      .expect(201);
    const i = await get(f.id);
    // 4 of the receipt's 10 are left: 200 stays in stock, 300 goes to cost of sales.
    expect(
      i.layers.map((l: { quantity: string; value: string }) => [
        l.quantity,
        l.value,
      ]),
    ).toEqual([
      ["4", "600.00"],
      ["10", "2000.00"],
    ]);
    expect(i).toMatchObject({ value: "2600.00", layersAgree: true });
    const out = (
      await move(f.id, {
        kind: "ISSUE",
        date: shift(T, -3),
        quantity: "5",
      }).expect(201)
    ).body;
    expect(out.item.movements.at(-1)).toMatchObject({ value: "-800.00" });
  });

  it("returns to the vendor from the receipt's own layer", async () => {
    const f = await newItem("FIFO-RET", "FIFO");
    const r1 = (
      await move(f.id, {
        kind: "RECEIPT",
        date: shift(T, -6),
        quantity: "5",
        unitCost: "100",
        counterAccountId: org.acc["2100"],
      }).expect(201)
    ).body.movementId;
    const r2 = (
      await move(f.id, {
        kind: "RECEIPT",
        date: shift(T, -5),
        quantity: "5",
        unitCost: "150",
        counterAccountId: org.acc["2100"],
      }).expect(201)
    ).body.movementId;
    const iss = (
      await move(f.id, {
        kind: "ISSUE",
        date: shift(T, -4),
        quantity: "4",
      }).expect(201)
    ).body.movementId;
    const ret = (b: Record<string, unknown>) =>
      ctx
        .http()
        .post(`${I}/items/${f.id}/returns`)
        .set(owner.auth)
        .send({ date: T, ...b });
    expect(
      (await ret({ kind: "VENDOR", movementId: r1, quantity: "2" }).expect(422))
        .body.details.issues,
    ).toEqual(["Only 1 left of that receipt; you cannot take out 2"]);
    await ret({ kind: "VENDOR", movementId: r2, quantity: "2" }).expect(201);
    let i = await get(f.id);
    expect(i.movements.at(-1)).toMatchObject({
      kind: "VENDOR_RETURN",
      value: "-300.00",
    });
    // A customer returns 3 of the 4 issued at 100: a new layer at 100.
    await ret({ kind: "CUSTOMER", movementId: iss, quantity: "3" }).expect(201);
    i = await get(f.id);
    expect(
      i.layers.map((l: { quantity: string; value: string }) => [
        l.quantity,
        l.value,
      ]),
    ).toEqual([
      ["1", "100.00"],
      ["3", "450.00"],
      ["3", "300.00"],
    ]);
    expect(i).toMatchObject({
      onHand: "7",
      value: "850.00",
      layersAgree: true,
    });
  });

  it("drops a reversed movement out of the layers", async () => {
    const f = await newItem("FIFO-REV", "FIFO");
    await move(f.id, {
      kind: "RECEIPT",
      date: shift(T, -3),
      quantity: "4",
      unitCost: "50",
      counterAccountId: org.acc["2100"],
    }).expect(201);
    await move(f.id, {
      kind: "ISSUE",
      date: shift(T, -2),
      quantity: "3",
    }).expect(201);
    await ctx
      .http()
      .post(`${I}/items/${f.id}/reverse`)
      .set(owner.auth)
      .send({ date: T, reason: "Wrong item" })
      .expect(200);
    const i = await get(f.id);
    expect(i).toMatchObject({
      onHand: "4",
      value: "200.00",
      layersAgree: true,
    });
    expect(i.layers.map((l: { quantity: string }) => l.quantity)).toEqual([
      "4",
    ]);
  });
});

describe("batch costing", () => {
  it("needs a batch on receipts and issues, and issues each batch at its own cost", async () => {
    const b = await newItem("LOT-1", "BATCH");
    expect(
      (
        await move(b.id, {
          kind: "RECEIPT",
          quantity: "5",
          unitCost: "10",
          counterAccountId: org.acc["2100"],
        }).expect(422)
      ).body.details.issues,
    ).toEqual(["Give the batch (lot) number"]);
    await move(b.id, {
      kind: "RECEIPT",
      date: shift(T, -2),
      quantity: "5",
      unitCost: "10",
      counterAccountId: org.acc["2100"],
      batch: "A-01",
    }).expect(201);
    await move(b.id, {
      kind: "RECEIPT",
      date: shift(T, -2),
      quantity: "5",
      unitCost: "14",
      counterAccountId: org.acc["2100"],
      batch: "B-02",
    }).expect(201);
    expect(
      (
        await move(b.id, {
          kind: "ISSUE",
          quantity: "6",
          batch: "A-01",
        }).expect(422)
      ).body.details.issues,
    ).toEqual(["Only 5 left in batch A-01; you cannot take out 6"]);
    await move(b.id, { kind: "ISSUE", quantity: "2", batch: "B-02" }).expect(
      201,
    );
    const i = await get(b.id);
    expect(i.movements.at(-1)).toMatchObject({
      batch: "B-02",
      value: "-28.00",
    });
    expect(i.batches).toEqual([
      { batch: "A-01", quantity: "5", value: "50.00", unitCost: "10.0000" },
      { batch: "B-02", quantity: "3", value: "42.00", unitCost: "14.0000" },
    ]);
    // Writing off a batch, and a count that finds more of one.
    await move(b.id, {
      kind: "WRITE_OFF",
      quantity: "5",
      batch: "A-01",
      counterAccountId: org.acc["5000"],
    }).expect(201);
    expect(
      (await get(b.id)).batches.map((x: { batch: string }) => x.batch),
    ).toEqual(["B-02"]);
    const v = (
      await ctx.http().get(`${I}/valuation`).set(viewer.auth).expect(200)
    ).body;
    expect(v.agrees).toBe(true);
  });

  it("keeps batches off average items and changes the method only when empty", async () => {
    const a = await newItem("AVG-1");
    expect(a.costingMethod).toBe("AVERAGE");
    await move(a.id, {
      kind: "RECEIPT",
      quantity: "2",
      unitCost: "10",
      counterAccountId: org.acc["2100"],
    }).expect(201);
    expect(
      (
        await move(a.id, { kind: "ISSUE", quantity: "1", batch: "X" }).expect(
          422,
        )
      ).body.details.issues,
    ).toEqual([
      "This item is costed at average cost; batches are kept only for batch-costed items",
    ]);
    const patch = (b: Record<string, unknown>, user = owner) =>
      ctx.http().put(`${I}/items/${a.id}`).set(user.auth).send(b);
    await patch({ costingMethod: "FIFO" }, viewer).expect(403);
    expect(
      (await patch({ costingMethod: "FIFO" }).expect(422)).body.details.issues,
    ).toEqual([
      "Change the costing method only while nothing is on hand: issue or count out the stock first",
    ]);
    await move(a.id, { kind: "ISSUE", quantity: "2" }).expect(201);
    expect(
      (await patch({ costingMethod: "FIFO" }).expect(200)).body,
    ).toMatchObject({ costingMethod: "FIFO", layers: [] });
    await move(a.id, {
      kind: "RECEIPT",
      quantity: "3",
      unitCost: "20",
      counterAccountId: org.acc["2100"],
    }).expect(201);
    expect(
      (await get(a.id)).layers.map((l: { quantity: string; value: string }) => [
        l.quantity,
        l.value,
      ]),
    ).toEqual([["3", "60.00"]]);
  });
});
