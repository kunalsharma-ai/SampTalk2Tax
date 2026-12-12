import PDFDocument from "pdfkit";
import { gstinCheckCharacter } from "@talk2tax/tax-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * The document vault against the real API and database (DOC-001 to DOC-027): filing PDFs, reading
 * their text, classifying them, fields with confidence and review, never overwriting a confirmed
 * value, versions compared, search, expiry and payroll documents kept from those without payroll.
 */
let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let V: string;
const G = `27AAPFU0939F1Z${gstinCheckCharacter("27AAPFU0939F1Z")}`;
const soon = new Date(Date.now() + 20 * 86_400_000).toISOString().slice(0, 10);
const [sy, sm, sd] = soon.split("-");

function pdf(lines: string[]): Promise<Buffer> {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: "A4", margin: 30 });
    const parts: Buffer[] = [];
    doc.on("data", (b: Buffer) => parts.push(b));
    doc.on("end", () => resolve(Buffer.concat(parts)));
    doc.fontSize(10);
    let y = 30;
    for (const l of lines) {
      doc.text(l, 30, y, { lineBreak: false });
      y += 16;
    }
    doc.end();
  });
}
const INVOICE = [
  "TAX INVOICE",
  "Invoice No: INV/2026/0042",
  "Invoice date: 05/11/2026",
  "Due date: 05/12/2026",
  `Supplier GSTIN: ${G}`,
  "HSN 9983 Taxable value Rs. 50,000.00",
  "CGST 9% Rs. 4,500.00 SGST 9% Rs. 4,500.00",
  "Grand total Rs. 59,000.00",
];
const LEASE = [
  "OFFICE LEASE AGREEMENT",
  "This agreement is made on 1 April 2026 between Orbit Estates (the Lessor) and the Lessee.",
  "The Lessee shall pay a rent of Rs. 85,000 per month on the 5th of each month.",
  `This agreement shall remain in force until ${sd}/${sm}/${sy}.`,
  "Either party may terminate this agreement by 60 days' written notice.",
  "This agreement is governed by the laws of India.",
];

const file = (user: TestUser, body: Buffer, fileName: string, title?: string) =>
  ctx
    .http()
    .post(
      `${V}?fileName=${encodeURIComponent(fileName)}${title ? `&title=${encodeURIComponent(title)}` : ""}`,
    )
    .set(user.auth)
    .set("Content-Type", "application/pdf")
    .send(body);

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Vault Owner");
  viewer = await registerUser(ctx, "Vault Viewer");
  org = await createOrg(ctx, owner, { name: "Vault Co" });
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  V = `${org.base}/document-vault`;
});
afterAll(async () => {
  await ctx.app.close();
});

const field = (d: { fields: { key: string }[] }, key: string) =>
  d.fields.find((f) => f.key === key) as Record<string, unknown> | undefined;

