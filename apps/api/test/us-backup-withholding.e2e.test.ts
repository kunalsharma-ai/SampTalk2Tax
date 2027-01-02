import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runInOrg } from "../src/common/tenant-context";
import { usBackupWithholdings } from "../src/db/collections/us-sales-tax";
import {
  bootApp,
  createOrg,
  Ctx,
  registerUser,
  TestUser,
  today,
} from "./helpers";

/**
 * US backup withholding (TAX-037) against the real API and database: which vendors need 24%
 * withheld (no W-9, no TIN, an IRS notice) and which are exempt, their posted bills waiting,
 * taking it by a vendor credit to "Backup withholding payable", refusals, Form 945 with 1099 box 4
 * per payee, permissions, organisations outside the US, tenant isolation and the audit trail.
 */
const T = today();
const YEAR = Number(T.slice(0, 4));
let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let us: Awaited<ReturnType<typeof createOrg>>;
let india: Awaited<ReturnType<typeof createOrg>>;
const v: Record<string, string> = {};
const b: Record<string, string> = {};
const BW = () => `${us.base}/tax/us-reporting/backup-withholding`;
const profile = (who: string, extra: Record<string, unknown>) =>
  ctx
    .http()
    .put(`${us.base}/tax/us-reporting/vendors/${v[who]}`)
    .set(owner.auth)
    .send({
      classification: "INDIVIDUAL",
      tinType: "SSN",
      formKind: "NEC",
      ...extra,
    })
    .expect(200);
