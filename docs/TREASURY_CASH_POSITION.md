# Cash position (TRS-002)

Treasury → **Cash position** (`/treasury/cash-position`, `GET /v1/orgs/:orgId/treasury/cash-position`, needs `journals.read`) shows each bank and cash account as the bank last reported it, against the books.

## Where the bank balance comes from

- A **bank feed** of kind TRANSACTIONS that sends `balance` with each transaction, or of kind STATEMENT_FILE whose file gives a running balance on its lines. This gives intraday positions.
- An **imported statement** with a running balance column.

The balance is the running balance of the last line on the latest date. Lines on the same day can arrive in any order, so the last one is the line no other line on that day started from (`closingBalance` in `packages/accounting-engine/src/cash-position.ts`). If that cannot be told, the bank balance is left out rather than guessed.

## What the page shows

| Column | Meaning |
| --- | --- |
| Books | Posted journals up to today, in the account's own currency |
| Position | The bank's balance where there is one, else the books' |
| Difference | Bank less books |
| Unexplained | Difference less the net of statement lines not yet matched to the books |

A bank balance is **current** while its feed delivers within the feed's expected interval, or, for a statement, when it is dated today or yesterday. Otherwise it is **out of date**, with a note saying why. Totals are per account currency and nothing is converted.

Balances by entity across a group are on the group's cash pool page (TRS-007). Nothing here posts or moves money (TRS-028).
