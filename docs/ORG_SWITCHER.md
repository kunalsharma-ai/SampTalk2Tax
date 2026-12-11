# Organisation switcher (DS-013)

The header's organisation switcher (`apps/web/src/components/org-switcher.tsx`) replaces the plain list with a searchable selector for people in several companies.

- Closed, it shows the current organisation with its country and currency.
- Open, it lists every organisation the person belongs to, real ones before demonstrations, each with country, currency, role, where its data lives when another deployment serves it, support access, and what would stop the person working there (access rules, two-step sign-in required, suspended).
- Search matches every word typed against the name, legal name, country and currency (and "demo" for demonstrations). It is plain text, never a pattern.
- Keyboard: arrows move the highlight, Enter switches, Escape closes and returns focus to the switcher. It follows the combobox pattern (`role=combobox` with `aria-activedescendant` over a `listbox` of grouped options).
- Switching keeps the section the person is in (`switchTarget` in `apps/web/src/lib/org-switch.ts`): Sales → Invoices stays on Invoices in the other organisation. A record id, a period (2026-11, FY2027-Q2), `new` or `edit` and anything after it are dropped, since a record belongs to one organisation only.
- New organisation and demonstration organisation links sit at the foot of the list.

Tests: `apps/web/test/org-switch.test.ts` and `apps/web/e2e/org-switcher-flow.test.mjs`; the accessibility suite checks the switcher on every signed-in screen.
