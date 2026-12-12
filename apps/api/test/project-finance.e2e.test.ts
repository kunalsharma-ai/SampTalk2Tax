import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Project finance against the real API and database (PROJ-007 to PROJ-018): time recorded and
 * its labour cost posted to the project, billable time and milestones invoiced to the project's
 * customer as draft invoices tagged with the project, the forecast, revenue leakage, the project
 * budget alert, and the checks and permissions.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const shift = (iso: string, d: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + d * 86_400_000)
    .toISOString()
    .slice(0, 10);

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let F: string;
let sheetId: string;
let recharged: string;

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Project Owner");
  viewer = await registerUser(ctx, "Project Viewer");
  org = await createOrg(ctx, owner, { name: "Studio Works" });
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
  const customer = (
    await ctx
      .http()
      .post(`${org.base}/contacts`)
      .set(owner.auth)
      .send({ name: "Asha Traders", isCustomer: true })
      .expect(201)
  ).body.id;
  const project = (
    await ctx
      .http()
      .post(`${org.base}/dimensions`)
      .set(owner.auth)
      .send({
        type: "PROJECT",
        code: "WEB1",
        name: "Website build",
        contactId: customer,
        startDate: shift(T, -60),
        endDate: shift(T, 60),
      })
      .expect(201)
  ).body.id;
  recharged = (
    await ctx
      .http()
      .post(`${org.base}/accounts`)
      .set(owner.auth)
      .send({
        code: "6150",
        name: "Labour Recharged to Projects",
        type: "EXPENSE",
        subtype: "PAYROLL_EXPENSE",
      })
      .expect(201)
  ).body.id;
  sheetId = (
    await ctx
      .http()
      .post(`${org.base}/job-costing/sheets`)
      .set(owner.auth)
      .send({
        projectId: project,
        kind: "PROJECT",
        budget: { LABOUR: "20000", OTHER: "1000" },
      })
      .expect(201)
  ).body.id;
  F = `${org.base}/job-costing/sheets/${sheetId}/finance`;
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("time and labour cost", () => {
  it("records time, posts its cost to the project and invoices billable time", async () => {
    const bad = await ctx
      .http()
      .post(`${F}/time`)
      .set(owner.auth)
      .send({ date: shift(T, 1), hours: "30", costRate: "x", billable: true })
      .expect(422);
    expect(bad.body.details.issues).toEqual([
      "Time cannot be recorded for a future date",
      "Give the hours worked, from 0.01 to 24",
      "Give the cost of an hour, such as 800",
      "Give the rate an hour is billed at",
    ]);
    await ctx
      .http()
      .post(`${F}/time`)
      .set(viewer.auth)
      .send({ date: T, hours: "1", costRate: "1", billable: false })
      .expect(403);
    await ctx
      .http()
      .post(`${F}/time`)
      .set(owner.auth)
      .send({
        date: shift(T, -45),
        hours: "8",
        costRate: "1000",
        billRate: "2500",
        billable: true,
        description: "Wireframes",
      })
      .expect(200);
    await ctx
      .http()
      .post(`${F}/time`)
      .set(owner.auth)
      .send({
        date: shift(T, -2),
        hours: "6",
        personId: viewer.id,
        costRate: "800",
        billRate: "2000",
        billable: true,
      })
      .expect(200);
    let f = (
      await ctx
        .http()
        .post(`${F}/time`)
        .set(owner.auth)
        .send({
          date: T,
          hours: "2",
          costRate: "1000",
          billable: false,
          description: "Internal review",
        })
        .expect(200)
    ).body;
    expect(f.time).toMatchObject({
      hours: "16",
      billableHours: "14",
      cost: "14800.00",
      costToPost: "14800.00",
      billableValue: "32000.00",
      unbilled: "32000.00",
      billableShare: "87.5",
    });
    // Unbilled billable time older than 30 days is leaking.
    expect(f.leakage).toEqual([
      {
        kind: "UNBILLED_TIME",
        amount: "20000.00",
        detail: `Billable time since ${shift(T, -45)} has not been invoiced`,
      },
    ]);

    f = (
      await ctx
        .http()
        .post(`${F}/time/post-cost`)
        .set(owner.auth)
        .send({
          date: T,
          labourAccountId: org.acc["6100"],
          fromAccountId: recharged,
        })
        .expect(200)
    ).body;
    expect(f.time.costToPost).toBe("0.00");
    expect(
      (
        await ctx
          .http()
          .post(`${F}/time/post-cost`)
          .set(owner.auth)
          .send({
            date: T,
            labourAccountId: org.acc["6100"],
            fromAccountId: recharged,
          })
          .expect(422)
      ).body.error,
    ).toBe("NOTHING_TO_POST");
    const sheet = (
      await ctx
        .http()
        .get(`${org.base}/job-costing/sheets/${sheetId}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(
      sheet.categories.find(
        (c: { category: string }) => c.category === "LABOUR",
      ).actual,
    ).toBe("14800.00");
    // Posted time stays on record.
    const posted = f.time.entries[0].id;
    expect(
      (
        await ctx
          .http()
          .delete(`${F}/time/${posted}`)
          .set(owner.auth)
          .expect(422)
      ).body.error,
    ).toBe("TIME_LOCKED");

    const inv = (
      await ctx
        .http()
        .post(`${F}/time/invoice`)
        .set(owner.auth)
        .send({ date: T, accountId: org.acc["4200"] })
        .expect(200)
    ).body;
    expect(inv.finance.time.unbilled).toBe("0.00");
    expect(inv.finance.leakage).toEqual([]);
    const doc = (
      await ctx
        .http()
        .get(`${org.base}/sales/documents/${inv.documentId}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(doc.status).toBe("DRAFT");
    expect(
      doc.lines.map(
        (l: { quantity: string; unitPrice: string; projectId: string }) => [
          Number(l.quantity),
          Number(l.unitPrice),
          !!l.projectId,
        ],
      ),
    ).toEqual([
      [8, 2500, true],
      [6, 2000, true],
    ]);
    // Deleting the draft frees the time to invoice again.
    await ctx
      .http()
      .delete(`${org.base}/sales/documents/${inv.documentId}`)
      .set(owner.auth)
      .expect((r) => expect(r.status).toBeLessThan(300));
    f = (await ctx.http().get(F).set(owner.auth).expect(200)).body;
    expect(f.time.unbilled).toBe("32000.00");
  });
});

describe("milestones, forecast and alerts", () => {
  it("invoices a reached milestone and forecasts the project", async () => {
    expect(
      (
        await ctx
          .http()
          .post(`${F}/milestones`)
          .set(owner.auth)
          .send({ name: "", amount: "0" })
          .expect(422)
      ).body.details.issues,
    ).toEqual([
      "Name the milestone, such as Design approved",
      "Give the amount billed at the milestone",
    ]);
    let f = (
      await ctx
        .http()
        .post(`${F}/milestones`)
        .set(owner.auth)
        .send({
          name: "Design approved",
          amount: "30000",
          dueDate: shift(T, -5),
        })
        .expect(200)
    ).body;
    f = (
      await ctx
        .http()
        .post(`${F}/milestones`)
        .set(owner.auth)
        .send({ name: "Go-live", amount: "50000", dueDate: shift(T, 30) })
        .expect(200)
    ).body;
    const [design, golive] = f.milestones;
    expect(f.leakage.map((l: { kind: string }) => l.kind)).toEqual([
      "UNBILLED_TIME",
      "MILESTONE_OVERDUE",
    ]);
    expect(
      (
        await ctx
          .http()
          .post(`${F}/milestones/${design.id}/invoice`)
          .set(owner.auth)
          .send({ date: T, accountId: org.acc["4200"] })
          .expect(422)
      ).body.error,
    ).toBe("MILESTONE_NOT_REACHED");
    await ctx
      .http()
      .post(`${F}/milestones/${design.id}/reached`)
      .set(owner.auth)
      .send({ date: T })
      .expect(200);
    const inv = (
      await ctx
        .http()
        .post(`${F}/milestones/${design.id}/invoice`)
        .set(owner.auth)
        .send({ date: T, accountId: org.acc["4200"] })
        .expect(200)
    ).body;
    expect(inv.finance.milestones[0]).toMatchObject({
      status: "INVOICED",
      invoice: { id: inv.documentId, status: "DRAFT" },
    });
    expect(
      inv.finance.leakage.map((l: { kind: string; amount: string }) => [
        l.kind,
        l.amount,
      ]),
    ).toEqual([
      ["UNBILLED_TIME", "20000.00"],
      ["DRAFT_NOT_POSTED", "30000.00"],
    ]);
    await ctx
      .http()
      .post(`${org.base}/sales/documents/${inv.documentId}/post`)
      .set(owner.auth)
      .send({})
      .expect(200);
    f = (
      await ctx
        .http()
        .delete(`${F}/milestones/${golive.id}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(f.milestones).toHaveLength(1);
    // Expected revenue = the milestones (30,000) unless set.
    expect(f.expectedRevenue).toBe("30000.00");
    f = (
      await ctx
        .http()
        .put(`${F}/expected-revenue`)
        .set(owner.auth)
        .send({ expectedRevenue: "90000" })
        .expect(200)
    ).body;
    expect(f.forecast).toMatchObject({
      estimatedMargin: "69000.00",
      costAtCompletion: "21000.00",
      spentPercent: "70.5",
      elapsedPercent: "50.0",
    });
    // Trend: 14,800 over 60 of 120 days → 29,600 at completion.
    expect(f.forecast.trendCostAtCompletion).toBe("29600.00");
    expect(f.forecast.forecastMargin).toBe("60400.00");
  });

  it("raises a project budget alert as a category nears its budget", async () => {
    await ctx
      .http()
      .put(`${org.base}/alert-rules/PROJECT_BUDGET`)
      .set(owner.auth)
      .send({ enabled: true, params: { threshold: "70" } })
      .expect(200);
    await ctx
      .http()
      .post(`${org.base}/alerts/scan`)
      .set(owner.auth)
      .expect(200);
    const list = (
      await ctx
        .http()
        .get(`${org.base}/alerts`)
        .query({ status: "ACTIVE" })
        .set(owner.auth)
        .expect(200)
    ).body;
    const a = list.alerts.find(
      (x: { rule: string }) => x.rule === "PROJECT_BUDGET",
    );
    expect(a).toMatchObject({
      severity: "WARNING",
      title: "WEB1 Website build: 74.0% of the labour budget used",
    });
  });
});
