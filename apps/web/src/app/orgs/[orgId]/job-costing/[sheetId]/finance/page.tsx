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
  Select,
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
  CATEGORY_LABEL,
  type JobAccounts,
  type Person,
  type ProjectFinance,
} from "@/lib/job-costing";
import { today } from "@/lib/loans";
import { useOrg } from "@/lib/org";

const MILESTONE = {
  PLANNED: { label: "Planned", tone: "neutral" },
  REACHED: { label: "Reached", tone: "warning" },
  INVOICED: { label: "Invoiced", tone: "positive" },
} as const;

/** Time, labour cost, milestones, invoicing, forecast and revenue leakage of a project (PROJ-007 to PROJ-018). */
export default function ProjectFinancePage() {
  const { org, orgId } = useOrg();
  const { sheetId } = useParams<{ sheetId: string }>();
  const base = `/v1/orgs/${orgId}/job-costing/sheets/${sheetId}/finance`;
  const key = ["project-finance", orgId, sheetId];
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: key,
    queryFn: () => api<ProjectFinance>(base),
  });
  const accounts = useQuery({
    queryKey: ["job-costing-accounts", orgId],
    queryFn: () => api<JobAccounts>(`/v1/orgs/${orgId}/job-costing/accounts`),
  });
  const set = (r: ProjectFinance) => {
    qc.setQueryData(key, r);
    void qc.invalidateQueries({ queryKey: ["job-cost-sheet", orgId, sheetId] });
  };
  if (!org) return null;
  const cur = org.functionalCurrency;
  const f = q.data;
  const open = f?.status === "OPEN";
  return (
    <>
      <PageHeader
        title={
          f
            ? `${f.project.code} ${f.project.name}: time and billing`
            : "Time and billing"
        }
        description="Time recorded on the project and its labour cost, billing milestones, invoicing the customer, the forecast at completion and revenue that is slipping through."
      />
      <ErrorAlert title="Could not load the project" error={q.error} />
      {f ? (
        <>
          <p className="mb-4 text-sm">
            <Link
              className="text-accent hover:underline"
              href={`/orgs/${orgId}/job-costing/${f.sheetId}`}
            >
              Back to the cost sheet
            </Link>
          </p>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat
              label="Hours recorded"
              value={f.time.hours}
              sub={
                f.time.billableShare
                  ? `${f.time.billableShare}% billable`
                  : undefined
              }
            />
            <Stat
              label="Labour cost"
              value={<Money value={f.time.cost} currency={cur} />}
              sub={
                <>
                  Not yet posted{" "}
                  <Money value={f.time.costToPost} currency={cur} />
                </>
              }
            />
            <Stat
              label="Billable time not invoiced"
              value={<Money value={f.time.unbilled} currency={cur} />}
              tone={f.time.unbilled === "0.00" ? "neutral" : "warning"}
            />
            <Stat
              label="Forecast margin"
              value={
                f.forecast.forecastMargin ? (
                  <Money value={f.forecast.forecastMargin} currency={cur} />
                ) : (
                  "Set expected revenue"
                )
              }
              tone="accent"
            />
          </div>
          {!f.customerSet ? (
            <div className="mb-4">
              <Alert tone="warning" title="No customer on this project">
                Set the project&apos;s customer under Departments and projects
                to invoice time and milestones.
              </Alert>
            </div>
          ) : null}
          <Leakage f={f} cur={cur} />
          <Forecast f={f} cur={cur} base={base} onDone={set} />
          <Time
            f={f}
            cur={cur}
            base={base}
            orgId={orgId}
            accounts={accounts.data}
            onDone={set}
            open={open}
          />
          <Milestones
            f={f}
            cur={cur}
            base={base}
            orgId={orgId}
            accounts={accounts.data}
            onDone={set}
            open={open}
          />
        </>
      ) : null}
    </>
  );
}

