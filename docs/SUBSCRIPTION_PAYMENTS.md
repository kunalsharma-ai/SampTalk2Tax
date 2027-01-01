# Paying for a subscription online

M9 slice 3. Organisations pay for their Talk2Tax plan online. Payments go through Razorpay (for India) or Stripe (for other countries). Each payment produces a tax invoice. Renewals and reminders run on their own. This is Talk2Tax's own billing and never touches an organisation's books (SUBS-032).

## Setting it up (Platform admin → Payments)

A super admin sets everything up in the app. Nothing is set in server environment variables.

- **Seller details**: the legal name, address, country, GSTIN (optional; its first two digits give the state), billing email, GST rate (default 18%), SAC code (default 998314) and invoice number prefix (default `T2T`). Invoices cannot be issued until these are saved.
- **Gateways**: Razorpay and Stripe. For each gateway, enter:
  - test or live mode;
  - the currencies it takes (INR, USD); each currency is paid through exactly one enabled gateway;
  - the keys: for Razorpay, the key id and key secret; for Stripe, the secret key. Keys are checked against the mode: `rzp_test_`/`rzp_live_`, `sk_test_`/`sk_live_` (or `rk_` for a restricted key);
  - the webhook secret.

  Secrets are sealed with AES-256-GCM using the same key as organisation integrations (`INTEGRATIONS_ENCRYPTION_KEY`, or one derived from `JWT_SECRET`). They are never returned; only their last four characters are shown. **Test connection** calls the gateway with the stored key (Stripe `GET /v1/balance`, Razorpay `GET /v1/payments`) and records the answer.
- **Webhook address** to enter at the gateway: `APP_URL/api/webhooks/payments/razorpay` or `…/stripe`. The page shows it, with the events to choose:
  - Razorpay: `payment_link.paid`;
  - Stripe: `checkout.session.completed` and `checkout.session.async_payment_succeeded`.

  The web app passes the exact bytes and the signature headers to `POST /v1/billing/webhooks/:provider`.

## What paying buys

`checkoutPlan` in `packages/accounting-engine/src/subscription-billing.ts` decides what a payment buys:

| Situation | Kind | Charged | Period |
|---|---|---|---|
| Trial, or after a trial, a lapse or a cancellation | NEW | plan price | from the end of a running trial (no trial days lost), otherwise from now |
| Paid period (grace included), same plan and billing | RENEWAL | plan price | straight after the current period |
| Paid period, dearer plan, same billing | UPGRADE | the difference for the days left | ends with the current period |
| Paid period, cheaper plan or other billing | scheduled | nothing now | the renewal invoice is for the new plan |

Plan prices exclude tax. **GST** is charged only when the supplier is in India and has a GSTIN:

- customer in the supplier's state, or with no state on record (the place of supply is then the supplier's location): CGST and SGST at half the rate each;
- customer in another state: IGST;
- customer outside India: no GST, because this is an export of services, zero-rated under a bond or letter of undertaking. The invoice prints that endorsement.

A supplier outside India, or one not registered for GST, charges no tax, and the invoice says so. A customer's GSTIN and state come from its GST registration in Talk2Tax.

## The flow

1. An owner or admin chooses a plan on **Settings → Subscription**. The page shows the period, the subtotal, each tax line and the total (`GET …/subscription/quote`).
2. **Pay now** (`POST …/subscription/checkout`):
   - issues an unpaid invoice, called a payment request (reference `PR-XXXXXXXX`);
   - voids any earlier unpaid one and ends its checkout at the gateway;
   - creates a Stripe Checkout Session (open for 23 hours) or a Razorpay Payment Link (open for 7 days);
   - sends the customer to the gateway's page. Card and UPI details never reach Talk2Tax.
