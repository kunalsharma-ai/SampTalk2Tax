import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Job, service, project and contract costing against the real API and database (INV-017 to
 * INV-020): budgets by category against costs posted to the project (journals and stock issued
 * to the job), overruns and margin, cost per unit of service, contract revenue by stage of
 * completion through the contract asset and liability, and the checks and permissions.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let J: string;
const project: Record<string, string> = {};
let unbilled: string;

const journal = (lines: Record<string, unknown>[]) =>
  ctx
    .http()
    .post(`${org.base}/journals`)
    .set(owner.auth)
    .send({ date: T, memo: "Job cost", post: true, lines })
    .expect(201);
/** Dr expense, Cr bank, tagged with the project. */
const cost = (projectId: string, code: string, amount: string) =>
  journal([
    { accountId: org.acc[code], debit: amount, projectId },
    { accountId: org.acc["1120"], credit: amount },
  ]);
/** Dr bank, Cr sales revenue: the customer billed and paid, tagged with the project. */
const bill = (projectId: string, amount: string) =>
  journal([
    { accountId: org.acc["1120"], debit: amount },
    { accountId: org.acc["4100"], credit: amount, projectId },
  ]);
const sheet = async (id: string) =>
  (await ctx.http().get(`${J}/sheets/${id}`).set(owner.auth).expect(200)).body;

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Jobs Owner");
  viewer = await registerUser(ctx, "Jobs Viewer");
  org = await createOrg(ctx, owner, { name: "Job Shop" });
  J = `${org.base}/job-costing`;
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
  for (const [code, name] of [
    ["JOB1", "Kitchen refit"],
    ["SRV1", "Field survey"],
    ["CON1", "Office fit-out"],
    ["OLD", "Old job"],
  ])
    project[code] = (
      await ctx
        .http()
        .post(`${org.base}/dimensions`)
        .set(owner.auth)
        .send({ type: "PROJECT", code, name })
        .expect(201)
    ).body.id;
  unbilled = (
    await ctx
      .http()
      .post(`${org.base}/accounts`)
      .set(owner.auth)
      .send({
        code: "1210",
        name: "Contract Assets",
        type: "ASSET",
        subtype: "ACCOUNTS_RECEIVABLE",
      })
      .expect(201)
  ).body.id;
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("job costing", () => {
  it("sets costs posted to the job against its budget, stock issued to the job included", async () => {
    const created = (
      await ctx
        .http()
        .post(`${J}/sheets`)
        .set(owner.auth)
        .send({
          projectId: project.JOB1,
          kind: "JOB",
          budget: {
            MATERIALS: "5000",
            LABOUR: "2500",
            SUBCONTRACT: "2000",
            OVERHEAD: "400",
          },
          categoryAccounts: [
            { accountId: org.acc["6600"], category: "SUBCONTRACT" },
          ],
        })
        .expect(201)
    ).body;
    await cost(project.JOB1, "6100", "3000");
    await cost(project.JOB1, "6600", "1500");
    await cost(project.JOB1, "6200", "500");
    await cost(project.SRV1, "6100", "999"); // another project: not counted
    // Stock issued to the job: Dr cost of sales (tagged), Cr inventory.
    const I = `${org.base}/inventory`;
    const item = (
      await ctx
        .http()
        .post(`${I}/items`)
        .set(owner.auth)
        .send({
          code: "TILE",
          name: "Floor tile",
          unit: "box",
          inventoryAccountId: org.acc["1300"],
          cogsAccountId: org.acc["5000"],
        })
        .expect(201)
    ).body.id;
    await ctx
      .http()
      .post(`${I}/items/${item}/movements`)
      .set(owner.auth)
      .send({
        kind: "RECEIPT",
        date: T,
        quantity: "100",
        unitCost: "40",
        counterAccountId: org.acc["2100"],
      })
      .expect(201);
    await ctx
      .http()
      .post(`${I}/items/${item}/movements`)
      .set(owner.auth)
      .send({
        kind: "ISSUE",
        date: T,
        quantity: "100",
        projectId: project.JOB1,
      })
      .expect(201);
    expect(
      (
        await ctx
          .http()
          .post(`${I}/items/${item}/movements`)
          .set(owner.auth)
          .send({
            kind: "RECEIPT",
            date: T,
            quantity: "1",
            unitCost: "1",
            counterAccountId: org.acc["2100"],
            projectId: project.JOB1,
          })
          .expect(422)
      ).body.details.issues,
    ).toEqual([
      "Only issues and write-offs can be charged to a job or project",
    ]);
    await bill(project.JOB1, "12000");

    const s = await sheet(created.id);
    expect(
      s.categories.map(
        (c: {
          category: string;
          actual: string;
          remaining: string;
          over: boolean;
        }) => [c.category, c.actual, c.remaining, c.over],
      ),
    ).toEqual([
      ["MATERIALS", "4000.00", "1000.00", false],
      ["LABOUR", "3000.00", "-500.00", true],
      ["SUBCONTRACT", "1500.00", "500.00", false],
      ["OVERHEAD", "500.00", "-100.00", true],
      ["OTHER", "0.00", "0.00", false],
    ]);
    expect(s.totals).toEqual({
      budget: "9900.00",
      cost: "9000.00",
      revenue: "12000.00",
      margin: "3000.00",
      marginPercent: "25.0",
    });
    expect(s.overruns).toEqual(["LABOUR", "OVERHEAD"]);
    expect(s.stockIssued).toEqual([
      expect.objectContaining({
        quantity: "100",
        value: "4000.00",
        item: expect.objectContaining({ code: "TILE" }),
      }),
    ]);
    const list = (
      await ctx.http().get(`${J}/sheets`).set(viewer.auth).expect(200)
    ).body;
    expect(list.sheets[0]).toMatchObject({
      kind: "JOB",
      project: { code: "JOB1" },
      cost: "9000.00",
      margin: "3000.00",
    });
    expect(list.projectsWithout.map((p: { code: string }) => p.code)).toEqual([
      "CON1",
      "OLD",
      "SRV1",
    ]);
  });

  it("checks a sheet and its permissions", async () => {
    expect(
      (
        await ctx
          .http()
          .post(`${J}/sheets`)
          .set(owner.auth)
          .send({
            projectId: project.JOB1,
            kind: "SERVICE",
            budget: { LABOUR: "abc" },
            categoryAccounts: [
              { accountId: org.acc["1120"], category: "LABOUR" },
            ],
          })
          .expect(422)
      ).body.details.issues,
    ).toEqual([
      "The labour budget must be an amount like 25000",
      "Name the unit of service, such as hour or interview",
      "Only expense accounts can be put in a cost category",
    ]);
    expect(
      (
        await ctx
          .http()
          .post(`${J}/sheets`)
          .set(owner.auth)
          .send({ projectId: project.JOB1, kind: "JOB" })
          .expect(422)
      ).body.details.issues,
    ).toEqual(["JOB1 already has a cost sheet"]);
    await ctx
      .http()
      .post(`${J}/sheets`)
      .set(viewer.auth)
      .send({ projectId: project.OLD, kind: "JOB" })
      .expect(403);
  });
});

