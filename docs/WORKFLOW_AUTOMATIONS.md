# Workflow automations and tasks (M5, slices 1 and 2)

**Automations** let owners and admins say: *when* something happens in the books, a schedule comes round, or an invoice or bill reaches a date, *only if* some conditions hold, *do* these things. A workflow can:

* **give someone a task**, linked to the record it is about;
* **send an email** to everyone with a role, one member, or the customer or vendor the record is about;
* **send a webhook**, a signed HTTP POST, to another system such as a CRM, a chat tool or an internal service.

**Tasks** are a shared to-do list. People give tasks to each other, and automations give tasks too. Each member sees the tasks given to them or to their role.

| Part | Where |
|---|---|
| Rules: triggers, facts, conditions, validation, templates, retry schedule | `packages/accounting-engine/src/workflows.ts` |
| Runner, schedules, webhook and email delivery | `apps/api/src/workflows/workflow-runner.service.ts`, `workflow-facts.ts`, `webhook.ts`, `email.ts` |
| Workflows: building, versions, testing, run log, retry | `apps/api/src/workflows/workflows.service.ts`, `workflows.controller.ts` |
| Tasks | `apps/api/src/tasks` |
| Web | **Governance → Automations** (`apps/web/src/app/orgs/[orgId]/automations`) and **Overview → My tasks** (`…/tasks`) |
| Database | Migrations `20261102120000_workflow_automations`, `20261102150000_workflow_schedules_email` |
| Tests | `packages/accounting-engine/test/workflows.test.ts`, `apps/api/test/workflows.e2e.test.ts`, `apps/api/test/workflow-schedules.e2e.test.ts`, `apps/api/test/webhook.test.ts`, `apps/web/e2e/automations-flow.test.mjs`, `apps/web/e2e/automations-schedule-email.test.mjs`, `apps/web/test/workflow-flow.test.ts`, `apps/web/e2e/workflow-visual-builder-flow.test.mjs` |
| Local SMTP server for tests | `test-support/smtp-stand-in.mjs` |

## Triggers and their facts

Each trigger offers **facts**: the values that conditions test and that task titles can use as `{{placeholders}}`. Facts are read from the record as it is when the runner handles the event. Money is a decimal string in the organisation's currency, such as `150000.00`.

| Trigger | Starts on | Facts |
|---|---|---|
| An invoice is posted | `document.posted` for an invoice | number, contactName (customer), total, issueDate, dueDate, reference |
| A bill is posted | `document.posted` for a bill | number, contactName (vendor), total, issueDate (bill date), dueDate, reference (vendor invoice number) |
| An invoice or bill is voided | `document.voided` (all four kinds) | kind, number, contactName, total, reason |
| A customer payment is received | `payment.recorded`, receipts | number, contactName, amount, date, reference |
| A vendor is paid | `payment.recorded`, payments | number, contactName, amount, date, reference |
| A manual journal is posted | `journal.posted`, `journal.created_and_posted` for MANUAL journals only | number, date, total (debits), memo, postedBy |
| An expense claim is submitted | `expense_claim.submitted` | number, claimant, total, title |
| An alert opens | `alert.opened`: a new alert, or one that cleared and came back | severity, check, title, amount (at stake) |

Credit notes and vendor credits being posted, and journals made by other modules (invoices, payments, payroll and so on), start nothing.

The invoice, bill, receipt and payment triggers also offer **contactEmail**, the email address saved on the customer or vendor.

### Schedule triggers

| Trigger | Settings | Acts | Facts |
|---|---|---|---|
| On a schedule | Every day, every week on a weekday, or every month on day 1–28; at a time, India time | Once each time the schedule comes round | date, weekday, overdueReceivables, overduePayables, receivablesOutstanding, payablesOutstanding (as of that date; open amounts on posted invoices and bills, overdue meaning due before the date) |
| An invoice is overdue | 1–365 days after the due date | Once per invoice, on the day it is that many days overdue and still has something to pay | number, contactName, contactEmail, total, balance (still to pay), issueDate, dueDate, reference |
| A bill is due soon | 0–90 days before the due date | Once per bill, on the day it is that many days from due and still has something to pay | number, contactName, contactEmail, total, balance, issueDate, dueDate, reference |