3. The payment counts only when the gateway confirms it, in one of two ways:
   - a signed webhook. Stripe is verified with an HMAC-SHA256 of `t.body` and refused if more than 5 minutes old. Razorpay is verified with an HMAC-SHA256 of the body. Each notice is handled once, by its event id, and every notice is logged, including refused ones.
   - asking the gateway (`POST …/invoices/:id/check`). The page does this when the customer comes back, so a late webhook does not leave them waiting.
4. `markPaid` then runs once, under a row lock:
   - it checks that the amount and currency match. A mismatch, or a payment on a replaced invoice, is recorded and not applied;
   - it gives the tax invoice number, `PREFIX/YY-YY/NNNNN`: one series per Indian financial year, at most 16 characters, consecutive;
   - it moves the subscription on.

   Paid and void invoices cannot be changed or deleted (a database trigger enforces this).
5. The invoice page is printable or can be saved as a PDF. It shows the seller and buyer, both GSTINs, the place of supply, the SAC code, the tax lines and the payment reference.

## Renewals and reminders

The renewal runner checks every `BILLING_RUNNER_INTERVAL_SECONDS` (default 3600; 0 turns it off). Staff can also start it with **Issue due renewals now** on Platform admin → Invoices.

- **Renewal invoices**: a renewal invoice is issued 7 days before the paid period ends. It uses the scheduled plan if there is one and the organisation's members fit it. Cancelled subscriptions do not renew.
- **Reminders**: each reminder is sent once per invoice. The stages are:
  - upcoming: the last 7 days of the period;
  - due: grace has started;
  - final: 2 days before grace ends;
  - lapsed: the books are now read-only.

  Reminders are emailed to the owners and admins through the organisation's email set-up (Settings → Integrations, or the server's fallback). Each reminder is recorded in the subscription history, with whether it was emailed.
- **Late payment**: a renewal paid after grace has ended starts from the day it is paid, so read-only days are not charged.

## Platform admin → Invoices

This page lists every invoice. Staff can:
- record a payment received by bank transfer or cheque, with its reference;
- void an unpaid invoice, with a reason;
- ask the gateway about a payment;
- see the latest gateway notices and their outcomes.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `BILLING_RUNNER_INTERVAL_SECONDS` | 3600 | How often renewals and reminders are checked |
| `PAYMENTS_TIMEOUT_SECONDS` | 20 | How long to wait for a gateway |
| `PAYMENTS_STRIPE_API_URL`, `PAYMENTS_RAZORPAY_API_URL` | the real APIs | Point at the local stand-in in tests and previews only |

## Tests

- Engine: `test/subscription-billing.test.ts`, 11 tests covering checkout kinds, GST, invoice numbers, minor units and reminder stages.
- API: `test/subscription-payments.e2e.test.ts`, 9 tests. They run the real gateway code against `test-support/payments-stand-in.mjs`, a local imitation of the Stripe and Razorpay endpoints that serves a test payment page and sends correctly signed webhooks. They cover:
  - set-up and key sealing;
  - a Razorpay payment with GST confirmed by webhook;
  - an upgrade and a scheduled downgrade;
  - a forged signature;
  - a Stripe export confirmed by asking the gateway;
  - duplicate and stale webhooks;
  - a wrong amount;
  - renewals, reminders and a manual payment;
  - paying an open renewal online.
- Browser: `e2e/subscription-payments-flow.test.mjs`. An admin sets up the seller details and Razorpay in the UI. An owner pays on the stand-in page, the webhook comes back through the web app, and the owner sees the tax invoice.

## Coupons (SUBS-024)

Platform administrators create coupons under Platform admin → Coupons. An organisation's owner or admin enters the code at checkout.