const bill = async (who: string, amount: string) => {
  const r = await ctx
    .http()
    .post(`${us.base}/purchases/documents`)
    .set(owner.auth)
    .send({
      kind: "BILL",
      contactId: v[who],
      issueDate: T,
      dueDate: T,
      reference: `BW-${who}-${amount}`,
      post: true,
      lines: [{ accountId: us.acc["6400"], quantity: "1", unitPrice: amount }],
    });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.id as string;
};

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Backup Owner");
  viewer = await registerUser(ctx, "Backup Viewer");
  outsider = await registerUser(ctx, "Backup Outsider");
  us = await createOrg(ctx, owner, {
    name: "Synthetic Backup Inc",
    countryCode: "US",
    functionalCurrency: "USD",
    fiscalYearStartMonth: 1,
  });
  india = await createOrg(ctx, outsider, { name: "Synthetic India Pvt Ltd" });
  await ctx
    .http()
    .post(`${us.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  await ctx
    .http()
    .post(`${us.base}/periods/fiscal-years`)
    .set(owner.auth)
    .send({ fiscalYear: fiscalYearForDate(T, 1) });
  for (const k of ["NoForm", "NoTin", "Noticed", "Good", "Corp", "Unknown"])
    v[k] = (
      await ctx
        .http()
        .post(`${us.base}/contacts`)
        .set(owner.auth)
        .send({ name: `Synthetic ${k}`, isVendor: true, countryCode: "US" })
        .expect(201)
    ).body.id;
  await profile("NoForm", { tinLast4: null, w9ReceivedOn: null });
  await profile("NoTin", { tinLast4: null, w9ReceivedOn: T });
  await profile("Noticed", {
    tinLast4: "2468",
    w9ReceivedOn: T,
    irsNoticeOn: T,
  });
  await profile("Good", { tinLast4: "1357", w9ReceivedOn: T });
  await profile("Corp", {
    classification: "C_CORPORATION",
    tinType: "EIN",
    tinLast4: null,
    w9ReceivedOn: null,
  });
  for (const k of ["NoForm", "NoTin", "Noticed", "Good", "Corp", "Unknown"])
    b[k] = await bill(k, "1000.00");
});
afterAll(async () => ctx?.app.close());

describe("US backup withholding (TAX-037)", () => {
  it("lists who needs 24% withheld and why, and the bills waiting for it", async () => {
    const o = (await ctx.http().get(BW()).set(viewer.auth).expect(200)).body;
    expect(o.rate).toBe("24");
    const status = Object.fromEntries(
      o.vendors.map(
        (x: { name: string; status: string; reason: string | null }) => [
          x.name.replace("Synthetic ", ""),
          `${x.status}:${x.reason}`,
        ],
      ),
    );
    expect(status).toEqual({
      NoForm: "WITHHOLD:NO_W9",
      NoTin: "WITHHOLD:NO_TIN",
      Noticed: "WITHHOLD:IRS_NOTICE",
      Good: "NOT_REQUIRED:null",
      Corp: "EXEMPT:null",
    });
    expect(o.waiting.map((x: { billId: string }) => x.billId).sort()).toEqual(
      [b.NoForm, b.NoTin, b.Noticed].sort(),
    );
    expect(o.waiting[0]).toMatchObject({
      total: "1000.00",
      open: "1000.00",
      withholding: "240.00",
    });
    expect(o.form945).toMatchObject({
      year: YEAR,
      total: "0.00",
      payWithReturn: true,
    });
  });

  it("takes it with a vendor credit to Backup withholding payable, once per bill", async () => {
    await ctx
      .http()
      .post(`${BW()}/bills/${b.NoTin}`)
      .set(viewer.auth)
      .send({ date: T })
      .expect(403);
    const r = (
      await ctx
        .http()
        .post(`${BW()}/bills/${b.NoTin}`)
        .set(owner.auth)
        .send({ date: T })
        .expect(201)
    ).body;
    expect(r).toMatchObject({
      gross: "1000.00",
      rate: "24",
      amount: "240.00",
      reason: "NO_TIN",
    });
    const credit = await ctx.prisma.document.findFirst({
      where: { orgId: us.orgId, id: r.vendorCreditId },
    });
    expect(credit).toMatchObject({
      kind: "VENDOR_CREDIT",
      status: "POSTED",
      contactId: v.NoTin,
    });
    const payable = await ctx.prisma.account.findFirst({
      where: { orgId: us.orgId, code: "2340" },
    });
    expect(payable).toMatchObject({
      name: "Backup withholding payable",
      type: "LIABILITY",
    });
    const billDoc = (
      await ctx
        .http()
        .get(`${us.base}/purchases/documents/${b.NoTin}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(billDoc.amountDue).toBe("760.00");
    expect(
      (
        await ctx
          .http()
          .post(`${BW()}/bills/${b.NoTin}`)
          .set(owner.auth)
          .send({ date: T })
          .expect(409)
      ).body.error,
    ).toBe("ALREADY_WITHHELD");
    expect(
      (
        await ctx
          .http()
          .post(`${BW()}/bills/${b.Good}`)
          .set(owner.auth)
          .send({ date: T })
          .expect(409)
      ).body.error,
    ).toBe("NOT_REQUIRED");
    expect(
      (
        await ctx
          .http()
          .post(`${BW()}/bills/${b.Corp}`)
          .set(owner.auth)
          .send({ date: T })
          .expect(409)
      ).body.error,
    ).toBe("NOT_REQUIRED");
    expect(
      (
        await ctx
          .http()
          .post(`${BW()}/bills/${b.Unknown}`)
          .set(owner.auth)
          .send({ date: T })
          .expect(409)
      ).body.error,
    ).toBe("NOT_REQUIRED");
    expect(
      (
        await ctx
          .http()
          .post(`${BW()}/bills/${b.NoForm}`)
          .set(owner.auth)
          .send({ date: "2999-01-01" })
          .expect(422)
      ).body.error,
    ).toBe("VALIDATION_FAILED");
    await ctx
      .http()
      .post(`${BW()}/bills/${b.Noticed}`)
      .set(owner.auth)
      .send({ date: T })
      .expect(201);
    const audit = await ctx.db
      .collection("audit_events")
      .find({ orgId: us.orgId, action: "us_backup_withholding.recorded" })
      .toArray();
    expect(audit.map((e) => e.data.reason).sort()).toEqual([
      "IRS_NOTICE",
      "NO_TIN",
    ]);
    await expect(
      runInOrg(us.orgId, () =>
        ctx.store
          .collection(usBackupWithholdings)
          .updateOne({ billId: b.NoTin }, { $set: { amount: "1.00" } }),
      ),
    ).rejects.toThrow(/kept as written/);
  });

  it("adds up Form 945 with each payee’s 1099 box 4, and stops withholding once a W-9 arrives", async () => {
    const o = (await ctx.http().get(BW()).set(viewer.auth).expect(200)).body;
    expect(o.form945).toMatchObject({
      total: "480.00",
      withholdings: 2,
      payWithReturn: true,
    });
    expect(
      o.form945.box4
        .map((x: { vendor: string; amount: string }) => [x.vendor, x.amount])
        .sort(),
    ).toEqual([
      ["Synthetic NoTin", "240.00"],
      ["Synthetic Noticed", "240.00"],
    ]);
    expect(o.waiting.map((x: { billId: string }) => x.billId)).toEqual([
      b.NoForm,
    ]);
    await profile("NoForm", { tinLast4: "9753", w9ReceivedOn: T });
    expect(
      (await ctx.http().get(BW()).set(viewer.auth).expect(200)).body.waiting,
    ).toEqual([]);
  });

  it("is for US organisations only, and each organisation sees its own", async () => {
    expect(
      (
        await ctx
          .http()
          .get(`${india.base}/tax/us-reporting/backup-withholding`)
          .set(outsider.auth)
          .expect(422)
      ).body.error,
    ).toBe("NOT_US");
    await ctx.http().get(BW()).set(outsider.auth).expect(404);
    await ctx
      .http()
      .post(
        `${india.base}/tax/us-reporting/backup-withholding/bills/${b.NoForm}`,
      )
      .set(outsider.auth)
      .send({ date: T })
      .expect(422);
  });
});
