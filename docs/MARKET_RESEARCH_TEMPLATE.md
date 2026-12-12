# Market research template (PROJ-020 to PROJ-033)

An optional industry template for market research agencies, built on job and project costing. It
is plain project accounting with research terms: it needs no panel marketplace or any other outside
service (PROJ-033), and nothing changes for an organisation that does not apply it (PROJ-032).

## Applying it

Job and project costing → **Research studies** → *Apply the template* adds four cost of sales
accounts: 5310 Sample Purchase, 5320 Panel Incentives, 5330 Survey Programming, 5340 Data
Processing. A code already used by another account is reported and left alone. Needs
`accounts.manage`.

## A study

On a project's cost sheet, **Research study** (`/job-costing/:id/research`):

- **Research quotation** (PROJ-020): completes, incidence, interview length, each sample supplier's
  completes and cost per complete (PROJ-021 supplier budgets, PROJ-027 allocation of the sample
  across suppliers), incentive per complete (PROJ-026), programming (PROJ-024), data processing
  (PROJ-025), other costs, project management percent and target margin on price. Saving sets the
  project's expected revenue and maps the template's accounts into the sheet's cost categories.
  *Draft the client quotation* creates a sales quotation to the project's customer.
- **Fieldwork**: interviews and completes by date and supplier. Cost per interview (PROJ-022) and
  per complete (PROJ-023) are total project cost over them.
- **Cost against the quote**: actual cost by research type (from the template's accounts; anything
  else on the project counts as project management and staff) against the quote.
- **Sample suppliers** (PROJ-021, PROJ-031): budget, completes delivered, billed, paid, outstanding,
  budget left, delivered but not billed.
- **Currency exposure** (PROJ-030): invoices and bills still open in a foreign currency at the booked
  rate and the latest rate, with the gain or loss.
- **Client billing milestones** (PROJ-028): the project's Time and billing page.
- **Margin by study** (PROJ-029): the Research studies page lists quoted against actual margin and
  cost per complete for every study.

Engine: `packages/accounting-engine/src/market-research.ts`. API: `apps/api/src/job-costing/research.*`.
Pricing method (cost plus management, margin on price) is a common agency approach written from
general practice; confirm with the agency's own pricing policy.