describe("service costing", () => {
  it("gives the cost per unit delivered against the budgeted unit cost", async () => {
    const id = (
      await ctx
        .http()
        .post(`${J}/sheets`)
        .set(owner.auth)
        .send({
          projectId: project.SRV1,
          kind: "SERVICE",
          serviceUnit: "interview",
          plannedUnits: "50",
          budget: { LABOUR: "1000" },
        })
        .expect(201)
    ).body.id;
    await ctx
      .http()
      .post(`${J}/sheets/${id}/units`)
      .set(owner.auth)
      .send({ date: T, units: "30", note: "Week 1" })
      .expect(200);
    const s = (
      await ctx
        .http()
        .post(`${J}/sheets/${id}/units`)
        .set(owner.auth)
        .send({ date: T, units: "-3", note: "Rejected" })
        .expect(200)
    ).body;
    expect(s.service).toMatchObject({
      unit: "interview",
      plannedUnits: "50",
      delivered: "27",
      unitCost: "37.0000",
      budgetUnitCost: "20.0000",
    });
    expect(
      (
        await ctx
          .http()
          .post(`${J}/sheets/${id}/units`)
          .set(owner.auth)
          .send({ date: T, units: "-30" })
          .expect(422)
      ).body.details.issues,
    ).toEqual(["That would take the units delivered below zero"]);
    await ctx
      .http()
      .post(`${J}/sheets/${id}/units`)
      .set(viewer.auth)
      .send({ date: T, units: "1" })
      .expect(403);
  });
});