* **No backlog.** A schedule trigger acts only on times and dates from when the workflow was last turned on (`activated_at`). Turning on "3 days overdue" does not email every invoice that was already 3 or more days overdue; it emails each invoice that reaches 3 days from then on. An invoice posted late, whose day already passed while the workflow was on, is picked up on the next pass.
* **Once per occurrence.** Each run of a schedule trigger has an occurrence key, `at:<time>` for a schedule and `doc:<document id>:<days>` for a date trigger, and a unique index allows one live run per workflow and key. Turning a workflow off and on again never repeats a reminder for the same document and days. Changing the number of days makes a different key, so the same invoice can be reminded again at the new number of days.
* **Paid in full means no run.** The open amount is the total less allocations of receipts, payments and credits, as of that India date. Voided documents are left out.
* If the API was down when a schedule came round, the next pass acts on the latest time it came round (once), not on every time missed.
* Times are India time (UTC+05:30, no daylight saving). The workflow page shows when a schedule comes round next.

## Conditions

With two or more conditions, the workflow says whether **all of them** must hold (the default) or **any one** is enough. With no conditions, the workflow acts every time.

### Either/or: the otherwise branch (WFLOW-005)

A workflow with at least one condition can have **otherwise** actions: up to five, done instead of the main actions when the conditions do not hold. For example, *when an invoice is posted, if the total is at least ₹1,00,000 or the customer contains "Banyan", give a review task; otherwise give a spot-check task*.

* The otherwise actions are the same kinds as the main ones (task, email, webhook) and are checked the same way. Their problems are named *Otherwise action 1*, and so on.
* Each run records its **branch**: `THEN` when the conditions held, `OTHERWISE` when the otherwise actions ran, and none when nothing ran (*Conditions not met*). The run log and the run details show it, and a test says which branch the event would take.
* The match (`ALL` or `ANY`) and the otherwise actions are part of the version, so changing either makes a new version. Versions saved before branches existed read as `ALL` with no otherwise actions.
* Not supported: nested groups such as *A and (B or C)*, and more than two branches. Use two workflows for those.

| Fact type | Tests |
|---|---|
| Money | is more than, is at least, is less than, is at most, is. Compared as decimals, never as floating-point numbers |
| Text | is, is not, contains, does not contain, is empty, is not empty. Case and surrounding spaces are ignored |
| Choice (kind, severity) | is one of, is not one of |
| Date | is before, is after, is |

## Actions

A workflow has one to five actions, carried out in order.

* **Create a task.**
  * Title and details with `{{fact}}` placeholders. A missing value shows as "—".
  * The task is for **everyone with a role** (Owners, Admins, Accountants, Approvers, Viewers) or for **one member**.
  * Optionally **due** 0–365 days after the event, in India time.
  * The task is created in the same transaction as the run.
  * If the member has left the organisation, that action fails with a reason. The rest of the run still happens.
  * Optionally **escalated** (WFLOW-008): if the task is still open a set number of days (1–90) after it is due (after it was created, when it has no due date), everyone with the chosen role gets a task "Escalated: <title>" with a link to the same record. It escalates once. Closing the task in time stops the watch. The runner checks every pass, in India time, and `task.escalated` goes to the audit trail.