- **Terms.** A coupon is a percentage off (0.01 to 99.99%, any currency) or a fixed amount off in one currency. It covers the first 1 to 36 payments, or every payment. It can be limited to some plans, to monthly or annual billing, to a number of organisations, and to a last day for new organisations to start using it (the end of that day in India). Terms cannot change once a coupon exists; switch it off and create another.
- **Before tax.** The discount comes off what the checkout charges (the plan price, or the upgrade charge for the days left), and GST is worked out on what remains. The invoice keeps the list price, the discount, the coupon code and the taxable value, and none of them can change afterwards. The tax invoice prints "Less: coupon CODE" and the taxable value.
- **Never to nothing.** A coupon that would leave nothing to pay is refused at checkout. A free plan is a complimentary subscription instead.
- **Starts when paid.** The organisation starts using the coupon when the first discounted invoice is paid. From then on the coupon stays with the subscription. Renewal invoices issued by the billing runner, and later checkouts, apply it automatically while it has payments left and fits the plan, billing and currency. A renewal for another plan the coupon does not cover is charged in full, and the quote says why.
- **Who can use it.** Switching a coupon off, its last day passing, or reaching its number of organisations stops new organisations from using it. Organisations already using it keep it for the payments left. Each organisation can start using a coupon once.
- **Platform admin → Coupons** lists each coupon with the organisations using it, how many payments it has taken money off, what it has taken off paid invoices per currency, and the payments left. Creating a coupon and switching one off or on are audited (`platform.coupon_created`, `platform.coupon_switched_off`, `platform.coupon_switched_on`).
- **API.**
  - `GET /v1/orgs/:orgId/subscription/quote?plan=&interval=&coupon=` returns `amount` (before the coupon), `discount`, `coupon`, `couponNote` and `subtotal` (the taxable value).
  - `POST /v1/orgs/:orgId/subscription/checkout` accepts `{ plan, interval, coupon? }`.
  - `GET /v1/admin/coupons` and `POST /v1/admin/coupons` need `platform.read` and `platform.manage`.
  - `POST /v1/admin/coupons/:id/active { active }` needs `platform.manage`.
  - Refusals: 422 `COUPON_NOT_FOUND`, `COUPON_NOT_VALID` (with the reason) or `COUPON_TOO_LARGE`.
- **Promotions (SUBS-025).** A coupon marked *apply automatically* is a promotion. It is shown beside the plans it fits, with its last day, and taken off at checkout without a code, for organisations that have not used it before. When several promotions fit, the one that takes the most off that charge applies. Promotions never stack: a code entered, or a coupon the subscription is already using, comes first. A promotion is not applied to renewal invoices the billing runner issues, only at checkout; once paid it stays with the subscription like any coupon, for the payments it covers. Switching it off removes it from the plans.
- **Tests.** Engine: `packages/accounting-engine/test/coupons.test.ts`. API: `apps/api/test/subscription-coupons.e2e.test.ts` (checkout, limits, renewals until the payments are used up, the admin list, switching off, promotions). Browser: `apps/web/e2e/subscription-coupons-flow.test.mjs`.

## Add-on modules (SUBS-017)

A module a plan does not include can be bought on top of it for its own price. The modules are payroll, foreign currencies (exchange rates and revaluation) and group consolidation. The AI assistant is not an add-on, because what it may use is set by a plan's monthly AI requests.

- **Prices.** Platform administrators price each add-on under Platform admin → Plans → Add-on modules: monthly and annual, in INR and USD. A module without a price is not offered. Switching one off stops new purchases; organisations that have it keep it at its price until they remove it. Changes are audited (`platform.add_on_saved`).
- **Buying.** At checkout the owner ticks the add-ons the chosen plan does not include. The invoice's list price is the plan's price plus the add-ons'. The invoice keeps each add-on with its price, and the tax invoice lists them under the plan line. Coupons and promotions apply to the whole amount.
- **Changing.** Adding a module during a paid period is an upgrade, charged for the days left like a dearer plan. Removing one, like a cheaper plan, takes effect at the renewal: the module stays until the end of the period paid for. Renewal invoices carry the subscription's add-ons, or those chosen with a scheduled change. An add-on the new plan already includes is dropped.
- **Access.** A module can be used if the plan or an add-on includes it. The same rule applies to the API's module check (`FEATURE_NOT_IN_PLAN`) and the menu.
- **API.**
  - `GET /v1/orgs/:orgId/subscription/quote?…&addOns=PAYROLL,MULTI_CURRENCY`, and `POST …/checkout` and `POST …/request` with `addOns: []`.
  - The subscription returns `addOns`, `features` (plan and add-ons) and `addOnOffers`.
  - `GET /v1/admin/add-ons`, and `PUT /v1/admin/add-ons/:feature { prices, isActive }` (platform.manage).
  - Refusal: 422 `ADD_ON_INVALID`.
