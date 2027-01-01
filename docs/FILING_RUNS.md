# Filing runs (WFLOW-022)

A filing run takes one return from the compliance calendar from its deadline to the stored confirmation. **Tax → Filing runs** lists the returns due in the last 60 days and the next 45, and older ones still not filed. Opening a return shows its steps and the one action the next step needs.

Talk2Tax never files a return. Someone files it outside Talk2Tax once an owner or admin has said to go ahead, and records the acknowledgement number they get back; that record is the confirmation.

## Steps

| Step | Done when | Who |
|---|---|---|
| Deadline | Shown throughout; needs attention from 10 days before the due date | — |
| Records collected | Someone confirms every record for the period is in the books (the preparer) | `accounts.manage` |
| Reconciliation | Worked out from the books each time the run is read. GSTR-1 and GSTR-3B (monthly or quarterly): the GST reconciliation for each month, with its discrepancy checks. TDS and TCS statements: the register's deducted but not deposited amount. Other returns: not built, shown as such | — |
| Exceptions cleared | No high or medium exception, or someone recorded how they were corrected or why they are right | `accounts.manage` |
| Professional review | Someone other than the preparer reviews (enforced by the API and the database guard) | `accounts.manage` |
| Filing package | Prepared after the review: the return, period, exceptions, explanation, preparer and reviewer, kept as it stood with a fingerprint of the exceptions. If the exceptions change later, the package is stale and must be prepared again before authorisation | `accounts.manage` |
| Authorised to submit | An owner or admin authorises submission | `org.manage` |
| Confirmation stored | The filing date and acknowledgement number are recorded as the return's compliance filing (the same record as **Mark filed** on the calendar), and the run is closed | `accounts.manage` |

## API

`/v1/orgs/:orgId/compliance/filing-runs` (`reports.read`): the board. `GET /:key` one run, where `key` is the calendar key such as `GSTR3B:2026-12` (URL-encoded). `POST /:key/start`, `/records`, `/exceptions` (note required), `/review`, `/package`, `/authorise`, `/confirm` (`filedOn`, `reference`), `/cancel` (`reason`). A step out of order is refused with 409 `STEP_REFUSED` and the reason.

## Records

Collection `filing_runs` (migration `20270429100000`): one open run per return (partial unique index). Sign-offs record who, when and the note, and never change once given. A filed or cancelled run is final; runs are never deleted. Every step goes to the audit trail as `filing_run.*`.

## Not covered

* No reconciliation is built for PF, ESI, PT, GSTR-9 or salary TDS statements; those steps show "not built" and the return is checked by hand.
* Runs are started by a person; nothing starts them automatically as the deadline approaches (the compliance calendar and deadline risk pages warn).
* No upload of the filed return itself here; keep the acknowledgement file under Compliance documents.
