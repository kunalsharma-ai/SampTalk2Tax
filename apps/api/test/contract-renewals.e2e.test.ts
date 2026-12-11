import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Vendor contract renewals and renewal alerts (PROC-015, PROC-030) against the real API and
 * database: which contracts are due or lapsed, renewing with a price change (a new contract from the
 * day after), recording not renewing, refusals, alerts raised and cleared, permissions, isolation.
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
let C: string;
const k: Record<string, string> = {};
const ids: Record<string, string> = {};

type Alert = {
  rule: string;
  severity: string;
  title: string;
  evidence: { links: { path?: string }[] };
};
const alerts = async () => {
  await ctx.http().post(`${org.base}/alerts/scan`).set(owner.auth).expect(200);
  return (
    (
      await ctx
        .http()
        .get(`${org.base}/alerts`)
        .query({ status: "ACTIVE" })
        .set(owner.auth)
        .expect(200)
    ).body.alerts as Alert[]
  ).filter((a) => a.rule === "CONTRACT_RENEWAL");
};

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Renewal Owner");
  viewer = await registerUser(ctx, "Renewal Viewer");
  outsider = await registerUser(ctx, "Renewal Outsider");
  org = await createOrg(ctx, owner, { name: "Renewals Test Pvt Ltd" });
  C = `${org.base}/purchases/vendor-contracts`;
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  for (const name of [
    "Asha Steel",
    "Bharat Freight",
    "Chitra Paper",
    "Dev Cleaning",
  ])
    k[name] = (
      await ctx
        .http()
        .post(`${org.base}/contacts`)
        .set(owner.auth)
        .send({ name, isVendor: true })
        .expect(201)
    ).body.id;
  const contract = (
    vendor: string,
    title: string,
    start: number,
    end: number,
    prices: {
      hsnCode?: string;
      description?: string;
      unitPrice: string;
    }[] = [],
  ) =>
    ctx
      .http()
      .post(C)
      .set(owner.auth)
      .send({
        contactId: k[vendor],
        title,
        startDate: addDays(T, start),
        endDate: addDays(T, end),
        paymentTermsDays: 30,
        prices,
      })
      .expect(201)
      .then((r) => r.body.id as string);
  ids.due = await contract("Asha Steel", "Steel supply", -300, 20, [
    { hsnCode: "7208", description: "Steel sheet 2mm", unitPrice: "50" },
    { description: "Delivery charge", unitPrice: "1200" },
  ]);
  ids.lapsed = await contract("Bharat Freight", "Freight", -200, -10);
  ids.later = await contract("Chitra Paper", "Paper", -10, 200);
  ids.ended = await contract("Dev Cleaning", "Cleaning", -100, 30);
  await ctx
    .http()
    .post(`${C}/${ids.ended}/terminate`)
    .set(owner.auth)
    .send({ reason: "Moved offices", date: T })
    .expect(200);
}, 120_000);
afterAll(async () => {
  await ctx?.app.close();
});