- **Tests.** Engine: `packages/accounting-engine/test/add-ons.test.ts`. API: `apps/api/test/subscription-add-ons.e2e.test.ts`. Browser: `apps/web/e2e/subscription-add-ons-flow.test.mjs`.

## Extra entities (SUBS-021)

An owner of several organisations, such as a group's companies or branches registered separately, can put the others on one paid subscription instead of paying a plan for each.

- **Price.** Platform administrators set the price of an extra entity under Platform admin → Plans → Extra entities. It has a monthly and an annual price in INR and USD, and the most entities one subscription may cover (1 to 200, default 10). Until a price is saved and marked offered, extra entities are not offered. Switching the offer off stops new entities being added; those already covered stay. Changes are audited (`platform.entity_add_on_saved`).
- **Adding.** On Settings → Subscription, the **Other entities** card lists the other organisations the person owns, each with whether it can be added.
  - Only someone who owns both organisations can add one.
  - The paying organisation must be on a paid or complimentary plan, with no enterprise contract, and must not itself be covered.
  - The organisation added must not already be covered, must not pay for others, and must not have its own contract, complimentary plan or paid period still running. A trial, or a plan that has run out, is fine.
- **What the entity gets.** Its own subscription then mirrors the paying one: the plan, the add-on modules, the status and the period, at a price of 0.00 with the reference "Covered by …". Every check of modules (`FEATURE_NOT_IN_PLAN`), limits and read-only access treats it as on that plan. While covered, it cannot choose a plan of its own (409 `COVERED_BY_ANOTHER`).
- **Charging.** Each covered entity is one line, "Extra entity: name", on the paying organisation's renewal invoices, at the price for the subscription's currency and interval. The line sits among the add-on lines, so the list price, coupon and tax include it. An entity added during a period is first charged on the next renewal. The covered organisation gets no renewals of its own.
- **Following the paying subscription.** When the paying subscription is paid for (a new period, a renewal or an upgrade), activated, cancelled or made complimentary by Talk2Tax, the covered subscriptions change with it. If the paying one lapses, they lapse on the same day.
- **Taking off.** An owner or admin of the paying organisation can take an entity off, or the covered organisation can leave. Either way it runs to the end of the period already paid for, as a cancelled plan, and then needs a plan of its own. It can request one straight away.
- **Enterprise contracts.** A contract cannot start for an organisation that is covered (409 `COVERED_BY_ANOTHER`) or that pays for entities (409 `COVERS_ENTITIES`).
- **Records.**
  - `entity_pricing` holds one row with the price.
  - `entity_coverage` holds one row per covered organisation (unique), with the paying organisation, who added it and when.
  - Subscription history shows `ENTITY_ADDED` and `ENTITY_REMOVED` on the paying side, and `COVERED` and `COVER_ENDED` on the covered side.
  - The audit trail records `subscription.entity_added`, `.covered`, `.entity_removed` and `.cover_ended`.
- **API.**
  - `GET /v1/orgs/:orgId/subscription/entities` (org.read) returns the offer, the entities with their price, `renewalTotal`, `coveredBy` and `candidates` with the reason each cannot be added.
  - `POST …/entities { orgId }` and `DELETE …/entities/:entityOrgId` (org.manage), and `DELETE /v1/orgs/:orgId/subscription/covered-by` (org.manage). These work while the books are read-only.
  - `GET|PUT /v1/admin/entity-add-on { prices, isActive, maxEntities }` (platform.read / platform.manage).
