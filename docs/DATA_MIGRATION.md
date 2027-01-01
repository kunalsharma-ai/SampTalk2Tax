# Data migration (MIGR-001 to MIGR-020)

**Accounting → Data migration** (`/orgs/:orgId/migrations`, API `/v1/orgs/:orgId/migrations`) brings the
books over from another accounting system. Reading needs `journals.read`; staging, mapping, posting,
discarding and reversing need `journals.post`.

## Files

Each migration reads up to three files, CSV (comma, semicolon or tab) or Excel `.xlsx` (first sheet):

| Kind | What it is |
| --- | --- |
| Opening trial balance | Every account's balance on the opening date |
| Transactions | Journal lines after it: date, entry number, account, debit/credit, optionally name, narration, tax code, currency and rate |
| Closing trial balance | The old system's balances at the end, for the reconciliation check |

The source (QuickBooks, Xero, Zoho Books, Tally, Excel, CSV) chooses the column names recognised and
the date order (QuickBooks month first, others day first). Report title rows and total rows are
skipped; Tally and QuickBooks reports that leave the date and voucher number blank on following lines
are carried down. Amounts may use Indian or Western grouping, brackets, a minus sign or Tally's
`Dr`/`Cr`. Excel dates (serial numbers) are converted. Each file's SHA-256 is kept.

Engine: `packages/accounting-engine/src/migration.ts`; the `.xlsx` reader is `apps/api/src/data-migration/xlsx.ts`
(zip directory + XML, no external library).

### Tally XML (INTG-015)

A file can also be Tally's own XML export (Gateway of Tally, Export, XML), in the UTF-16 Tally writes
or in UTF-8. It is recognised by its `ENVELOPE` and read by `packages/accounting-engine/src/tally-xml.ts`,
a linear scanner with no external library:

* **Opening or closing trial balance:** the ledger masters (List of Accounts). Each ledger gives one
  row from its `OPENINGBALANCE` or `CLOSINGBALANCE`. Tally writes debits as negative amounts.
  Ledgers with no balance are counted as left out.
* **Transactions:** the Day Book or any voucher export. Each voucher becomes one entry, named by its
  type and number (for example `Payment 7`), from its ledger entries and the accounting allocations
  of its inventory lines. Amounts written in a foreign currency (`-100.00 USD @ ₹ 83/USD = -8300.00`)
  use the converted figure. Cancelled, deleted and optional (memorandum) vouchers are left out.

The rows then go through the same Tally presets, mapping and checks as a spreadsheet. The file shows as
*Tally XML*, and what was left out is listed against it (`skipped` on the file in the API).

## Mapping (MIGR-008/009/010/014)

- **Accounts**: suggested by the same code, then the same name; headings, inactive and control
  (receivables, payables, employee claims) accounts are never targets.
- **Names** in the transactions: match to an existing contact, create a customer or vendor on posting,
  or leave as text on the line.
- **Tax codes**: each needs a tax rate or "No tax" before posting; it is written on the journal line.
  Amounts are taken as the old system recorded them.

## Checks (MIGR-011/013/015/016)

Blocking: unreadable rows, unmapped accounts or tax codes, control accounts in transactions, an
unbalanced opening trial balance, entries that do not balance in the functional currency, foreign
lines without a rate (or functional lines with a rate other than 1), transactions on or before the
opening date, dates outside an open period, existing opening balances without the explicit replace
choice, and entries already in the books (same date, total and reference from an earlier migration).
Warnings: control-account opening balances (they wait in Opening balance equity until open invoices
and bills are entered), entries in the file twice, and accounts that would not agree with the
closing trial balance.

## Preview and posting (MIGR-017/018/020)

The preview shows the opening journal and one journal per source entry (by month, first 50). Posting
sends the preview's fingerprint; if files or mapping changed since, it is refused. Posting creates
the contacts chosen, then in one transaction posts the opening balances (replacing earlier ones by
reversal) and every entry as a journal with source `MIGRATION` and reference `MIG <entry>`.

Nothing already in the books is changed. An uncommitted migration can be discarded (its staged lines
are cleared). A committed one can only be reversed: a reversing journal is posted for each journal,
dated today or the original date if later.

## Report (MIGR-019)

`GET …/report` and `…/report.csv`: files with fingerprints, every mapping decision, checks (while a
draft), journals posted with numbers, and who did what from the audit trail.

## Limits and review

At most 5,000 lines per file and 6 MB per upload. Tally XML carries no account codes, so accounts map by name, and stock items, cost centres and bill-wise details are not brought in. Open invoices and bills are brought in with
Import data or entered as documents. The column presets follow the vendors' standard report
exports; customised exports may need their headings renamed. **An accountant should review the
mapping and the reconciliation before posting.**