* **Create tasks side by side** (WFLOW-007): two to five tasks, each with its own title, assignee and due date, all created at once. Optionally a task **for when all are done**: it is created, due the set number of days after the last one closes, as soon as every task in the set is done. If any task in the set is cancelled, the set stops and the task after is not created. `task.group_completed` or `task.group_stopped` goes to the audit trail.
* **Make a document** (WFLOW-010): a PDF made from a file name, title and text with `{{fact}}` placeholders (amounts and dates written out in full), attached to the record the event is about: the invoice, bill, credit note, payment, journal or expense claim. Only on triggers with such a record (not alerts or plain schedules); the editor offers it only there and the API refuses it elsewhere. It is made in the run's transaction, counts toward the plan's uploads, and shows on the record's files like any other. The file is saved as uploaded by the member who wrote that version of the workflow; the audit entry `attachment.added` has no actor and names the workflow and run. The same document twice on one record, or a record already holding 20 files, is a failed action with the reason. A test run shows the document's text without making it. Standard PDF fonts: characters outside Western European ones print as "?".
* **Send a webhook** to an address. The webhook is queued and sent straight after (see below).
* **Call an API** (WFLOW-011): a GET, POST, PUT, PATCH or DELETE request to another system.
  * The address may hold `{{fact}}` placeholders in its path or query (never its host); values are URL-encoded.
  * Up to five headers. Names are letters, digits and dashes; Talk2Tax sets `host`, `content-type`, `content-length`, `cookie`, `user-agent`, connection headers and every `t2t-*` header itself, so they cannot be given.
  * A header value may say `{{secret}}`: the automation's **API secret**, set on its page (PUT/DELETE `/workflows/:id/api-secret`, needs `workflows.manage`). It is sealed with the server's key like other integration secrets, shown only by its last four characters, put into the header only when the request is sent, and never written into the run. The key rotation job reseals it. `workflow.api_secret_set` and `workflow.api_secret_removed` go to the audit trail.
  * POST, PUT and PATCH may carry a JSON body. Placeholders go inside JSON strings and their values are JSON-escaped; the body is checked as JSON when the workflow is saved. The secret cannot go in the body.
  * Calls go through the same queue, address checks (public addresses only, no redirects) and retry schedule as webhooks. Every attempt carries `t2t-delivery` (the same on every attempt), `t2t-attempt` and `t2t-workflow`, so the other system can ignore repeats. The answer's status and first 500 characters are kept in the run log. A failed call can be sent again from the run.
  * A test run shows the request but never sends it. A call that needs the secret when none is set fails at once with the reason.
* **Send an email** (see below) to everyone with a role, one member, or the customer or vendor (on triggers that have one). Subject and message use `{{fact}}` placeholders. The email is queued and sent straight after the run commits.

A definition is checked when it is saved, and every problem is listed:

* unknown facts or placeholders;
* the wrong test for a fact;
* an amount or date that is not valid;
* a member who cannot take tasks, or an email to someone who is not a member;
* a webhook or API address that is not public https, or an API call with a placeholder in its host, a reserved header, or a body that is not JSON;
* schedule settings that are missing or out of range, and settings given to a trigger that takes none (dropped; the database refuses them too);
* an email with no subject or message, a subject on more than one line, or an email to "the customer or vendor" on a trigger without one.

## How the runner works

1. **Events come from the audit trail.** The audit trail is written in the same transaction as the change it records, so it works as a transactional outbox: an event is seen exactly when its change is committed, and never for a change that was rolled back.
2. **One cursor per organisation.** Each organisation has a cursor (`workflow_cursors`) with the last audit event looked at.
   * Every `WORKFLOW_RUNNER_INTERVAL_SECONDS` (default 10), the runner locks each organisation's cursor with `FOR UPDATE SKIP LOCKED`, so two API processes never handle the same events.
   * It reads up to 200 newer events, starts runs, and moves the cursor forward, all in one transaction.
   * Audit ids are committed in order within an organisation, because appends hold a per-organisation lock until commit. So the cursor can never pass an event that is still to commit.