function Leakage({ f, cur }: { f: ProjectFinance; cur: string }) {
  return (
    <Card className="mb-4 p-4">
      <CardHeader title="Revenue slipping through" />
      {f.leakage.length || f.warnings.length ? (
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {f.leakage.map((l) => (
            <li
              key={`${l.kind}${l.detail}`}
              className="flex flex-wrap justify-between gap-2"
            >
              <span>{l.detail}</span>
              <Money value={l.amount} currency={cur} />
            </li>
          ))}
          {f.warnings.map((w) => (
            <li key={w.category} className="text-warning">
              {CATEGORY_LABEL[w.category]}: {w.usedPercent}% of its budget used
              {w.over ? " (over budget)" : ""}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-fg-muted">
          Nothing found: billable time is invoiced, milestones are on track and
          the budget holds.
        </p>
      )}
    </Card>
  );
}

function Forecast({
  f,
  cur,
  base,
  onDone,
}: {
  f: ProjectFinance;
  cur: string;
  base: string;
  onDone: (r: ProjectFinance) => void;
}) {
  const [rev, setRev] = useState(f.expectedRevenue ?? "");
  const m = useMutation({
    mutationFn: () =>
      api<ProjectFinance>(`${base}/expected-revenue`, {
        method: "PUT",
        body: { expectedRevenue: rev || null },
      }),
    onSuccess: onDone,
  });
  const x = f.forecast;
  return (
    <Card className="mb-4 p-4">
      <CardHeader title="Forecast at completion" />
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          label="Expected revenue"
          value={
            f.expectedRevenue ? (
              <Money value={f.expectedRevenue} currency={cur} />
            ) : (
              "Not set"
            )
          }
          sub={
            x.estimatedMargin ? (
              <>
                Planned margin{" "}
                <Money value={x.estimatedMargin} currency={cur} />
              </>
            ) : undefined
          }
        />
        <Stat
          label="Cost at completion"
          value={<Money value={x.costAtCompletion} currency={cur} />}
          sub="Cost to date plus the budget still to spend"
        />
        <Stat
          label="At the current pace"
          value={
            x.trendCostAtCompletion === "0.00" ? (
              "Nothing spent yet"
            ) : x.trendCostAtCompletion ? (
              <Money value={x.trendCostAtCompletion} currency={cur} />
            ) : (
              "Needs project dates"
            )
          }
          sub={
            x.elapsedPercent
              ? `${x.elapsedPercent}% of the time gone, ${x.spentPercent ?? "0"}% of the budget spent`
              : undefined
          }
        />
        <Stat
          label="Over budget at completion"
          value={
            x.overrun ? <Money value={x.overrun} currency={cur} /> : "None"
          }
          tone={x.overrun ? "warning" : "neutral"}
        />
      </div>
      {f.can.manage && f.kind !== "CONTRACT" ? (
        <form
          aria-label="Expected revenue"
          className="mt-3 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            m.mutate();
          }}
        >
          <Field
            label={`Expected revenue (${cur})`}
            hint="The agreed fee; empty uses the milestones in total"
          >
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                value={rev}
                onChange={(e) => setRev(e.target.value)}
              />
            )}
          </Field>
          <Button type="submit" variant="secondary" loading={m.isPending}>
            Save expected revenue
          </Button>
        </form>
      ) : null}
      <ErrorAlert title="Not saved" error={m.error} />
    </Card>
  );
}

type Props = {
  f: ProjectFinance;
  cur: string;
  base: string;
  orgId: string;
  accounts: JobAccounts | undefined;
  onDone: (r: ProjectFinance) => void;
  open: boolean;
};