describe("vendor contract renewals (PROC-015, PROC-030)", () => {
  it("lists contracts due for renewal and those that lapsed, lapsed first", async () => {
    const r = (
      await ctx.http().get(`${C}/renewals`).set(viewer.auth).expect(200)
    ).body;
    expect(r.summary).toEqual({ due: 1, lapsed: 1, decided: 0 });
    expect(r.items.map((i: { id: string }) => i.id)).toEqual([
      ids.lapsed,
      ids.due,
    ]);
    expect(r.items[0]).toMatchObject({
      reference: "VC-002",
      vendor: { name: "Bharat Freight" },
      renewal: { state: "LAPSED", daysLeft: -10 },
    });
    expect(r.items[1]).toMatchObject({
      reference: "VC-001",
      prices: 2,
      renewal: {
        state: "DUE",
        daysLeft: 20,
        dueFrom: addDays(T, -40),
        renewsFrom: addDays(T, 21),
      },
    });
  });

  it("raises a warning for a contract ending soon and a critical alert for one that lapsed", async () => {
    await ctx
      .http()
      .put(`${org.base}/alert-rules/CONTRACT_RENEWAL`)
      .set(owner.auth)
      .send({ enabled: true, params: { days: "60" } })
      .expect(200);
    const found = await alerts();
    expect(found.map((a) => [a.severity, a.title]).sort()).toEqual([
      [
        "CRITICAL",
        "Contract ended without renewal: VC-002 with Bharat Freight",
      ],
      ["WARNING", "Contract ends in 20 days: VC-001 with Asha Steel"],
    ]);
    expect(
      found
        .find((a) => a.severity === "WARNING")!
        .evidence.links.map((l) => l.path),
    ).toEqual([
      "/purchases/vendor-contracts/renewals",
      `/purchases/vendor-contracts/${ids.due}`,
    ]);
  });

  it("renews with the prices changed: a new contract from the day after, linked both ways", async () => {
    await ctx
      .http()
      .post(`${C}/${ids.due}/renew`)
      .set(viewer.auth)
      .send({ endDate: addDays(T, 385) })
      .expect(403);
    const bad = (
      await ctx
        .http()
        .post(`${C}/${ids.due}/renew`)
        .set(owner.auth)
        .send({ endDate: addDays(T, 20), changePercent: "5%" })
        .expect(422)
    ).body;
    expect(bad.details.issues).toEqual([
      `The renewal starts on ${addDays(T, 21)}; it must end on or after that`,
      "Give the price change as a percentage such as 5 or -2.5",
    ]);
    const renewed = (
      await ctx
        .http()
        .post(`${C}/${ids.due}/renew`)
        .set(owner.auth)
        .send({
          endDate: addDays(T, 385),
          changePercent: "5",
          paymentTermsDays: 45,
        })
        .expect(201)
    ).body;
    expect(renewed).toMatchObject({
      reference: "VC-005",
      title: "Steel supply",
      startDate: addDays(T, 21),
      endDate: addDays(T, 385),
      paymentTermsDays: 45,
      state: "NOT_STARTED",
      renewal: { renews: { id: ids.due, reference: "VC-001" } },
    });
    expect(
      renewed.prices.map(
        (p: { label: string; hsnCode: string | null; unitPrice: string }) => [
          p.label,
          p.hsnCode,
          p.unitPrice,
        ],
      ),
    ).toEqual([
      ["Steel sheet 2mm", "7208", "52.5"],
      ["Delivery charge", null, "1260"],
    ]);
    const old = (
      await ctx.http().get(`${C}/${ids.due}`).set(owner.auth).expect(200)
    ).body;
    expect(old.renewal).toMatchObject({
      state: "RENEWED",
      renewedBy: { reference: "VC-005", startDate: addDays(T, 21) },
    });
    expect(
      (
        await ctx
          .http()
          .post(`${C}/${ids.due}/renew`)
          .set(owner.auth)
          .send({ endDate: addDays(T, 500) })
          .expect(422)
      ).body.message,
    ).toBe("Already renewed by VC-005");
    const audit = (
      await ctx
        .http()
        .get(`${org.base}/audit-events?entityType=vendor_contract&limit=100`)
        .set(owner.auth)
        .expect(200)
    ).body;
    const ev = (audit.items ?? audit).find(
      (e: { action: string }) => e.action === "vendor_contract.renewed",
    );
    expect(ev.data).toMatchObject({
      reference: "VC-001",
      renewedBy: "VC-005",
      changePercent: "5",
      prices: [
        { item: "Steel sheet 2mm", from: "50", to: "52.5" },
        { item: "Delivery charge", from: "1200", to: "1260" },
      ],
    });
  });

  it("records not renewing, which settles a lapsed contract; terminated contracts are neither", async () => {
    await ctx
      .http()
      .post(`${C}/${ids.lapsed}/not-renewing`)
      .set(owner.auth)
      .send({ reason: "" })
      .expect(400);
    const r = (
      await ctx
        .http()
        .post(`${C}/${ids.lapsed}/not-renewing`)
        .set(owner.auth)
        .send({ reason: "Moved freight in-house" })
        .expect(200)
    ).body;
    expect(r.renewal).toMatchObject({
      state: "NOT_RENEWING",
      decision: { decision: "NOT_RENEWING", reason: "Moved freight in-house" },
    });
    await ctx
      .http()
      .post(`${C}/${ids.lapsed}/not-renewing`)
      .set(owner.auth)
      .send({ reason: "Again" })
      .expect(409);
    await ctx
      .http()
      .post(`${C}/${ids.due}/not-renewing`)
      .set(owner.auth)
      .send({ reason: "Too late" })
      .expect(409);
    await ctx
      .http()
      .post(`${C}/${ids.ended}/not-renewing`)
      .set(owner.auth)
      .send({ reason: "Terminated" })
      .expect(409);
    await ctx
      .http()
      .post(`${C}/${ids.ended}/renew`)
      .set(owner.auth)
      .send({ endDate: addDays(T, 400) })
      .expect(422);
    const list = (
      await ctx.http().get(`${C}/renewals`).set(owner.auth).expect(200)
    ).body;
    expect(list.summary).toEqual({ due: 0, lapsed: 0, decided: 1 });
    expect(
      list.items.map((i: { reference: string; renewal: { state: string } }) => [
        i.reference,
        i.renewal.state,
      ]),
    ).toEqual([["VC-001", "RENEWED"]]);
    expect(await alerts()).toEqual([]);
  });

  it("keeps organisations apart", async () => {
    await ctx.http().get(`${C}/renewals`).set(outsider.auth).expect(404);
    const other = await createOrg(ctx, outsider, { name: "Other Renewals Co" });
    expect(
      (
        await ctx
          .http()
          .get(`${other.base}/purchases/vendor-contracts/renewals`)
          .set(outsider.auth)
          .expect(200)
      ).body.items,
    ).toEqual([]);
    await ctx
      .http()
      .post(`${other.base}/purchases/vendor-contracts/${ids.later}/renew`)
      .set(outsider.auth)
      .send({ endDate: addDays(T, 400) })
      .expect(404);
  });
});
