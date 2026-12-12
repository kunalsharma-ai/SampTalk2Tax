"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
  Stat,
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import {
  CATEGORIES,
  CATEGORY_LABEL,
  KIND_LABEL,
  type CostCategory,
  type SheetDetail,
} from "@/lib/job-costing";
import { today } from "@/lib/loans";
import { useOrg } from "@/lib/org";

/** One cost sheet: budget against actual, margin, service unit cost or contract revenue (INV-017 to INV-020). */
export default function CostSheetPage() {
  const { org, orgId } = useOrg();
  const { sheetId } = useParams<{ sheetId: string }>();
  const q = useQuery({
    queryKey: ["job-cost-sheet", orgId, sheetId],
    queryFn: () =>
      api<SheetDetail>(`/v1/orgs/${orgId}/job-costing/sheets/${sheetId}`),
  });
  if (!org) return null;
  const cur = org.functionalCurrency;
  const s = q.data;
  return (
    <>
      <PageHeader
        title={
          s ? `${s.project.code} ${s.project.name}: cost sheet` : "Cost sheet"
        }
        description="The budget by cost category against the costs posted to the project, the revenue and margin, and what is over budget. Costs reach the sheet from any posting tagged with the project: bills, expense claims, payroll, journals and stock issued to it."
        actions={
          <>
            <Link href={`/orgs/${orgId}/job-costing/${sheetId}/finance`}>
              <Button variant="secondary">Time and billing</Button>
            </Link>
            <Link href={`/orgs/${orgId}/job-costing/${sheetId}/purchasing`}>
              <Button variant="secondary">Purchasing and cash</Button>
            </Link>
            <Link href={`/orgs/${orgId}/job-costing/${sheetId}/research`}>
              <Button variant="secondary">Research study</Button>
            </Link>
          </>
        }
      />
      <ErrorAlert title="Could not load the cost sheet" error={q.error} />
      {s ? (
        <>
          <p className="mb-4 flex flex-wrap items-center gap-2 text-sm text-fg-muted">
            <Badge tone="accent">{KIND_LABEL[s.kind]}</Badge>
            {s.status === "CLOSED" ? (
              <Badge tone="neutral">Closed</Badge>
            ) : null}
            {s.project.customer ? <span>For {s.project.customer}.</span> : null}
          </p>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat
              label="Budget"
              value={<Money value={s.totals.budget} currency={cur} />}
            />
            <Stat
              label="Cost to date"
              value={<Money value={s.totals.cost} currency={cur} />}
              tone={s.overruns.length ? "warning" : "neutral"}
            />
            <Stat
              label="Revenue"
              value={<Money value={s.totals.revenue} currency={cur} />}
            />
            <Stat
              label="Margin"
              value={<Money value={s.totals.margin} currency={cur} />}
              sub={
                s.totals.marginPercent
                  ? `${s.totals.marginPercent}% of revenue`
                  : undefined
              }
              tone={s.totals.margin.startsWith("-") ? "negative" : "positive"}
            />
          </div>
          {s.overruns.length ? (
            <div className="mb-4">
              <Alert tone="warning" title="Over budget">
                {s.overruns.map((c) => CATEGORY_LABEL[c]).join(", ")} have cost
                more than budgeted.
              </Alert>
            </div>
          ) : null}
          <Card className="mb-4 overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader title="Budget against actual" />
            </div>
            <Table aria-label="Budget against actual">
              <thead>
                <tr>
                  <Th>Category</Th>
                  <Th numeric>Budget</Th>
                  <Th numeric>Actual</Th>
                  <Th numeric>Left</Th>
                  <Th numeric>Used</Th>
                </tr>
              </thead>
              <tbody>
                {s.categories.map((c) => (
                  <Tr key={c.category}>
                    <Td>{CATEGORY_LABEL[c.category]}</Td>
                    <Td numeric>
                      <Money value={c.budget} currency={cur} />
                    </Td>
                    <Td numeric>
                      <Money value={c.actual} currency={cur} />
                    </Td>
                    <Td numeric className={c.over ? "text-warning" : undefined}>
                      <Money value={c.remaining} currency={cur} />
                    </Td>
                    <Td numeric className="num">
                      {c.usedPercent ? `${c.usedPercent}%` : ""}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </Card>
          {s.service ? <ServiceCard s={s} orgId={orgId} cur={cur} /> : null}
          {s.contract ? <ContractCard s={s} orgId={orgId} cur={cur} /> : null}
          <Card className="mb-4 overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader title="Posted to the project" />
            </div>
            {s.byAccount.length ? (
              <Table aria-label="Posted to the project">
                <thead>
                  <tr>
                    <Th>Account</Th>
                    <Th>Counts as</Th>
                    <Th numeric>Amount</Th>
                  </tr>
                </thead>
                <tbody>
                  {s.byAccount.map((b) => (
                    <Tr key={b.account.id}>
                      <Td>
                        <Link
                          className="text-accent hover:underline"
                          href={`/orgs/${orgId}/reports/general-ledger?accountId=${b.account.id}`}
                        >
                          {b.account.code} {b.account.name}
                        </Link>
                      </Td>
                      <Td>
                        {b.category === "REVENUE"
                          ? "Revenue"
                          : CATEGORY_LABEL[b.category]}
                      </Td>
                      <Td numeric>
                        <Money value={b.amount} currency={cur} />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="Nothing posted to this project yet">
                Tag bill, expense and journal lines with the project, or issue
                stock to it, and the costs appear here.
              </EmptyState>
            )}
          </Card>
          {s.stockIssued.length ? (
            <Card className="mb-4 overflow-x-auto">
              <div className="p-4 pb-0">
                <CardHeader title="Stock issued to the job" />
              </div>
              <Table aria-label="Stock issued to the job">
                <thead>
                  <tr>
                    <Th>Movement</Th>
                    <Th>Item</Th>
                    <Th numeric>Quantity</Th>
                    <Th numeric>Cost</Th>
                  </tr>
                </thead>
                <tbody>
                  {s.stockIssued.map((m) => (
                    <Tr key={m.id}>
                      <Td className="whitespace-nowrap">
                        {m.number} · {date(m.date)}
                      </Td>
                      <Td>
                        <Link
                          className="text-accent hover:underline"
                          href={`/orgs/${orgId}/inventory/${m.item.id}`}
                        >
                          {m.item.code}
                        </Link>{" "}
                        {m.item.name}
                      </Td>
                      <Td numeric className="num">
                        {m.quantity} {m.item.unit}
                      </Td>
                      <Td numeric>
                        <Money value={m.value} currency={cur} />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : null}
          {s.can.manage ? <BudgetForm s={s} orgId={orgId} cur={cur} /> : null}
        </>
      ) : null}
    </>
  );
}

function ServiceCard({
  s,
  orgId,
  cur,
}: {
  s: SheetDetail;
  orgId: string;
  cur: string;
}) {
  const qc = useQueryClient();
  const v = s.service!;
  const [f, setF] = useState({ date: today(), units: "", note: "" });
  const m = useMutation({
    mutationFn: () =>
      api<SheetDetail>(`/v1/orgs/${orgId}/job-costing/sheets/${s.id}/units`, {
        method: "POST",
        body: { ...f, note: f.note || null },
      }),
    onSuccess: (r) => {
      qc.setQueryData(["job-cost-sheet", orgId, s.id], r);
      setF((x) => ({ ...x, units: "", note: "" }));
    },
  });
  return (
    <Card className="mb-4 p-4">
      <CardHeader title="Cost per unit of service" />
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          label={`${v.unit ?? "Units"} delivered`}
          value={`${v.delivered}${v.plannedUnits ? ` / ${v.plannedUnits}` : ""}`}
        />
        <Stat
          label="Cost per unit"
          value={
            v.unitCost ? (
              <Money value={v.unitCost} currency={cur} />
            ) : (
              "None yet"
            )
          }
          tone="accent"
        />
        <Stat
          label="Budgeted per unit"
          value={
            v.budgetUnitCost ? (
              <Money value={v.budgetUnitCost} currency={cur} />
            ) : (
              "No plan"
            )
          }
        />
      </div>
      {s.can.manage && s.status === "OPEN" ? (
        <form
          aria-label="Record units delivered"
          className="mt-4 grid grid-cols-1 items-end gap-3 md:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            m.mutate();
          }}
        >
          <Field label="Date">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={f.date}
                max={today()}
                onChange={(e) => setF((x) => ({ ...x, date: e.target.value }))}
                required
              />
            )}
          </Field>
          <Field
            label="Units delivered"
            hint="A negative number corrects an earlier entry"
          >
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                value={f.units}
                onChange={(e) => setF((x) => ({ ...x, units: e.target.value }))}
                required
              />
            )}
          </Field>
          <Field label="Note (optional)">
            {(p) => (
              <Input
                {...p}
                value={f.note}
                maxLength={200}
                onChange={(e) => setF((x) => ({ ...x, note: e.target.value }))}
              />
            )}
          </Field>
          <Button type="submit" loading={m.isPending}>
            Record units
          </Button>
          <div className="md:col-span-4">
            <ErrorAlert title="Not recorded" error={m.error} />
          </div>
        </form>
      ) : null}
      {v.deliveries.length ? (
        <ul className="mt-3 flex flex-col gap-1 text-sm text-fg-muted">
          {v.deliveries.map((d, i) => (
            <li key={i}>
              {date(d.date)}: {d.units} {v.unit}
              {d.note ? ` · ${d.note}` : ""}
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}

function ContractCard({
  s,
  orgId,
  cur,
}: {
  s: SheetDetail;
  orgId: string;
  cur: string;
}) {
  const qc = useQueryClient();
  const c = s.contract!;
  const [d, setD] = useState(today());
  const m = useMutation({
    mutationFn: () =>
      api<SheetDetail>(
        `/v1/orgs/${orgId}/job-costing/sheets/${s.id}/recognise`,
        { method: "POST", body: { date: d } },
      ),
    onSuccess: (r) => qc.setQueryData(["job-cost-sheet", orgId, s.id], r),
  });
  const now = c.now;
  return (
    <Card className="mb-4 p-4">
      <CardHeader title="Contract revenue by stage of completion" />
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          label="Contract value"
          value={<Money value={c.value ?? "0"} currency={cur} />}
          sub={
            <>
              Estimated cost <Money value={c.estimateUsed} currency={cur} />
            </>
          }
        />
        <Stat
          label="Complete"
          value={now ? `${now.percentComplete}%` : ""}
          sub="Cost to date against the estimated total cost"
        />
        <Stat
          label="Revenue earned"
          value={now ? <Money value={now.earned} currency={cur} /> : ""}
          tone="accent"
        />
        <Stat
          label="To recognise now"
          value={now ? <Money value={now.adjustment} currency={cur} /> : ""}
        />
      </div>
      {now?.expectedLoss ? (
        <div className="mt-3">
          <Alert tone="negative" title="Expected loss">
            The estimated total cost is more than the contract value; the whole
            expected loss of <Money value={now.expectedLoss} currency={cur} />{" "}
            should be provided for now.
          </Alert>
        </div>
      ) : null}
      <p className="mt-3 text-sm text-fg-muted">
        After recognising: contract asset (earned, not billed){" "}
        <Money value={now?.assetAfter ?? "0"} currency={cur} />, contract
        liability (billed, not earned){" "}
        <Money value={now?.liabilityAfter ?? "0"} currency={cur} />.
      </p>
      {s.can.post && s.status === "OPEN" ? (
        <form
          aria-label="Recognise contract revenue"
          className="mt-3 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            m.mutate();
          }}
        >
          <Field label="As at">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={d}
                max={today()}
                onChange={(e) => setD(e.target.value)}
                required
              />
            )}
          </Field>
          <Button
            type="submit"
            loading={m.isPending}
            disabled={!now || now.issues.length > 0}
          >
            Recognise revenue
          </Button>
          {now?.issues.length ? (
            <span className="text-sm text-fg-muted">{now.issues[0]}</span>
          ) : null}
        </form>
      ) : null}
      <ErrorAlert title="Not recognised" error={m.error} />
      {c.recognitions.length ? (
        <Table aria-label="Revenue recognised">
          <thead>
            <tr>
              <Th>Date</Th>
              <Th numeric>Complete</Th>
              <Th numeric>Earned to date</Th>
              <Th numeric>Posted</Th>
              <Th numeric>Contract asset</Th>
              <Th numeric>Contract liability</Th>
            </tr>
          </thead>
          <tbody>
            {c.recognitions.map((r) => (
              <Tr key={r.entryId}>
                <Td>
                  <Link
                    className="text-accent hover:underline"
                    href={`/orgs/${orgId}/journals/${r.entryId}`}
                  >
                    {date(r.date)}
                  </Link>
                </Td>
                <Td numeric className="num">
                  {r.percentComplete}%
                </Td>
                <Td numeric>
                  <Money value={r.earned} currency={cur} />
                </Td>
                <Td numeric>
                  <Money value={r.adjustment} currency={cur} />
                </Td>
                <Td numeric>
                  <Money value={r.assetAfter} currency={cur} />
                </Td>
                <Td numeric>
                  <Money value={r.liabilityAfter} currency={cur} />
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : null}
    </Card>
  );
}

function BudgetForm({
  s,
  orgId,
  cur,
}: {
  s: SheetDetail;
  orgId: string;
  cur: string;
}) {
  const qc = useQueryClient();
  const [budget, setBudget] = useState<Record<CostCategory, string>>(
    Object.fromEntries(
      s.categories.map((c) => [c.category, c.budget]),
    ) as Record<CostCategory, string>,
  );
  const [estimate, setEstimate] = useState(s.contract?.estimatedCost ?? "");
  const m = useMutation({
    mutationFn: () =>
      api<SheetDetail>(`/v1/orgs/${orgId}/job-costing/sheets/${s.id}`, {
        method: "PUT",
        body: {
          kind: s.kind,
          budget,
          categoryAccounts: s.categoryAccounts.map((x) => ({
            accountId: x.account.id,
            category: x.category,
          })),
          serviceUnit: s.service?.unit ?? null,
          plannedUnits: s.service?.plannedUnits ?? null,
          contractValue: s.contract?.value ?? null,
          estimatedCost: s.contract ? estimate || null : null,
          revenueAccountId: s.contract?.accounts.revenue?.id ?? null,
          contractAssetAccountId: s.contract?.accounts.asset?.id ?? null,
          contractLiabilityAccountId:
            s.contract?.accounts.liability?.id ?? null,
          note: s.note,
        },
      }),
    onSuccess: async (r) => {
      qc.setQueryData(["job-cost-sheet", orgId, s.id], r);
      await qc.invalidateQueries({ queryKey: ["job-cost-sheets", orgId] });
    },
  });
  return (
    <Card className="p-4">
      <CardHeader title="Revise the budget" />
      <form
        aria-label="Revise the budget"
        className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate(undefined);
        }}
      >
        {CATEGORIES.map((c) => (
          <Field key={c} label={`${CATEGORY_LABEL[c]} (${cur})`}>
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                value={budget[c] ?? ""}
                onChange={(e) =>
                  setBudget((b) => ({ ...b, [c]: e.target.value }))
                }
              />
            )}
          </Field>
        ))}
        {s.contract ? (
          <Field
            label={`Estimated total cost (${cur})`}
            hint="Revise it as the contract goes on; empty uses the budget"
          >
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                value={estimate}
                onChange={(e) => setEstimate(e.target.value)}
              />
            )}
          </Field>
        ) : null}
        <div className="md:col-span-3">
          <ErrorAlert title="Not saved" error={m.error} />
        </div>
        <div className="flex flex-wrap gap-3 md:col-span-3">
          <Button type="submit" loading={m.isPending}>
            Save budget
          </Button>
          <Link href={`/orgs/${orgId}/job-costing/${s.id}/purchasing`}>
            <Button type="button" variant="ghost">
              {s.status === "OPEN" ? "Close the project" : "Reopen the project"}
            </Button>
          </Link>
        </div>
      </form>
    </Card>
  );
}
