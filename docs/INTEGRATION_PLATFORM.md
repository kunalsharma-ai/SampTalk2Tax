# Integration platform (connected apps)

**Governance → Connected apps** (`/orgs/:orgId/settings/connected-apps`) connects Talk2Tax to
accounting, CRM, commerce, payment, productivity and AI systems. INTG-001, INTG-038 to INTG-049.
The AI key and mail server keep their own page ([INTEGRATIONS.md](INTEGRATIONS.md)); bank
connections are under Banking ([BANK_CONNECTIONS.md](BANK_CONNECTIONS.md) and [BANK_FEEDS.md](BANK_FEEDS.md)).

## Pieces

| Piece | Where |
| --- | --- |
| Connector catalogue, scopes, mapping, error classes, retry and rate-limit timing, reconciliation | `packages/accounting-engine/src/integration-platform.ts` |
| Connections, sync runs, record links | `integration_connections`, `integration_sync_runs`, `integration_links` (migration `20270410100000_integration_platform`) |
| API | `apps/api/src/integration-platform` at `v1/orgs/:orgId/integration-platform` (`org.manage`) |
| Sandbox adapter | `apps/api/src/integration-platform/sandbox-adapter.ts` |

## Requirements

* **Authentication (INTG-038).** A live connection stores the provider's API key or OAuth access
  token sealed with AES-256-GCM (the same key as other integration secrets). Only the last four
  characters come back. The audit trail records that it changed, never the value.
* **Scope-based permissions (INTG-039).** Each connector lists the scopes it may be granted. A sync
  of customers needs `customers:read`, vendors `vendors:read`; without it the API answers 403
  `SCOPE_MISSING`.
* **Data mapping (INTG-041).** Each connection maps provider fields (dot paths such as
  `address.city`) onto contact fields, with a clean-up (as sent, trim, upper or lower case).
  Something must map to the name.
* **Sync history (INTG-042).** Every run keeps its attempts, counts (read, created, matched,
  updated, unchanged, failed) and per-record errors.
* **Retry logic (INTG-043).** Rate limits and outages are tried again up to three more times,
  waiting 1, 2, 4 seconds or the provider's Retry-After (at most 60).
* **Rate-limit handling (INTG-044).** A connection keeps under its requests a minute (at most the
  provider's). Over it, a sync is refused with 429 `SYNC_RATE_LIMITED` and the seconds to wait.
* **Error handling (INTG-045).** Failures are classed AUTH, PERMISSION, RATE_LIMIT, TRANSIENT,
  VALIDATION or PERMANENT. AUTH and PERMISSION stop the run and mark the connection Needs
  attention. A record that does not fit fails alone; the rest of the run carries on.
* **Reconciliation (INTG-046).** Each provider record against the contact it was imported as:
  matches, changed at the provider, changed here, changed on both sides, not imported, removed at
  the provider, removed here. A sync brings in provider changes (the provider wins on a record it
  changed) and keeps changes made here to records the provider did not change.
* **Sandbox adapters (INTG-049).** Every connector can run in the sandbox, which answers like the
  provider with fixed records. The sandbox tools change or remove a record and make the next call
  fail with a rate limit, an outage or an expired sign-in.

## Matching existing contacts

A provider record not linked yet is linked to an active contact of the same role with the same
name (ignoring case) instead of creating a duplicate. Only the contact's empty fields are filled.

## Live connectors

The named connectors (QuickBooks, Xero, Zoho Books, NetSuite, Dynamics 365, Salesforce, HubSpot,
Shopify, WooCommerce, PayPal, Adyen, Microsoft 365, Google Workspace, Slack, Teams, OpenAI, Gemini
and the rest of the catalogue) are in the catalogue and run in the sandbox. A live connection
stores its credential, but its sync answers 409 `LIVE_SYNC_PENDING` until that provider's client
is built and tested against the provider's own sandbox with real credentials.
