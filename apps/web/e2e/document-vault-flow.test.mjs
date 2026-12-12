/**
 * Browser end-to-end test for the document vault (DOC-001 to DOC-027): filing a contract PDF,
 * its clauses, obligations and expiry, confirming and correcting values, and a new version whose
 * different reading is kept beside the corrected value. Real Next.js app, API and MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;
let browser, owner;
const consoleErrors = [];
async function register(page, name, email) {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
}

before(async () => {
  browser = await chromium.launch();
  owner = await (
    await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  ).newPage();
  owner.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
});
after(async () => {
  await browser?.close();
});

function textPdf(lines) {
  const esc = (s) =>
    s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const content = [
    "BT",
    "/F1 11 Tf",
    "14 TL",
    "40 800 Td",
    ...lines.map((l) => `(${esc(l)}) Tj T*`),
    "ET",
  ].join("\n");
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets = [];
  objs.forEach((o, i) => {
    offsets.push(Buffer.byteLength(out, "latin1"));
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

const soon = new Date(Date.now() + 25 * 86_400_000).toISOString().slice(0, 10);
const [sy, sm, sd] = soon.split("-");
const LEASE = [
  "OFFICE LEASE AGREEMENT",
  "Agreement No: OL-2026-07",
  "This agreement is made on 1 April 2026 between Orbit Estates and E2E Vault Co.",
  "The Lessee shall pay a rent of Rs. 85,000 per month on the 5th of each month.",
  `This agreement shall remain in force until ${sd}/${sm}/${sy}.`,
  "Either party may terminate this agreement by 60 days' written notice.",
  "This agreement is governed by the laws of India.",
  "Total contract value Rs. 20,40,000",
];

test("a contract is filed, read, checked and versioned in the vault", async () => {
  await register(owner, "Vera Vault", `e2e-vault-${randomUUID()}@example.test`);
  await owner.getByLabel("Organisation name").fill("E2E Vault Co");
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = owner.url();
  consoleErrors.length = 0;

  await owner
    .getByRole("link", { name: "Document vault", exact: true })
    .click();
  await owner
    .getByRole("heading", { name: "Document vault", exact: true })
    .waitFor();
  await owner.getByLabel("Title (optional)").fill("Office lease");
  await owner
    .getByLabel("Document file")
    .setInputFiles({
      name: "lease.pdf",
      mimeType: "application/pdf",
      buffer: textPdf(LEASE),
    });
  await owner.waitForURL(/documents\/vault\/[0-9a-f-]{36}$/);
  await owner.getByRole("heading", { name: "Office lease" }).waitFor();
  assert.equal(await owner.getByLabel("Kind").inputValue(), "CONTRACT");
  const clauses = owner.getByRole("table", { name: "Contract clauses" });
  await clauses
    .getByRole("cell", { name: "Termination", exact: true })
    .waitFor();
  await clauses
    .getByRole("cell", { name: "Governing law", exact: true })
    .waitFor();
  const obligations = owner.getByRole("table", { name: "Payment obligations" });
  await obligations.getByText("INR 85000").waitFor();
  await obligations
    .getByText(/monthly/)
    .first()
    .waitFor();

  // Values read: confirm the number, correct the total.
  const fields = owner.getByRole("table", { name: "Read from the document" });
  await fields.getByRole("cell", { name: "OL-2026-07", exact: true }).waitFor();
  await owner.getByRole("button", { name: "Confirm Document number" }).click();
  await fields
    .getByRole("row", { name: /Document number/ })
    .getByText("Confirmed")
    .waitFor();
  await owner
    .getByRole("button", { name: "Correct Total amount value" })
    .click();
  await owner.getByLabel("Correct Total amount").fill("2040000.00");
  await fields.getByRole("button", { name: "Save" }).click();
  await fields
    .getByRole("row", { name: /Total amount/ })
    .getByText("Corrected")
    .waitFor();

  // A new version with a different total: the corrected value stays, the new reading waits.
  await owner.getByLabel("Why the file changed").fill("Rent revised");
  await owner
    .getByLabel("New version file")
    .setInputFiles({
      name: "lease-v2.pdf",
      mimeType: "application/pdf",
      buffer: textPdf(
        LEASE.map((l) =>
          l.replace("20,40,000", "21,60,000").replace("85,000", "90,000"),
        ),
      ),
    });
  await owner
    .getByRole("status")
    .filter({ hasText: "2 lines added, 2 removed" })
    .waitFor();
  const differ = owner.getByRole("table", { name: "Readings that differ" });
  await differ.getByRole("cell", { name: "2040000.00", exact: true }).waitFor();
  await differ.getByText("2160000").first().waitFor();
  await obligations.getByText("INR 90000").waitFor();
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/document-vault-document.png`,
      fullPage: true,
    });
  await differ.getByRole("button", { name: "Use the new reading" }).click();
  await fields
    .getByRole("row", { name: /Total amount/ })
    .getByText("2160000")
    .waitFor();
  await owner
    .getByRole("table", { name: "Readings that differ" })
    .waitFor({ state: "detached" });

  // The vault lists it as expiring and finds it by a synonym.
  await owner.goto(`${base}/documents/vault`);
  await owner
    .getByLabel("Expiring documents")
    .getByRole("link", { name: "Office lease" })
    .waitFor();
  await owner.getByLabel("Search").fill("rental contract");
  await owner.getByRole("button", { name: "Search", exact: true }).click();
  await owner
    .getByRole("table", { name: "Vault documents" })
    .getByRole("link", { name: "Office lease" })
    .waitFor();
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/document-vault.png`,
      fullPage: true,
    });
  assert.deepEqual(consoleErrors, []);
});
