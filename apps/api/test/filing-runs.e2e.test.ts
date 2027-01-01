import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { Decimal128 } from "@talk2tax/document-db";
import { gstinCheckCharacter } from "@talk2tax/tax-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  bootApp,
  createOrg,
  Ctx,
  registerUser,
  TestUser,
  today,
} from "./helpers";

/**
 * Filing runs (WFLOW-022) against the real API and database: last month's GSTR-3B from the
 * deadline to the stored confirmation. The preparer confirms the records; the GST reconciliation
 * finds a wrong tax head, which must be explained; the review is refused to the preparer and given
 * by an accountant; the package is prepared on the exceptions as they stand; only an owner
 * authorises; the acknowledgement is stored as the compliance filing.
 */
let ctx: Ctx;
let owner: TestUser;
let accountant: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
const T = today();
const synthetic = (state: string, pan: string) =>
  `${state}${pan}1Z${gstinCheckCharacter(`${state}${pan}1Z`)}`;
const monthOf = (back: number) => {
  const d = new Date(`${T.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - back);
  return d.toISOString().slice(0, 7);
};
const LAST = monthOf(1);
const KEY = `GSTR3B:${LAST}`;
let F = "";
type Run = {
  current: string | null;
  blocking: number;
  packageStale: boolean;
  steps: { step: string; state: string; detail: string }[];
  run: {
    status: string;
    package: { contents: Record<string, unknown> } | null;
  } | null;
};
const step = (r: Run, s: string) => r.steps.find((x) => x.step === s)!;
const act = (
  who: TestUser,
  path: string,
  body: Record<string, unknown> = {},
  code = 200,
) =>
  ctx
    .http()
    .post(`${F}/${encodeURIComponent(KEY)}/${path}`)
    .set(who.auth)
    .send(body)
    .expect(code);

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Filing Owner");
  accountant = await registerUser(ctx, "Filing Accountant");
  viewer = await registerUser(ctx, "Filing Viewer");
  org = await createOrg(ctx, owner, { name: "Filing Runs Pvt Ltd" });
  F = `${org.base}/compliance/filing-runs`;
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: accountant.email, role: "ACCOUNTANT" })
    .expect(201);
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  for (const m of [monthOf(2), LAST])
    await ctx
      .http()
      .post(`${org.base}/periods/fiscal-years`)
      .set(owner.auth)
      .send({ fiscalYear: fiscalYearForDate(`${m}-01`, 4) });
  await ctx
    .http()
    .put(`${org.base}/gst/registration`)
    .set(owner.auth)
    .send({
      gstin: synthetic("29", "ZZZFR0001Z"),
      legalName: "Filing Runs Pvt Ltd",
      effectiveFrom: `${monthOf(2)}-01`,
    })
    .expect(200);
  const rate = (
    await ctx
      .http()
      .post(`${org.base}/tax-rates`)
      .set(owner.auth)
      .send({ name: "GST 18%", rate: "18", kind: "GST" })
      .expect(201)
  ).body.id;
  const customer = (
    await ctx
      .http()
      .post(`${org.base}/contacts`)
      .set(owner.auth)
      .send({
        name: "Bengaluru Retail",
        isCustomer: true,
        gstin: synthetic("29", "ZZZFR0002Z"),
      })
      .expect(201)
  ).body.id;
  const inv = (
    await ctx
      .http()
      .post(`${org.base}/sales/documents`)
      .set(owner.auth)
      .send({
        kind: "INVOICE",
        contactId: customer,
        issueDate: `${LAST}-10`,
        dueDate: `${LAST}-10`,
        post: true,
        lines: [
          {
            accountId: org.acc["4100"],
            description: "Goods",
            quantity: "1",
            unitPrice: "1000.00",
            taxRateId: rate,
            hsnCode: "8471",
          },
        ],
      })
      .expect(201)
  ).body;
  // Changed outside the app, as imported data can be: IGST on a sale within the state.
  await ctx.db
    .collection("documents")
    .updateOne(
      { _id: inv.id },
      {
        $set: {
          "lines.$[].cgstAmount": Decimal128.fromString("0"),
          "lines.$[].sgstAmount": Decimal128.fromString("0"),
          "lines.$[].igstAmount": Decimal128.fromString("180"),
        },
      },
    );
});
afterAll(async () => ctx?.app.close());

describe("filing runs", () => {
  it("lists the returns due with their runs", async () => {
    const b = (await ctx.http().get(F).set(viewer.auth).expect(200)).body;
    expect(b.items.find((i: { key: string }) => i.key === KEY)).toMatchObject({
      name: expect.stringContaining("GSTR-3B"),
      filed: false,
      run: null,
    });
    expect(b.can).toEqual({ prepare: false, authorise: false });
    await act(viewer, "start", {}, 403);
    await ctx.http().post(`${F}/NOT-A-KEY/start`).set(owner.auth).expect(400);
  });

  it("takes a return from records to the stored confirmation", async () => {
    let r = (await act(owner, "start", {}, 201)).body as Run;
    expect(r.current).toBe("RECORDS");
    expect((await act(owner, "start", {}, 409)).body.error).toBe("RUN_EXISTS");
    expect((await act(owner, "review", {}, 409)).body.message).toBe(
      "Confirm the records first",
    );

    r = (
      await act(owner, "records", {
        note: "All sales and purchase bills entered",
      })
    ).body;
    expect(step(r, "RECONCILIATION").detail).toMatch(
      /^GST reconciliation: \d+ exceptions?$/,
    );
    expect(r.blocking).toBeGreaterThan(0);
    expect(r.current).toBe("EXCEPTIONS");
    expect(step(r, "EXCEPTIONS").detail).toMatch(/carries IGST/);
    expect((await act(owner, "exceptions", { note: "" }, 422)).body.error).toBe(
      "NOTE_REQUIRED",
    );
    r = (
      await act(owner, "exceptions", {
        note: "Corrected by credit note in the next return",
      })
    ).body;
    expect(r.current).toBe("REVIEW");

    expect((await act(owner, "review", {}, 409)).body.message).toBe(
      "The review must be by someone other than the preparer",
    );
    r = (
      await act(accountant, "review", { note: "Checked against the GSTR-2B" })
    ).body;
    expect(step(r, "REVIEW").detail).toBe(
      "Reviewed by Filing Accountant: Checked against the GSTR-2B",
    );

    expect((await act(owner, "authorise", {}, 409)).body.message).toBe(
      "Prepare the filing package first",
    );
    r = (await act(accountant, "package")).body;
    expect(r.run!.package!.contents).toMatchObject({
      return: { key: KEY },
      review: { by: "Filing Accountant" },
      records: { by: "Filing Owner" },
    });
    await act(accountant, "authorise", {}, 403);
    r = (await act(owner, "authorise", { note: "File it" })).body;
    expect(r.current).toBe("CONFIRMED");

    r = (
      await act(accountant, "confirm", {
        filedOn: T,
        reference: "AA2901270012345",
      })
    ).body;
    expect(r.current).toBeNull();
    expect(r.run!.status).toBe("FILED");
    expect(step(r, "CONFIRMED").detail).toBe(
      `Filed ${T}, acknowledgement AA2901270012345`,
    );
    const filings = (
      await ctx
        .http()
        .get(`${org.base}/compliance/filings`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(JSON.stringify(filings)).toContain("AA2901270012345");
    expect((await act(owner, "records", {}, 409)).body.error).toBe("NO_RUN");
  });

  it("keeps every step in the audit trail", async () => {
    const actions = (
      await ctx.db
        .collection("audit_events")
        .find({ orgId: org.orgId, entityType: "filing_run" })
        .toArray()
    ).map((e) => e.action as string);
    for (const a of [
      "filing_run.started",
      "filing_run.records_confirmed",
      "filing_run.exceptions_explained",
      "filing_run.reviewed",
      "filing_run.package_prepared",
      "filing_run.authorised",
      "filing_run.confirmed",
    ])
      expect(actions).toContain(a);
  });
});
