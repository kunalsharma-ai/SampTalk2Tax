/**
 * Browser end-to-end test for the documents library (NAV-034) and the document viewer (DS-018):
 * an owner attaches a two-page PDF and a photo to a bill, finds both under Overview → Documents,
 * reads the PDF page by page with zoom, opens the photo, goes to the bill and opens the file
 * there too. Real Next.js app → real API → real MongoDB.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
let browser, page;
const consoleErrors = [];
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

/** A small valid PDF with one line of text on each page. */
function pdf(pages) {
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  pages.forEach((text, i) => {
    const stream = `BT /F1 24 Tf 72 720 Td (${text}) Tj ET`;
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`);
    objs.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  let out = '%PDF-1.4\n';
  const offsets = objs.map((o, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return at;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

/** A real 40×30 PNG, so the browser can draw it. */
function png() {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const [w, h] = [40, 30];
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set([20, 120 + y, 200 - x], y * (w * 3 + 1) + 1 + x * 3);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const call = (path, body, method = body ? 'POST' : 'GET') =>
  page.evaluate(
    async ([u, b, m]) => {
      const r = await fetch(`/api/t2t${u}`, { method: m, headers: { 'content-type': 'application/json', 'x-t2t-csrf': '1' }, body: b ? JSON.stringify(b) : undefined });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
    [path, body, method],
  );
const upload = (path, bytes, contentType) =>
  page.evaluate(
    async ([u, b64, ct]) => {
      const bin = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
      const r = await fetch(`/api/t2t${u}`, { method: 'POST', headers: { 'content-type': ct, 'x-t2t-csrf': '1' }, body: bin });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
    [path, bytes.toString('base64'), contentType],
  );
const ok = (r, what) => {
  assert.ok(r.status < 300, `${what}: ${r.status} ${JSON.stringify(r.body)}`);
  return r.body;
};

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
});
after(async () => {
  await browser?.close();
});

test('an owner finds a bill’s PDF and photo under Documents and reads them in the viewer', async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel('Full name').fill('Dev Docs');
  await page.getByLabel('Email').fill(`e2e-docs-${randomUUID()}@example.test`);
  await page.getByLabel('Password').fill('e2e-very-long-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel('Organisation name').fill('E2E Documents Traders');
  await page.getByRole('button', { name: 'Create organisation' }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = page.url().split('/').pop();
  const base = `/v1/orgs/${orgId}`;
  const acc = Object.fromEntries((await call(`${base}/accounts`)).body.map((a) => [a.code, a.id]));
  const vendor = ok(await call(`${base}/contacts`, { name: 'Paper Mills Ltd', isVendor: true }), 'vendor').id;
  const bill = ok(
    await call(`${base}/purchases/documents`, { kind: 'BILL', contactId: vendor, issueDate: T, reference: 'PM-12', lines: [{ accountId: acc['6600'], quantity: '1', unitPrice: '2500' }] }),
    'bill',
  ).id;
  ok(
    await upload(
      `${base}/attachments?entityType=DOCUMENT&entityId=${bill}&fileName=${encodeURIComponent('Paper mills invoice.pdf')}`,
      pdf(['Paper Mills invoice PM-12', 'Page two: terms']),
      'application/pdf',
    ),
    'pdf',
  );
  ok(await upload(`${base}/attachments?entityType=DOCUMENT&entityId=${bill}&fileName=${encodeURIComponent('Delivery photo.png')}`, png(), 'image/png'), 'png');

  await page.getByRole('navigation').getByRole('link', { name: 'Documents', exact: true }).click();
  await page.waitForURL(/\/documents$/);
  const table = page.getByRole('table', { name: 'Documents' });
  await table.getByRole('button', { name: 'Delivery photo.png' }).waitFor();
  assert.equal(await table.locator('tbody tr').count(), 2);
  assert.equal(await page.getByTestId('documents-count').innerText(), '2 files.');

  await page.getByLabel('Search files').fill('mills');
  await page.getByTestId('documents-count').getByText('1 file.', { exact: true }).waitFor();
  await page.getByLabel('Search files').fill('nothing like this');
  await page.getByText('No files match these filters.', { exact: true }).waitFor();
  await page.getByLabel('Search files').fill('');
  await page.getByTestId('documents-count').getByText('2 files.', { exact: true }).waitFor();

  // The PDF, page by page.
  await table.getByRole('button', { name: 'Paper mills invoice.pdf' }).click();
  const viewer = page.getByRole('dialog', { name: 'Paper mills invoice.pdf' });
  await viewer.getByRole('img', { name: 'Page 1' }).waitFor();
  assert.equal(await viewer.getByTestId('viewer-page').innerText(), 'Page 1 of 2');
  assert.ok(await viewer.getByRole('button', { name: 'Previous page' }).isDisabled());
  const width1 = await viewer.locator('canvas').evaluate((c) => c.getBoundingClientRect().width);
  assert.ok(width1 > 500, `page drawn at ${width1}px`);
  // Something was drawn: the canvas is not blank white. pdf.js paints after the page is laid
  // out, so wait for the ink rather than reading the canvas once.
  const inked = await viewer
    .locator('canvas')
    .evaluate(
      (c) =>
        new Promise((resolve) => {
          const until = Date.now() + 10_000;
          const look = () => {
            const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
            for (let i = 0; i < d.length; i += 4) if (d[i] < 128) return resolve(true);
            if (Date.now() > until) return resolve(false);
            setTimeout(look, 100);
          };
          look();
        }),
    );
  assert.ok(inked, 'the PDF text was drawn');
  await viewer.getByRole('button', { name: 'Next page' }).click();
  await viewer.getByRole('img', { name: 'Page 2' }).waitFor();
  assert.equal(await viewer.getByTestId('viewer-page').innerText(), 'Page 2 of 2');
  assert.ok(await viewer.getByRole('button', { name: 'Next page' }).isDisabled());
  await viewer.getByRole('button', { name: 'Zoom in' }).click();
  assert.equal(await viewer.getByTestId('viewer-zoom').innerText(), '125%');
  await page.waitForFunction((w) => document.querySelector('[role=dialog] canvas').getBoundingClientRect().width > w * 1.2, width1);
  await viewer.getByRole('button', { name: 'Rotate' }).click();
  await page.waitForFunction(() => {
    const r = document.querySelector('[role=dialog] canvas').getBoundingClientRect();
    return r.width > r.height;
  });
  assert.equal(
    await viewer.getByRole('link', { name: 'Download' }).getAttribute('href'),
    `/api/t2t${base}/attachments/${(await call(`${base}/attachments/library?fileType=pdf`)).body.items[0].id}/content`,
  );
  await page.keyboard.press('Escape');
  await viewer.waitFor({ state: 'detached' });

  // The photo, then on to the bill it belongs to.
  await page.getByLabel('File type').selectOption('image');
  await page.getByTestId('documents-count').getByText('1 file.', { exact: true }).waitFor();
  await table.getByRole('button', { name: 'Delivery photo.png' }).click();
  const photo = page.getByRole('dialog', { name: 'Delivery photo.png' });
  await photo.getByRole('img', { name: 'Delivery photo.png' }).waitFor();
  await page.waitForFunction(() => document.querySelector('[role=dialog] img')?.naturalWidth === 40);
  assert.equal(await photo.getByTestId('viewer-page').count(), 0);
  await photo.getByRole('link', { name: 'Open Bill (draft)' }).click();
  await page.waitForURL(new RegExp(`/purchases/bills/${bill}$`));

  // The same viewer opens from the bill's attachments.
  await page.getByRole('button', { name: 'View Paper mills invoice.pdf' }).click();
  await page.getByRole('dialog', { name: 'Paper mills invoice.pdf' }).getByRole('img', { name: 'Page 1' }).waitFor();
  await page.keyboard.press('Escape');

  assert.deepEqual(consoleErrors, []);
});