describe("contract costing", () => {
  it("recognises revenue by stage of completion through the contract asset and liability", async () => {
    const bad = await ctx
      .http()
      .post(`${J}/sheets`)
      .set(owner.auth)
      .send({
        projectId: project.CON1,
        kind: "CONTRACT",
        contractValue: "0",
        revenueAccountId: org.acc["1120"],
      })
      .expect(422);
    expect(bad.body.details.issues).toEqual([
      "Give the contract value, above zero",
      "Choose the revenue account contract revenue is recognised in",
      "Choose an asset account for revenue earned but not yet billed (contract asset)",
      "Choose a liability account for amounts billed before they are earned (contract liability)",
    ]);
    const id = (
      await ctx
        .http()
        .post(`${J}/sheets`)
        .set(owner.auth)
        .send({
          projectId: project.CON1,
          kind: "CONTRACT",
          contractValue: "100000",
          estimatedCost: "80000",
          budget: { SUBCONTRACT: "80000" },
          revenueAccountId: org.acc["4200"],
          contractAssetAccountId: unbilled,
          contractLiabilityAccountId: org.acc["2350"],
        })
        .expect(201)
    ).body.id;
    await cost(project.CON1, "6100", "20000");
    await bill(project.CON1, "10000");
    let s = await sheet(id);
    expect(s.contract.now).toMatchObject({
      percentComplete: "25.00",
      earned: "25000.00",
      adjustment: "15000.00",
      assetAfter: "15000.00",
      liabilityAfter: "0.00",
      expectedLoss: null,
    });
    await ctx
      .http()
      .post(`${J}/sheets/${id}/recognise`)
      .set(viewer.auth)
      .send({ date: T })
      .expect(403);
    s = (
      await ctx
        .http()
        .post(`${J}/sheets/${id}/recognise`)
        .set(owner.auth)
        .send({ date: T })
        .expect(200)
    ).body;
    expect(s.totals.revenue).toBe("25000.00");
    expect(s.contract.recognitions).toHaveLength(1);
    const j1 = (
      await ctx
        .http()
        .get(`${org.base}/journals/${s.contract.recognitions[0].entryId}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(
      j1.lines.map(
        (l: {
          accountId: string;
          debit: string;
          credit: string;
          projectId: string | null;
        }) => [l.accountId, Number(l.debit) || -Number(l.credit), l.projectId],
      ),
    ).toEqual([
      [unbilled, 15000, project.CON1],
      [org.acc["4200"], -15000, project.CON1],
    ]);
    expect(
      (
        await ctx
          .http()
          .post(`${J}/sheets/${id}/recognise`)
          .set(owner.auth)
          .send({ date: T })
          .expect(422)
      ).body.error,
    ).toBe("NOTHING_TO_RECOGNISE");

    // Billing runs ahead of the work: half done, 80,000 billed in all.
    await cost(project.CON1, "6100", "20000");
    await bill(project.CON1, "70000");
    s = (
      await ctx
        .http()
        .post(`${J}/sheets/${id}/recognise`)
        .set(owner.auth)
        .send({ date: T })
        .expect(200)
    ).body;
    expect(s.totals.revenue).toBe("50000.00");
    expect(s.contract.recognitions[1]).toMatchObject({
      percentComplete: "50.00",
      adjustment: "-45000.00",
      assetAfter: "0.00",
      liabilityAfter: "30000.00",
    });
    const j2 = (
      await ctx
        .http()
        .get(`${org.base}/journals/${s.contract.recognitions[1].entryId}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(
      j2.lines.map(
        (l: { accountId: string; debit: string; credit: string }) => [
          l.accountId,
          Number(l.debit) || -Number(l.credit),
        ],
      ),
    ).toEqual([
      [unbilled, -15000],
      [org.acc["2350"], -30000],
      [org.acc["4200"], 45000],
    ]);

    // A revised estimate above the contract value shows the expected loss.
    s = (
      await ctx
        .http()
        .put(`${J}/sheets/${id}`)
        .set(owner.auth)
        .send({
          kind: "CONTRACT",
          contractValue: "100000",
          estimatedCost: "110000",
          budget: { SUBCONTRACT: "80000" },
          revenueAccountId: org.acc["4200"],
          contractAssetAccountId: unbilled,
          contractLiabilityAccountId: org.acc["2350"],
        })
        .expect(200)
    ).body;
    expect(s.contract.now.expectedLoss).toBe("10000.00");
    expect(
      (
        await ctx
          .http()
          .put(`${J}/sheets/${id}`)
          .set(owner.auth)
          .send({ kind: "JOB" })
          .expect(422)
      ).body.details.issues,
    ).toEqual([
      "Units or revenue have been recorded on this sheet; its costing cannot change",
    ]);
  });
});
