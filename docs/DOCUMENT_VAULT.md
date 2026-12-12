# Document vault

**Overview → Document vault** (`/orgs/:orgId/documents/vault`) keeps an organisation's financial
documents in one place and reads each one. DOC-001 to DOC-027.

| Piece | Where |
| --- | --- |
| Reading rules (kind, fields, validation, clauses, obligations, expiry, summary, version compare, search, review and merge) | `packages/tax-engine/src/document-intelligence.ts` |
| Records | `vault_documents` (migration `20270411100000_document_vault`); files are attachments with entity `VAULT_DOCUMENT`, so versions, duplicate checks, virus scanning and encryption at rest apply |
| Text | `ReceiptReadingService.textOf`: a PDF's text layer, or OCR (tesseract) of a photo |
| API | `apps/api/src/document-vault` at `v1/orgs/:orgId/document-vault` |

## Kinds (DOC-002 to DOC-013)

Invoice, receipt, purchase order, contract, vendor agreement, loan agreement, bank statement, tax
notice, financial statement, payroll document, audit document, compliance certificate, other. The
kind is read from the document's words; a person can set it, which confirms it. Payroll documents
are hidden from anyone without `payroll.read`, in the vault and in its attachments.

## What is read

* **OCR (DOC-014).** PDFs by their text layer; photos and scans by OCR. When OCR confidence is
  under 80%, every value read from it waits for review.
* **Classification (DOC-015)** with a confidence and the words that decided it.
* **Entity extraction and validation (DOC-016/017).** Document number, date, due date, total,
  currency, GSTIN (checksum), PAN (shape), expiry date. A due date before the document date, a
  future document date or a non-positive total is flagged.
* **Duplicates (DOC-018)** come from the attachment checks (same SHA-256).
* **Clauses (DOC-019):** term, termination, renewal, payment terms, late payment, liability,
  indemnity, confidentiality, governing law, notice.
* **Invoice matching (DOC-020)** is the bill matching and contract matching already in purchases
  and sales; vault invoices keep their numbers and totals for reference.
* **Search (DOC-021):** ranked by term rarity with financial synonyms (bill for invoice, supplier
  for vendor, rental for lease, and so on). It is keyword search with synonyms, not vector search.
* **Summary (DOC-022):** the key sentences, taken word for word. No AI writes it.
* **Version comparison (DOC-023):** a new file version is read again and compared line by line.
* **Obligations (DOC-024):** payments with amount, frequency and start date.
* **Expiry (DOC-025):** documents expiring within 60 days are listed at the top of the vault.

## Review (DOC-026/027)

Values under 80% confidence, or with a problem, show **Check this**. A person confirms, corrects
(validated) or rejects each one. A confirmed or corrected value is never replaced by a later
reading: if a new version reads it differently, both are shown under **Readings that differ** until
a person chooses.

All reading is rule-based and runs on the server; nothing is sent to an AI model. The clause and
obligation rules are not legal advice.
