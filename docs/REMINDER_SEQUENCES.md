# Payment reminder sequences (AR-024)

Sales → **Payment reminders** (`/orgs/:orgId/sales/payment-reminders`) emails customers in stages as their invoices get older, and keeps what they said back.

## Stages

Up to 5 stages, each with the number of days overdue it starts from, a tone (friendly, firm or final), a subject and an email. The days must rise from one stage to the next. The defaults are:

| Stage | From | Tone | Subject |
| --- | --- | --- | --- |
| 1 | 3 days overdue | Friendly | Friendly reminder: {currency} {total} overdue |
| 2 | 15 days overdue | Firm | Second reminder: {currency} {total} overdue |
| 3 | 30 days overdue | Final | Final reminder: {currency} {total} overdue |

Placeholders: `{customer}`, `{business}`, `{invoices}` (one line per invoice: number, due date, days overdue, balance), `{total}`, `{currency}`, `{days_overdue}` (the oldest). Any other `{...}` is refused when saving.

## Who gets what

- Only posted invoices past their due date with something still owed count. Invoices with an open dispute are left out.
- Each stage goes once per invoice. A customer gets **one email** at a time, at the highest stage any of their invoices has reached and not yet had, listing every overdue invoice in that currency.
- A customer who **promised to pay** is not reminded until the promised date has passed.
- A customer with no email address, or who opted out of email or is outside the communication policy (Settings → Communication policy), is **skipped** and recorded, at most once a day.
- A message the mail server refuses is recorded as **failed** and tried again on the next run.

## Sending

- **Send now** sends what is due at once.
- With **Send reminders automatically** ticked, the background runner *Payment reminders* sends every `REMINDER_SEQUENCE_RUNNER_INTERVAL_SECONDS` (default 3600; 0 turns it off). Turning it on needs a mail server (Settings → Integrations, or `SMTP_URL` as a fallback).
- Sending takes a lease per organisation, so two servers, or Send now during a background run, never email a customer twice.

## Replies

Record what a customer said: promised to pay (with a date), disputes the invoice, says already paid, or other. A promise is shown as **open** until its date, then **kept** if nothing overdue is left, otherwise **broken**, and reminders start again. To stop reminders for a disputed invoice, raise the dispute in Sales → Disputes.

## Records and permissions

- Needs the `collections.manage` permission.
- Collections: `reminder_sequences` (one per organisation), `sequence_reminders` (every reminder sent, failed or skipped; never changed or deleted) and `customer_replies` (never changed). Migration `20270323100000_reminder_sequences`.
- Audit events: `reminder_sequence.saved`, `reminder_sequence.reminder_sent`, `reminder_sequence.reminder_failed`, `reminder_sequence.reminder_skipped`, `customer_reply.recorded`.
- Reminders do not change invoices or the books. No AI model is used; AI-drafted reminders with approval are on the Collections page.

## API

| Method | Path | |
| --- | --- | --- |
| GET | `/v1/orgs/:orgId/collections/sequence` | Stages, on/off, who is due today, latest reminders and replies |
| PUT | `/v1/orgs/:orgId/collections/sequence` | `{ enabled, stages }` |
| POST | `/v1/orgs/:orgId/collections/sequence/send` | Send what is due now |
| GET | `/v1/orgs/:orgId/collections/replies?contactId=` | Replies, with promise outcome |
| POST | `/v1/orgs/:orgId/collections/replies` | `{ contactId, kind, promisedFor, note }` |

Tests: `packages/accounting-engine/test/reminder-sequence.test.ts`, `apps/api/test/reminder-sequences.e2e.test.ts`, `apps/web/e2e/payment-reminders-flow.test.mjs`.
