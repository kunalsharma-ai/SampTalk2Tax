# Bank account verification (INTG-005)

Before a vendor is paid, someone checks their bank details. Talk2Tax already asks a second person
to verify every change to a vendor's bank account (AP-017, see [PAYMENT_BATCHES.md](PAYMENT_BATCHES.md)).
Bank account verification adds evidence to that step. It asks the bank, through the organisation's
own RazorpayX account, whether the account is active and whose name it is held in.

## Setting it up

Go to **Settings → Connected apps → Bank account verification**. Only owners and admins
(`org.manage`) can open this card. Enter:

- the RazorpayX **key id** and **key secret**. The secret is sealed with the server's encryption
  key, is never returned, and is re-sealed when the encryption key rotates (store
  `bank-verification`);
- the **RazorpayX account number** that pays the small verification credit. Screens show only its
  last four digits.

You can leave the secret or the account empty to keep the saved one. You can turn checking off or
remove the keys at any time. Each change is written to the audit trail as
`bank_verification.settings_added`, `_updated` or `_removed`.

API: `GET|PUT|DELETE /v1/orgs/:orgId/bank-verification/settings`.

## Checking a vendor's account

On the vendor's page, the **Bank details** card has a **Checks with the bank** section. Anyone who
can edit bank details (`contacts.manage`) or verify them (`approvals.decide`) can press
**Check with the bank**. Only Indian accounts with an IFSC can be checked.

1. Talk2Tax asks RazorpayX for a fund account validation of the account number, IFSC and the
   account holder entered. RazorpayX credits the account with ₹1 from your RazorpayX account.
2. The bank usually answers within seconds. If it has not answered yet, the check shows
   **Waiting for the bank**, and **Ask again** reads the answer later.
3. The result is one of:
   - **Active**: the bank also gives the name it holds for the account. Talk2Tax compares that
     name with the account holder entered and shows **Name matches**, **Name partly matches** or
     **Name does not match**. The comparison ignores case, punctuation and words such as
     Pvt/Private, Ltd/Limited, M/s and LLP, and it accepts initials.
   - **Not valid**: the bank says the account does not exist or cannot take credits.
   - **Could not check**: the provider refused or could not be reached. The reason is shown.

A check belongs to the bank details as they stood when it ran. After the details change, older
checks are marked *earlier details*.

**A check never verifies the details.** The second person still marks them verified after
confirming them with the vendor; a matching name is evidence for that step. A name that does not
match shows a warning to confirm with the vendor first.

## What is stored

Talk2Tax keeps only the last four digits of the account number, the IFSC, the name entered, the
name the bank holds, the result and who asked. The full account number goes only to RazorpayX. The
audit trail records `vendor_bank_details.check_requested` and `vendor_bank_details.checked`, each
with the account's last four digits only.

API: `GET|POST /v1/orgs/:orgId/contacts/:contactId/bank-details/checks` and
`POST .../checks/:checkId/refresh`. Reading needs `purchases.read`.

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `BANK_VERIFY_API_URL` | `https://api.razorpay.com/v1` | The RazorpayX API. Tests point it at `test-support/bank-verify-stand-in.mjs`. |
| `BANK_VERIFY_TIMEOUT_SECONDS` | `20` | How long to wait for RazorpayX. |

## Status

*Integration pending.* The client follows RazorpayX's fund account validation API and has been
tested against a local stand-in. No live RazorpayX key has been tried yet.