function Time({ f, cur, base, orgId, accounts, onDone, open }: Props) {
  const people = useQuery({
    queryKey: ["project-people", orgId],
    queryFn: () => api<Person[]>(`${base}/people`),
  });
  const [t, setT] = useState({
    date: today(),
    personId: "",
    hours: "",
    costRate: "",
    billRate: "",
    billable: true,
    description: "",
  });
  const [acc, setAcc] = useState({
    labourAccountId: "",
    fromAccountId: "",
    revenueAccountId: "",
  });
  const expense = accounts?.expense ?? [];
  const labour =
    acc.labourAccountId ||
    (expense.find((a) => a.subtype === "PAYROLL_EXPENSE") ?? expense[0])?.id ||
    "";
  const from =
    acc.fromAccountId ||
    (
      expense.find((a) => /recharg/i.test(a.name)) ??
      accounts?.liability.find((a) => /accru/i.test(a.name))
    )?.id ||
    "";
  const revenue =
    acc.revenueAccountId ||
    (
      accounts?.revenue.find((a) => /service/i.test(a.name)) ??
      accounts?.revenue[0]
    )?.id ||
    "";
  const pick = (personId: string) => {
    const r = people.data?.find((p) => p.id === personId)?.lastRates;
    setT((x) => ({
      ...x,
      personId,
      costRate: r?.costRate ?? x.costRate,
      billRate: r?.billRate ?? x.billRate,
    }));
  };
  const record = useMutation({
    mutationFn: () =>
      api<ProjectFinance>(`${base}/time`, {
        method: "POST",
        body: {
          ...t,
          personId: t.personId || null,
          billRate: t.billable ? t.billRate : null,
          description: t.description || null,
        },
      }),
    onSuccess: (r) => {
      onDone(r);
      setT((x) => ({ ...x, hours: "", description: "" }));
    },
  });
  const post = useMutation({
    mutationFn: () =>
      api<ProjectFinance>(`${base}/time/post-cost`, {
        method: "POST",
        body: { date: today(), labourAccountId: labour, fromAccountId: from },
      }),
    onSuccess: onDone,
  });
  const invoice = useMutation({
    mutationFn: () =>
      api<{ documentId: string; finance: ProjectFinance }>(
        `${base}/time/invoice`,
        { method: "POST", body: { date: today(), accountId: revenue } },
      ),
    onSuccess: (r) => onDone(r.finance),
  });
  const del = useMutation({
    mutationFn: (id: string) =>
      api<ProjectFinance>(`${base}/time/${id}`, { method: "DELETE" }),
    onSuccess: onDone,
  });
  const accSelect = (
    label: string,
    value: string,
    k: keyof typeof acc,
    list: { id: string; code: string; name: string }[],
    hint?: string,
  ) => (
    <Field label={label} hint={hint}>
      {(p) => (
        <Select
          {...p}
          value={value}
          onChange={(e) => setAcc((x) => ({ ...x, [k]: e.target.value }))}
        >
          <option value="">Choose an account</option>
          {list.map((a) => (
            <option key={a.id} value={a.id}>
              {a.code} {a.name}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader title="Time recorded" />
      {f.can.manage && open ? (
        <form
          aria-label="Record time"
          className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            record.mutate();
          }}
        >
          <Field label="Person">
            {(p) => (
              <Select
                {...p}
                value={t.personId}
                onChange={(e) => pick(e.target.value)}
              >
                <option value="">Me</option>
                {(people.data ?? []).map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Date">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={t.date}
                max={today()}
                onChange={(e) => setT((x) => ({ ...x, date: e.target.value }))}
                required
              />
            )}
          </Field>
          <Field label="Hours">
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                value={t.hours}
                onChange={(e) => setT((x) => ({ ...x, hours: e.target.value }))}
                required
              />
            )}
          </Field>
          <Field label="What was done">
            {(p) => (
              <Input
                {...p}
                value={t.description}
                maxLength={300}
                onChange={(e) =>
                  setT((x) => ({ ...x, description: e.target.value }))
                }
              />
            )}
          </Field>
          <Field
            label={`Cost an hour (${cur})`}
            hint="What the hour costs the business"
          >
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                value={t.costRate}
                onChange={(e) =>
                  setT((x) => ({ ...x, costRate: e.target.value }))
                }
                required
              />
            )}
          </Field>
          <Field label={`Billed an hour (${cur})`}>
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                value={t.billRate}
                disabled={!t.billable}
                onChange={(e) =>
                  setT((x) => ({ ...x, billRate: e.target.value }))
                }
              />
            )}
          </Field>
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-fg">
            <input
              type="checkbox"
              checked={t.billable}
              onChange={(e) =>
                setT((x) => ({ ...x, billable: e.target.checked }))
              }
            />
            Billable to the customer
          </label>
          <div className="self-end">
            <Button type="submit" loading={record.isPending}>
              Record time
            </Button>
          </div>
          <div className="md:col-span-4">
            <ErrorAlert title="Not recorded" error={record.error} />
          </div>
        </form>
      ) : null}
      {f.time.entries.length ? (
        <Table aria-label="Time recorded">
          <thead>
            <tr>
              <Th>Date</Th>
              <Th>Person</Th>
              <Th>Work</Th>
              <Th numeric>Hours</Th>
              <Th numeric>Cost</Th>
              <Th>Billing</Th>
              <Th>
                <span className="sr-only">Actions</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {f.time.entries.map((e) => (
              <Tr key={e.id}>
                <Td className="whitespace-nowrap">{date(e.date)}</Td>
                <Td>{e.person.name}</Td>
                <Td>{e.description ?? ""}</Td>
                <Td numeric className="num">
                  {e.hours}
                </Td>
                <Td numeric>
                  <Money value={e.cost} currency={cur} />
                  <span className="block text-xs text-fg-faint">
                    {e.costPosted ? "Posted" : "Not posted"}
                  </span>
                </Td>
                <Td>
                  {!e.billable ? (
                    <span className="text-fg-faint">Not billable</span>
                  ) : e.invoice ? (
                    <Link
                      className="text-accent hover:underline"
                      href={`/orgs/${orgId}/sales/invoices/${e.invoice.id}`}
                    >
                      {e.invoice.number ?? "Draft invoice"}
                    </Link>
                  ) : (
                    <Badge tone="warning">Not invoiced</Badge>
                  )}
                </Td>
                <Td>
                  {f.can.manage && !e.costPosted && !e.invoice ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => del.mutate(e.id)}
                      aria-label={`Remove the time on ${e.date}`}
                    >
                      Remove
                    </Button>
                  ) : null}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <EmptyState title="No time recorded yet">
          Record the hours worked on the project above.
        </EmptyState>
      )}
      <ErrorAlert title="Not removed" error={del.error} />
      {open && f.time.entries.length ? (
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4">
          {f.can.post ? (
            <>
              {accSelect(
                "Charge labour to",
                labour,
                "labourAccountId",
                expense,
              )}
              {accSelect(
                "Moved from",
                from,
                "fromAccountId",
                [...expense, ...(accounts?.liability ?? [])],
                "Such as labour recharged, or accrued wages",
              )}
              <div className="self-end">
                <Button
                  type="button"
                  variant="secondary"
                  loading={post.isPending}
                  disabled={f.time.costToPost === "0.00"}
                  onClick={() => post.mutate()}
                >
                  Post labour cost
                </Button>
              </div>
            </>
          ) : null}
          {f.customerSet ? (
            <>
              {accSelect(
                "Invoice to",
                revenue,
                "revenueAccountId",
                accounts?.revenue ?? [],
              )}
              <div className="self-end">
                <Button
                  type="button"
                  variant="secondary"
                  loading={invoice.isPending}
                  disabled={f.time.unbilled === "0.00"}
                  onClick={() => invoice.mutate()}
                >
                  Invoice billable time
                </Button>
              </div>
            </>
          ) : null}
          <div className="md:col-span-4">
            <ErrorAlert title="Not posted" error={post.error} />
            <ErrorAlert title="Not invoiced" error={invoice.error} />
            {invoice.data ? (
              <p className="text-sm text-positive" role="status">
                Draft invoice created.{" "}
                <Link
                  className="text-accent hover:underline"
                  href={`/orgs/${orgId}/sales/invoices/${invoice.data.documentId}`}
                >
                  Open it
                </Link>
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </Card>
  );
}

function Milestones({ f, cur, base, orgId, accounts, onDone, open }: Props) {
  const [m, setM] = useState({ name: "", amount: "", dueDate: "" });
  const [revenueId, setRevenueId] = useState("");
  const revenue =
    revenueId ||
    (
      accounts?.revenue.find((a) => /service/i.test(a.name)) ??
      accounts?.revenue[0]
    )?.id ||
    "";
  const add = useMutation({
    mutationFn: () =>
      api<ProjectFinance>(`${base}/milestones`, {
        method: "POST",
        body: { name: m.name, amount: m.amount, dueDate: m.dueDate || null },
      }),
    onSuccess: (r) => {
      onDone(r);
      setM({ name: "", amount: "", dueDate: "" });
    },
  });
  const act = useMutation({
    mutationFn: async ({
      id,
      what,
    }: {
      id: string;
      what: "reached" | "invoice" | "remove";
    }) => {
      if (what === "remove")
        return api<ProjectFinance>(`${base}/milestones/${id}`, {
          method: "DELETE",
        });
      if (what === "reached")
        return api<ProjectFinance>(`${base}/milestones/${id}/reached`, {
          method: "POST",
          body: { date: today() },
        });
      return (
        await api<{ finance: ProjectFinance }>(
          `${base}/milestones/${id}/invoice`,
          { method: "POST", body: { date: today(), accountId: revenue } },
        )
      ).finance;
    },
    onSuccess: onDone,
  });
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader title="Billing milestones" />
      {f.milestones.length ? (
        <Table aria-label="Billing milestones">
          <thead>
            <tr>
              <Th>Milestone</Th>
              <Th>Due</Th>
              <Th numeric>Amount</Th>
              <Th>Status</Th>
              <Th>
                <span className="sr-only">Actions</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {f.milestones.map((x) => (
              <Tr key={x.id}>
                <Td>{x.name}</Td>
                <Td className="whitespace-nowrap">
                  {x.dueDate ? date(x.dueDate) : ""}
                </Td>
                <Td numeric>
                  <Money value={x.amount} currency={cur} />
                </Td>
                <Td>
                  <Badge tone={MILESTONE[x.status].tone}>
                    {MILESTONE[x.status].label}
                  </Badge>{" "}
                  {x.invoice ? (
                    <Link
                      className="text-sm text-accent hover:underline"
                      href={`/orgs/${orgId}/sales/invoices/${x.invoice.id}`}
                    >
                      {x.invoice.number ?? "Draft invoice"}
                    </Link>
                  ) : null}
                </Td>
                <Td className="whitespace-nowrap">
                  {open && f.can.manage && x.status === "PLANNED" ? (
                    <>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          act.mutate({ id: x.id, what: "reached" })
                        }
                      >
                        Mark reached
                      </Button>{" "}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => act.mutate({ id: x.id, what: "remove" })}
                      >
                        Remove
                      </Button>
                    </>
                  ) : null}
                  {open && f.customerSet && x.status === "REACHED" ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => act.mutate({ id: x.id, what: "invoice" })}
                    >
                      Invoice it
                    </Button>
                  ) : null}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <p className="mt-2 text-sm text-fg-muted">
          No milestones yet. Add the points at which the customer is billed.
        </p>
      )}
      {f.milestones.some((x) => x.status === "REACHED") && f.customerSet ? (
        <div className="mt-3 max-w-sm">
          <Field label="Invoice milestones to">
            {(p) => (
              <Select
                {...p}
                value={revenue}
                onChange={(e) => setRevenueId(e.target.value)}
              >
                {(accounts?.revenue ?? []).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} {a.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
      ) : null}
      <ErrorAlert title="Not done" error={act.error} />
      {f.can.manage && open ? (
        <form
          aria-label="Add a milestone"
          className="mt-4 grid grid-cols-1 items-end gap-3 md:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            add.mutate();
          }}
        >
          <Field label="Milestone">
            {(p) => (
              <Input
                {...p}
                placeholder="Design approved"
                value={m.name}
                maxLength={120}
                onChange={(e) => setM((x) => ({ ...x, name: e.target.value }))}
                required
              />
            )}
          </Field>
          <Field label={`Amount (${cur})`}>
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                value={m.amount}
                onChange={(e) =>
                  setM((x) => ({ ...x, amount: e.target.value }))
                }
                required
              />
            )}
          </Field>
          <Field label="Due (optional)">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={m.dueDate}
                onChange={(e) =>
                  setM((x) => ({ ...x, dueDate: e.target.value }))
                }
              />
            )}
          </Field>
          <Button type="submit" loading={add.isPending}>
            Add milestone
          </Button>
          <div className="md:col-span-4">
            <ErrorAlert title="Not added" error={add.error} />
          </div>
        </form>
      ) : null}
    </Card>
  );
}
