# Bank connections (UX-013)

Banking → Bank connections connects an organisation's bank through a banking data provider, so
booked transactions arrive without downloading statement files. The provider built in is
**GoCardless Bank Account Data** (open banking for banks in the UK and Europe). Talk2Tax only
reads: the consent covers account details, balances and transactions, and nothing here can move
money.

> The client follows GoCardless Bank Account Data's published v2 API (token, institutions,
> end-user agreements, requisitions, account details and transactions). It is tested end to end
> against a local stand-in (`test-support/bank-data-stand-in.mjs`), not yet against the live
> service: check it with a real secret id and key before relying on it. Status: Integration pending.

## Setting it up

1. An owner or admin (`org.manage`) creates an account with the provider, makes a secret id and
   secret key in its developer settings and enters them on the page. The keys are checked with
   the provider (a token is asked for) before they are saved; a refused key is not saved. The key
   is sealed with the server's encryption key (rotated from Admin → Encryption keys, store
   "Banking data provider keys"), shown afterwards only by its last characters, and never
   recorded in the audit trail. Turning the provider off keeps the keys but stops every call.
2. Someone with `banking.manage` chooses the country (the organisation's by default), the bank and
   how many days of history to fetch (up to what that bank gives, at most 730), and chooses
   **Get consent link**. Talk2Tax makes an end-user agreement (90 days of access; details,
   balances and transactions) and a requisition with a reference `T2T-…`.
3. The account holder opens the link, signs in at the bank and approves. The bank sends them back
   to Bank connections with the reference; the page checks the connection at once. **Check with
   the bank** does the same at any time.
4. Once linked, each account at the bank is listed by its name, currency and the last 4 digits of
   its number (the full IBAN is never kept). Choose which of the organisation's bank accounts it
   feeds; the currencies must match, and one bank account can be fed by only one connected
   account. **Get transactions** fetches booked transactions for every account that feeds one.

## What is fetched, and never twice

- The first fetch for an account asks for the whole history consented to; later fetches start 3
  days before the last one, to catch transactions the bank books late.
- Each transaction is keyed by the provider's transaction id (or internal id), so fetching again
  never adds it twice. The lines go through the same checks as a bank feed (BANK-004): dates,
  amounts and currency are checked, and nothing dated on or before the account's last
  reconciliation is added.
- The description is the counterparty and the remittance text; the reference is the end-to-end id
  or entry reference. Lines arrive unmatched, and are matched and reconciled like an imported
  statement.
- Only one fetch runs at a time per connection.

## Consent

Consent lasts 90 days from when the account holder approves. The page shows when it ends and warns
in the last 14 days; connect the bank again before it ends. A rejected, expired or suspended
consent cannot fetch. Removing a connection deletes it here (the lines already fetched stay).

## Permissions and audit

| Action | Who |
| --- | --- |
| See the provider state and connections | `banking.read` |
| List banks, connect, check, link accounts, fetch, remove | `banking.manage` |
| Enter or change the provider keys | `org.manage` (owners and admins) |

Audit events: `bank_provider.added`, `bank_provider.updated`, `bank_connection.started`,
`bank_connection.refreshed`, `bank_connection.account_linked`, `bank_connection.synced`,
`bank_connection.removed`.

## Where it lives

- Engine: `packages/accounting-engine/src/bank-providers.ts` (states, consent days, fetch window,
  mapping provider transactions to feed transactions).
- API: `apps/api/src/bank-providers/` (`gocardless-client.ts`, service, controller at
  `/v1/orgs/:orgId/banking/providers`). Collections `bank_provider_settings` and
  `bank_connections` (migration `20270325100000_bank_providers`).
- Web: `apps/web/src/app/orgs/[orgId]/banking/connections/page.tsx`.
- Configuration: `BANK_DATA_API_URL`, `BANK_DATA_TIMEOUT_SECONDS` (see DEPLOYMENT.md).
- Tests: `packages/accounting-engine/test/bank-providers.test.ts`,
  `apps/api/test/bank-providers.e2e.test.ts`, `apps/web/e2e/bank-connections-flow.test.mjs`.