3. **Schedules.** In the same pass, for each organisation with a schedule workflow on, the runner takes a per-organisation advisory lock (`pg_try_advisory_xact_lock`), works out the latest time each schedule came round and the invoices or bills that reach their date, skips occurrences that already have a run, and starts the rest, in one transaction.
4. **A run per workflow and event.**
   * A workflow acts only on events **after it was turned on**. Turning a workflow on records the newest event id while holding the organisation's audit lock. Turning it on never replays history.
   * Every event a workflow listens to gets a **run**, including runs whose conditions did not hold (recorded as *Conditions not met*, with each condition's actual value, unless the workflow has otherwise actions, which then run).
   * A unique index allows one live run per workflow and event.
5. **Webhooks and emails are sent after the transaction.**
   * Each webhook and email action is stored as *pending*. The delivery loop claims due deliveries with `FOR UPDATE SKIP LOCKED` and a two-minute reservation, sends them, and records the answer.
   * A run is *Done* when every action succeeded, and *Failed* when any action failed for good.
   * While a webhook or email is waiting, the run is *Sending*.

The runner runs inside the API process. Tests set the interval to 0 and call `tick()` themselves, with a chosen clock for schedules (`tick({ now })`).

## Emails

* **Sending.** Plain text over SMTP with nodemailer, one connection per message, through the organisation's own mail server and sender set up in **Settings → Integrations** ([`INTEGRATIONS.md`](INTEGRATIONS.md)), or the server's `SMTP_URL` and `EMAIL_FROM` as a fallback. Without either, email actions fail with "Email is not set up", and the builder and workflow page say so and link to the page.
* **What is sent.** When the run starts, the addresses, subject and message are worked out and kept with the action, so every attempt sends the same email and the run log shows exactly what went:
  * amounts are written for people, such as `₹1,50,000.00` (Indian grouping for rupees) or `USD 1,234.50`, and dates as `2 Nov 2026`;
  * emails to members end with the automation's name, the organisation and a link to the record (`APP_URL`);
  * emails to a customer or vendor end with "Sent by <organisation>" and no link into the app.
* **Who it goes to.**
  * *A role:* every member with that role, in one email (up to 50 addresses).
  * *One member:* their account's email. If they have left, the action fails.
  * *The customer or vendor:* the email saved on the contact. If there is none, that action fails with "<name> has no email address"; other actions still happen.
* **Headers.** `Auto-Submitted: auto-generated`, `X-Auto-Response-Suppress: All`, and a Message-ID that is the same on every attempt of one delivery.
* **Retries.** The same schedule as webhooks (1 minute, 5 minutes, 30 minutes, 2 hours, 6 hours; six attempts). No answer, or a 4xx answer (such as 451, try later), is tried again; a 5xx answer (such as 550, no such mailbox) ends the delivery. An owner or admin can send a failed email again from the run log once the cause is fixed. If some addresses are refused and the rest accepted, the email counts as sent and the refused addresses are listed.
* **Tests.** "Test and email me" (or "Test and send") sends each email to the person testing only, with `[Test]` in front of the subject and a first line saying who the real email would go to. Customers and vendors never receive test emails.

## Webhooks

* **The request.** A `POST` with `content-type: application/json` and this body:

  ```json
  {
    "id": "<delivery id>",
    "event": "INVOICE_POSTED",
    "test": false,
    "occurredAt": "…",
    "organizationId": "…",
    "workflow": { "id": "…", "name": "…", "version": 2 },
    "entity": { "type": "document", "id": "…" },
    "data": { "number": "INV-000002", "contactName": "…", "total": "150000.00" }
  }
  ```

* **Headers:**
  * `t2t-signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<body>">`, using the workflow's signing secret (`whsec_…`);
  * `t2t-event`;
  * `t2t-delivery`, the same on every retry of one delivery, so a receiver can ignore repeats;
  * `t2t-attempt`.

  The body is byte-for-byte the same on every attempt. Receivers should check the signature, and that `t` is recent, before trusting a delivery.
* **Signing secret.** Owners and admins see the secret on the workflow page. **New secret** replaces it at once, and is recorded in the audit trail.
* **Answers:**
  * Any 2xx answer is success.
  * Redirects are **not followed**; they count as a failure that is not retried.
  * There is a timeout of `WEBHOOK_TIMEOUT_SECONDS` (default 10).
  * The first 500 characters of the answer are kept in the run log.
* **Retries.** Network errors, timeouts, 408, 429 and 5xx answers are retried after 1 minute, 5 minutes, 30 minutes, 2 hours and 6 hours: six attempts in all. Other answers end the delivery at once.
  * An owner or admin can **send a failed webhook again** from the run log, which makes one more attempt. A delivery can be tried at most 20 times in all.
* **Private networks are refused.** In production a webhook must go to a **public https address**.
  * Addresses that are, or resolve to, loopback, private, link-local (including cloud metadata at 169.254.169.254), carrier-grade NAT, documentation, multicast or reserved ranges are refused. This includes IPv4-mapped IPv6 forms such as `[::ffff:7f00:1]`.
  * Host names are resolved when the webhook is sent, every address returned is checked, and the connection is made to the checked address. A name therefore cannot be pointed at a private address between the check and the request.
  * `WEBHOOK_ALLOW_PRIVATE_NETWORKS=true` lifts this, and allows `http://`, for local development and tests only.

## Building, testing and changing a workflow

### The flow (WFLOW-001)

The editor draws the workflow as a flow while you build it (`apps/web/src/lib/workflow-flow.ts`, `components/workflows/flow-canvas.tsx`). The steps are:

* **the trigger**, in words, such as "Every Monday at 09:00" or "When an invoice is 7 days overdue";
* **the conditions**, with whether all of them or any one must hold;
* **two branches**, **When they hold** and **Otherwise**. With no conditions there is a single branch, **Every time**.

Each action shows a line or two about what it does, such as the task title and who it is for, or the email subject and recipient.

* **Click a step** to go to its settings in the form below. The cursor lands in its first field.
* **Drag an action** to reorder it, or drop it in the other branch. Each action also has **Up**, **Down** and **To otherwise** (or **To when they hold**) buttons, so a mouse is not needed.
* Some moves are refused, and the reason is shown in words:
  * moving to **Otherwise** before there is a condition;
  * moving into a branch that already has the most actions allowed;
  * moving the last action out of **When they hold**.
* Nothing is saved until you save. A move between branches changes the actions, so saving makes a new version as usual.
* A workflow's page draws the same flow, read-only.


Workflows can also come from an approved [policy](POLICY_STUDIO.md). They are named after the policy ("POL-0001 · rule name") and should be changed in the policy studio, where the change is tested and approved; the policy's next approval overwrites edits made here.

* **A new workflow starts off.**
* **Test.** **Test** runs the workflow as a dry run on:
  * for an event trigger, the most recent real event it listens to (or a chosen event id);
  * for a schedule, the latest time it came round, with today's figures;
  * for "an invoice is overdue", the most recently overdue invoice still to be paid; for "a bill is due soon", the next bill to fall due that is still to be paid.

  It shows the facts, each condition with whether it holds and the actual value, and the exact task and email each action would make. Nothing is created. **Test and send webhooks** (or **Test and email me**, **Test and send**) also sends each webhook once, with `"test": true`, and each email to the tester only. Test runs are kept in the run log, marked *Test*.
* **Versions.** A change to the trigger, its settings, the conditions (or whether all or any must hold) or the actions (main or otherwise) makes a **new version**.
  * Versions are never changed or deleted (database trigger).
  * Each run keeps the version it ran.
  * The editor sends the version it started from, so two people editing at once cannot overwrite each other (`409 WORKFLOW_CHANGED`).
  * A change to the name or description alone keeps the version.
* **Turning off** stops new runs. Webhooks already queued are still sent.
* **Workflows are never deleted.** Turn them off instead; their run log stays.

## Tasks

| Who | Can |
|---|---|
| Members with `tasks.use` (everyone except Employees) | See tasks for them or their role, and tasks they created; create tasks for a member or a role; mark done or cancel (with a note) tasks for them, for their role, or that they created |
| Owners and admins (`workflows.manage`) | See and close every task |

* Tasks show:
  * who they are for and the due date;
  * **Overdue**, in India time;
  * a link to the record (invoice, bill, receipt, payment, journal, expense claim or alert);
  * the automation that made them, if any.
* Escalations are kept in `task_escalations` (watching, escalated or closed) and sets in `task_groups` (open, all done or stopped).
* A closed task is never changed, and tasks are never deleted. Both are enforced by a database trigger.
* `task.created` (actor empty when an automation made it), `task.completed` and `task.cancelled` go to the audit trail.

## Permissions and audit

| Action | Permission |
|---|---|
| Everything under Automations: build, test, turn on or off, see runs, retry, signing secret, emails to customers and vendors | `workflows.manage` (Owner, Admin) |
| Tasks | `tasks.use` (Owner, Admin, Accountant, Approver, Viewer) |

The audit trail records:

* `workflow.created`, `workflow.updated` (with version and note), `workflow.turned_on`, `workflow.turned_off`, `workflow.tested`, `workflow.secret_rotated`, `workflow.action_retried`;
* the task events above;
* `alert.opened`, which is new: the alert checks now record each alert they open or reopen, so automations can act on it.

## Database guards

All six tables have row-level security by organisation (forced).

* **`workflows`:**
  * CHECKs: a name; version ≥ 1; a secret of at least 32 characters; on implies a starting event.
  * A trigger keeps the organisation, author and creation time, and the version only goes up.
  * Workflows are never deleted.
* **`workflow_versions`:**
  * CHECKs: a known trigger; settings only on schedule triggers (a frequency for schedules, days for date triggers); condition and action lists of the right size; action types task, webhook or email (on actions).
  * Never changed or deleted.
* **`workflow_runs`:**
  * CHECKs: a test run has a tester; a live run has an event or an occurrence, never both; *Sending* exactly when not finished; a failure has a reason.
  * Unique per workflow and event, and per workflow and occurrence, for live runs.
  * Never deleted.
  * Only a running run changes, once. A failed run goes back to running only for a retry.
  * What it ran on (facts, conditions, version, event or occurrence) never changes.
* **`workflow_action_runs`:**
  * An action keeps what it was asked to do.
  * A finished action never changes, except that a failed webhook or email goes back to pending on a retry.
  * Attempts only go up.
* **`workflow_cursors`:** only move forward.
* **`tasks`:**
  * CHECKs: for a member or a role, never both; a known role and link type; closed exactly when not open.
  * Closed once; never deleted.

## Not supported yet (do not rely on these)

* **No other "became true" triggers.** "Bank balance below X" and similar are not triggers. Alerts cover some of these: use **An alert opens**, or a schedule with a condition on its figures.
* **The flow is drawn from the form, not free-form.** It cannot place steps anywhere on a canvas or connect them in new ways; it shows and rearranges the one trigger, conditions and two branches.
* **No nested conditions, loops or waits.** One list of conditions (all or any), then the main actions or the otherwise actions, in order. Tasks side by side are the only parallel step: emails and webhooks run in order, and nothing waits for a task except the task after a set. No reminder sequences (use one workflow per step, such as 3, 10 and 30 days overdue).
* **Email is plain text only, and not yet checked against a real mail provider.** It has been tested end to end against a local SMTP server. No HTML, attachments (such as the invoice PDF), reply tracking, bounce handling, unsubscribe or per-contact opt-out. No SMS or chat; use a webhook to a chat service.
* **No actions that change the books.** No posting, approving, sending invoices or AI agent steps; tasks, emails, webhooks, API calls and generated documents only. API calls cannot read the answer into later actions. Generated documents are plain text laid out on A4: no letterhead, logo, tables or the invoice template.
* **No custom webhook headers or bodies, and no signing secrets per address.** The body and headers are fixed; use **Call an API** for your own headers and body. API calls are not signed and take one secret per automation; no OAuth.
* **The runner is in the API process.** It needs a running API. There is no separate worker, queue or dead-letter view beyond the run log. A schedule missed while the API was down acts once, at the next pass.
* **Not tested at volume.** The runner reads 200 events per organisation per pass, starts up to 200 date-trigger runs per workflow per pass, and sends 20 deliveries per pass. It has not been load-tested.
* **No notifications for tasks.** Tasks have no email reminders of their own, comments, attachments, reassignment or count in the navigation yet. An automation can email the people a task is for.
* **Facts are read at run time.** A record changed between the event and the run (normally a few seconds) is read as it is then. Payments, posted documents and journals do not change after posting, apart from being voided.
