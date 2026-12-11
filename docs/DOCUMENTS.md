# Documents library and document viewer (NAV-034, DS-018)

## Documents (NAV-034)

Overview → Documents (`/orgs/:orgId/documents`) lists every file attached across the books: invoices and bills, receipts and payments, journals, bank lines, expense claims and unmatched receipts, onboarding files, audit evidence and compliance documents.

- API: `GET /v1/orgs/:orgId/attachments/library?search&fileType=pdf|image&recordType&limit` (org.read). It returns the newest version of each file in use (removed files and replaced versions are left out), newest first, with the record each belongs to and a link to it.
- Only files on records the caller may see are listed. The same record-level checks as the attachment routes decide this (a bill's files need purchases.read, a claim's are the claimant's or finance's, and so on); a file on a record the caller may not see is left out, not named.
- The search is plain text: every word must appear in the file name or the record name. It is matched in memory, never turned into a pattern.
- One request looks through the newest 1,000 files; the page says so when there are more.

## Document viewer (DS-018)

`apps/web/src/components/document-viewer.tsx` opens a PDF or an image in the app without downloading it. It is used on the Documents page and on every record's Attachments card ("View").

- PDFs are drawn page by page by pdf.js (Apache-2.0) onto a canvas: previous and next page, page count, zoom (50% to 300%), actual size, rotate. XFA forms are off, and pdf.js 6 never evaluates code from a file. pdf.js is loaded only when a PDF is opened.
- Images are shown as they are, with the same zoom and rotate.
- The bytes come from the attachments content route, which checks the caller may see the record and serves files with a sandboxing Content-Security-Policy.
- Download, and a link to the record the file belongs to, sit in the viewer's toolbar.

Tests: `apps/api/test/documents-library.e2e.test.ts` and `apps/web/e2e/documents-library-flow.test.mjs`.