- **Tests.** Engine: `packages/accounting-engine/test/multi-entity.test.ts`. API: `apps/api/test/multi-entity.e2e.test.ts`. Browser: `apps/web/e2e/multi-entity-flow.test.mjs`.

## Extra AI requests (SUBS-018)

Once this month's AI requests in its plan run out, an organisation can buy a pack of extra requests instead of moving to a larger plan.

- **Packs.** Platform administrators add packs under Platform admin → Plans → AI request packs. Each pack has a name, a number of requests (10 to 1,000,000) and a price in INR and USD before tax. A pack's requests and prices never change (the `ai_credit_packs` guard refuses it). To change them, stop offering the pack and add another. Creating and withdrawing a pack are audited (`platform.ai_credit_pack_created`, `…_offered`, `…_withdrawn`).
- **Buying.** Owners and administrators (`org.manage`) choose a pack under Governance → Usage and see its total with GST. They then pay on the gateway's page and come back to Usage. Buying is open during the trial or a paid period, on a plan with a monthly AI limit (not one without a limit) that includes the AI assistant.
  - The purchase is a subscription invoice of kind `CREDITS` with the pack (`creditPack`). The tax invoice is numbered in the same series and shows the pack as its line. Coupons do not apply to packs.
  - An unpaid pack invoice and an unpaid plan invoice can both be open: buying a pack never voids the plan's renewal, and a plan checkout never voids a pack. Renewals ignore pack invoices.
- **Granting.** When the payment is confirmed, a row in `ai_credit_grants` records the pack's requests, valid for 365 days from the payment. The row is append-only, one per invoice. The subscription itself does not change.
- **Using.** An AI request answered while the plan's requests for the month last counts against the plan, as before. Past them, each answered request is recorded with the grant it came from (`usage_events.creditGrantId`): the unexpired pack with requests left that expires first. A pack's requests left are its requests minus those records. The AI check (`AI_CREDITS_USED_UP`) refuses only when the plan's requests and every pack are used up. As with the plan, requests already running finish, so a pack can be passed by a request or two. Its requests left never show below zero.
- **Not refunded.** Requests left in a pack when it expires are not refunded.
- **API.**
  - `GET /v1/orgs/:orgId/subscription/credits/quote?pack=:id` returns the subtotal, tax lines, total, expiry and `payOnline`.
  - `POST /v1/orgs/:orgId/subscription/credits/checkout { pack }` returns the payment page.
  - `GET /v1/orgs/:orgId/usage` returns `ai.extra` (requests from packs this month) and `credits` (`balance`, `bought`, `packs` in the organisation's currency).
  - `GET /v1/admin/ai-credit-packs`, `POST /v1/admin/ai-credit-packs { name, requests, prices }`, and `POST /v1/admin/ai-credit-packs/:id/active { active }`.
  - Refusals: 422 `CREDIT_PACK_INVALID` and `CREDIT_PACK_NOT_FOUND`; 409 `CREDITS_NOT_AVAILABLE` and `CREDITS_NOT_NEEDED`.
- **Tests.** Engine: `packages/accounting-engine/test/ai-credits.test.ts`. API: `apps/api/test/subscription-ai-credits.e2e.test.ts`. Browser: `apps/web/e2e/subscription-ai-credits-flow.test.mjs`.

## Not yet

- Checked against real Razorpay and Stripe test accounts (INTG-007, INTG-009 are marked Integration pending).
- Automatic charging of saved cards, UPI AutoPay or e-mandates. Renewals are paid by the customer.
- Refunds and credit notes. A payment on a replaced invoice is flagged for staff to refund at the gateway.
- Usage-based charges. Multi-entity add-ons (SUBS-021). Coupons on scheduled plan changes: a change that takes effect at the renewal is not charged now, so no coupon is entered with it.
- Tax for suppliers outside India (VAT, sales tax).