describe("document vault", () => {
  it("files an invoice, reads and validates its fields, and keeps confirmed values", async () => {
    const d = (
      await file(owner, await pdf(INVOICE), "supplier-invoice.pdf").expect(201)
    ).body;
    expect(d).toMatchObject({
      reference: "VD-001",
      title: "supplier invoice",
      kind: "INVOICE",
      textSource: "PDF",
    });
    expect(d.kindConfidence).toBeGreaterThanOrEqual(0.8);
    expect(field(d, "gstin")).toMatchObject({
      value: G,
      issues: [],
      status: "SUGGESTED",
      needsReview: false,
    });
    expect(field(d, "totalAmount")).toMatchObject({ value: "59000.00" });
    expect(field(d, "documentNumber")).toMatchObject({
      value: "INV/2026/0042",
    });
    expect(d.files).toHaveLength(1);

    // A viewer may read but not file.
    await ctx.http().get(`${V}/${d.id}`).set(viewer.auth).expect(200);
    await file(viewer, await pdf(INVOICE), "x.pdf").expect(403);

    // A correction is validated, then kept.
    const bad = await ctx
      .http()
      .post(`${V}/${d.id}/fields/totalAmount`)
      .set(owner.auth)
      .send({ action: "CORRECT", value: "59k" })
      .expect(422);
    expect(bad.body.message).toMatch(/digits/);
    await ctx
      .http()
      .post(`${V}/${d.id}/fields/totalAmount`)
      .set(owner.auth)
      .send({ action: "CORRECT", value: "59500.00" })
      .expect(200);
    await ctx
      .http()
      .post(`${V}/${d.id}/fields/gstin`)
      .set(owner.auth)
      .send({ action: "CONFIRM" })
      .expect(200);

    // A new version with a different total: the correction stays and the reading is a conflict.
    const v2Lines = INVOICE.map((l) =>
      l.startsWith("Grand total") ? "Grand total Rs. 61,000.00" : l,
    ).concat(["Late fee waived"]);
    const v2 = (
      await ctx
        .http()
        .post(
          `${V}/${d.id}/versions?fileName=supplier-invoice-v2.pdf&note=${encodeURIComponent("Supplier reissued")}`,
        )
        .set(owner.auth)
        .set("Content-Type", "application/pdf")
        .send(await pdf(v2Lines))
        .expect(201)
    ).body;
    expect(field(v2, "totalAmount")).toMatchObject({
      value: "59500.00",
      status: "CORRECTED",
    });
    expect(v2.conflicts).toEqual([
      expect.objectContaining({
        key: "totalAmount",
        kept: "59500.00",
        read: "61000.00",
      }),
    ]);
    expect(v2.comparison).toEqual({ added: 2, removed: 1 });
    expect(v2.reviewCount).toBe(1);
    const versions = (
      await ctx
        .http()
        .get(`${org.base}/attachments/${v2.attachmentId}/versions`)
        .set(owner.auth)
        .expect(200)
    ).body;
    const ids = (versions.versions ?? versions).map(
      (x: { id: string }) => x.id,
    );
    const cmp = (
      await ctx
        .http()
        .get(
          `${V}/${d.id}/compare?from=${d.attachmentId}&to=${v2.attachmentId}`,
        )
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(ids).toContain(d.attachmentId);
    expect(
      cmp.lines
        .filter((l: { change: string }) => l.change !== "SAME")
        .map((l: { text: string }) => l.text),
    ).toEqual([
      "Grand total Rs. 59,000.00",
      "Grand total Rs. 61,000.00",
      "Late fee waived",
    ]);
    // Settling the conflict by confirming the kept value clears it.
    const settled = (
      await ctx
        .http()
        .post(`${V}/${d.id}/fields/totalAmount`)
        .set(owner.auth)
        .send({ action: "CORRECT", value: "61000.00" })
        .expect(200)
    ).body;
    expect(settled.conflicts).toEqual([]);
  });

  it("reads clauses, obligations and expiry from an agreement and lists what expires soon", async () => {
    const d = (
      await file(owner, await pdf(LEASE), "lease.pdf", "Office lease").expect(
        201,
      )
    ).body;
    expect(d.kind).toBe("CONTRACT");
    expect(d.clauses.map((c: { type: string }) => c.type)).toEqual(
      expect.arrayContaining(["TERMINATION", "GOVERNING_LAW", "NOTICE"]),
    );
    expect(d.obligations[0]).toMatchObject({
      amount: "85000",
      frequency: "MONTHLY",
    });
    expect(d.expiresOn).toBe(soon);
    expect(d.expiry.state).toBe("EXPIRING");
    expect(d.summary.length).toBeGreaterThan(0);
    const exp = (
      await ctx.http().get(`${V}?expiringDays=30`).set(owner.auth).expect(200)
    ).body.documents;
    expect(exp.map((x: { title: string }) => x.title)).toEqual([
      "Office lease",
    ]);
    // Search finds the lease by a synonym of what it says.
    const found = (
      await ctx
        .http()
        .get(`${V}?q=${encodeURIComponent("rental contract")}`)
        .set(owner.auth)
        .expect(200)
    ).body.documents;
    expect(found[0].title).toBe("Office lease");
    const inv = (
      await ctx.http().get(`${V}?q=bill`).set(owner.auth).expect(200)
    ).body.documents;
    expect(inv[0].title).toBe("supplier invoice");
    // The kind can be set by a person, which confirms it.
    const set = (
      await ctx
        .http()
        .patch(`${V}/${d.id}`)
        .set(owner.auth)
        .send({ kind: "VENDOR_AGREEMENT", tags: ["premises"] })
        .expect(200)
    ).body;
    expect(set).toMatchObject({
      kind: "VENDOR_AGREEMENT",
      kindConfirmed: true,
      tags: ["premises"],
    });
  });

  it("keeps payroll documents from people without payroll access", async () => {
    const d = (
      await file(
        owner,
        await pdf([
          "SALARY SLIP for October 2026",
          "Employee code E-17",
          "Basic Rs. 40,000 HRA Rs. 16,000",
          "Gross salary Rs. 56,000",
          "Deductions provident fund Rs. 4,800",
          "Net pay Rs. 51,200",
        ]),
        "payslip.pdf",
      ).expect(201)
    ).body;
    expect(d.kind).toBe("PAYROLL");
    await ctx.http().get(`${V}/${d.id}`).set(viewer.auth).expect(404);
    const list = (await ctx.http().get(V).set(viewer.auth).expect(200)).body
      .documents;
    expect(list.some((x: { id: string }) => x.id === d.id)).toBe(false);
    await ctx
      .http()
      .get(`${org.base}/attachments?entityType=VAULT_DOCUMENT&entityId=${d.id}`)
      .set(viewer.auth)
      .expect(403);
  });

  it("refuses an empty or unsupported file without leaving a record", async () => {
    await file(owner, Buffer.from("plain text"), "notes.txt").expect(415);
    const all = (await ctx.http().get(V).set(owner.auth).expect(200)).body
      .documents;
    expect(all).toHaveLength(3);
  });
});
