"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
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
import { DateInput } from "@/components/report-bits";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import type {
  CashPool,
  GroupDetail,
  IcLoan,
  IcLoanAccounts,
  IcLoans,
} from "@/lib/consolidation";
import { date, today } from "@/lib/format";
import { useOrg } from "@/lib/org";
import { can } from "@/lib/types";

type Acc = {
  id: string;
  code: string;
  name: string;
  type: string;
  subtype: string | null;
  isPostable: boolean;
  isActive: boolean;
};

function useAccounts(orgId: string) {
  return useQuery({
    queryKey: ["accounts", orgId],
    enabled: !!orgId,
    queryFn: () => api<Acc[] | { items: Acc[] }>(`/v1/orgs/${orgId}/accounts`),
    select: (d) =>
      (Array.isArray(d) ? d : d.items).filter(
        (a) => a.isPostable && a.isActive,
      ),
  });
}

const isBank = (a: Acc) =>
  a.type === "ASSET" && ["BANK", "CASH"].includes(a.subtype ?? "");
const LOAN_ACCOUNTS: [
  keyof IcLoanAccounts,
  string,
  "lender" | "borrower",
  (a: Acc) => boolean,
][] = [
  [
    "lenderLoan",
    "Lender: loan receivable",
    "lender",
    (a) => a.type === "ASSET" && !isBank(a),
  ],
  ["lenderBank", "Lender: pays from", "lender", isBank],
  [
    "lenderIncome",
    "Lender: interest income",
    "lender",
    (a) => a.type === "REVENUE",
  ],
  [
    "borrowerLoan",
    "Borrower: loan payable",
    "borrower",
    (a) => a.type === "LIABILITY",
  ],
  ["borrowerBank", "Borrower: paid into", "borrower", isBank],
  [
    "borrowerExpense",
    "Borrower: interest expense",
    "borrower",
    (a) => a.type === "EXPENSE",
  ],
];
const KIND_LABEL = {
  ADVANCE: "Advance",
  INTEREST: "Interest charged",
  REPAYMENT: "Repayment",
} as const;

export default function GroupTreasuryPage() {
  const { org, orgId } = useOrg();
  const { groupId } = useParams<{ groupId: string }>();
  const base = `/v1/orgs/${orgId}/consolidation/groups/${groupId}`;
  const g = useQuery({
    queryKey: ["consolidation-group", orgId, groupId],
    queryFn: () => api<GroupDetail>(base),
  });
  const pool = useQuery({
    queryKey: ["cash-pool", orgId, groupId],
    queryFn: () => api<CashPool>(`${base}/cash-pool`),
    retry: false,
  });
  const loans = useQuery({
    queryKey: ["ic-loans", orgId, groupId],
    queryFn: () => api<IcLoans>(`${base}/loans`),
  });
  if (!org) return null;
  const p = pool.data;
  const c = p?.currency ?? g.data?.currency ?? org.functionalCurrency;
  const name = (id: string) =>
    p?.members.find((m) => m.entityId === id)?.name ??
    g.data?.members.find((m) => m.orgId === id)?.name ??
    "A company";
  return (
    <>
      <PageHeader
        title={g.data ? `Group treasury: ${g.data.name}` : "Group treasury"}
        description="Cash across the group's companies, where one company's surplus could cover another's shortfall, and loans between group companies, posted in both companies' books and eliminated in the consolidation. Talk2Tax records and suggests; it never moves money."
        actions={
          <Link href={`/orgs/${orgId}/consolidation/${groupId}`}>
            <Button variant="secondary">Consolidation</Button>
          </Link>
        }
      />
      <ErrorAlert title="Could not load the group" error={g.error} />
      <ErrorAlert title="Could not load the cash pool" error={pool.error} />
      {p ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Stat
              label="Group cash"
              value={<Money value={p.net} currency={c} signed />}
              tone="accent"
              sub={`Bank and cash on ${date(p.asOf)}`}
            />
            <Stat
              label="Surplus"
              value={<Money value={p.surplus} currency={c} />}
              tone="positive"
              sub="Above each company's balance to keep"
            />
            <Stat
              label="Shortfall"
              value={<Money value={p.shortfall} currency={c} />}
              tone={Number(p.shortfall) > 0 ? "negative" : "positive"}
              sub="Below each company's balance to keep"
            />
            <Stat
              label="Interest saved a year"
              value={<Money value={p.interestSaving} currency={c} />}
              tone="violet"
              sub={`At ${p.policy.debitRate}% borrowing and ${p.policy.creditRate}% on deposits`}
            />
          </div>
          <div className="grid grid-cols-1 gap-4">
            <Card className="overflow-x-auto">
              <div className="p-4 pb-0">
                <CardHeader
                  title="Cash by company"
                  description={`Each company's bank and cash in its own currency, against the balance it keeps, and in ${c} at the latest closing rate in the group.`}
                />
              </div>
              <Table aria-label="Cash by company">
                <thead>
                  <tr>
                    <Th>Company</Th>
                    <Th numeric>Bank and cash</Th>
                    <Th numeric>Overdrawn</Th>
                    <Th numeric>Keep</Th>
                    <Th numeric>Surplus</Th>
                    <Th numeric>Shortfall</Th>
                    <Th numeric>In {c}</Th>
                  </tr>
                </thead>
                <tbody>
                  {p.members.map((m) => (
                    <Tr key={m.entityId}>
                      <Td>
                        {m.name}{" "}
                        {m.currency !== c ? (
                          <span className="text-xs text-fg-faint">
                            {m.currency}
                          </span>
                        ) : null}
                      </Td>
                      <Td numeric>
                        <Money value={m.cash} currency={m.currency} signed />
                      </Td>
                      <Td numeric>
                        {Number(m.overdrawn) ? (
                          <Money value={m.overdrawn} currency={m.currency} />
                        ) : (
                          "—"
                        )}
                      </Td>
                      <Td numeric>
                        <Money value={m.target} currency={m.currency} />
                      </Td>
                      <Td numeric>
                        {Number(m.surplus) ? (
                          <Money value={m.surplus} currency={m.currency} />
                        ) : (
                          "—"
                        )}
                      </Td>
                      <Td numeric>
                        {Number(m.shortfall) ? (
                          <span className="text-negative">
                            <Money value={m.shortfall} currency={m.currency} />
                          </span>
                        ) : (
                          "—"
                        )}
                      </Td>
                      <Td numeric>
                        {m.inGroupCurrency === null ? (
                          <span className="text-xs text-fg-faint">No rate</span>
                        ) : (
                          <Money
                            value={m.inGroupCurrency}
                            currency={c}
                            signed
                          />
                        )}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
              {p.unconverted.length ? (
                <p className="p-3 text-xs text-fg-muted">
                  Left out of the group totals until a closing rate is set on
                  the consolidation: {p.unconverted.map(name).join(", ")}.
                </p>
              ) : null}
            </Card>
            <Card>
              <div className="p-4 pb-0">
                <CardHeader
                  title="Suggested sweeps"
                  description="Transfers from surplus to shortfall in the same currency, largest surplus first. Record one that is made as an intercompany loan below."
                />
              </div>
              <div className="space-y-2 p-4" aria-label="Suggested sweeps">
                {p.sweeps.map((s, i) => (
                  <div
                    key={i}
                    className="rounded-md border border-line p-3 text-sm"
                  >
                    <span className="font-medium">{name(s.fromEntityId)}</span>{" "}
                    to <span className="font-medium">{name(s.toEntityId)}</span>
                    : <Money value={s.amount} currency={s.currency} />
                  </div>
                ))}
                {p.uncovered.map((u) => (
                  <div
                    key={u.entityId}
                    className="rounded-md border border-line p-3 text-sm"
                  >
                    <Badge tone="warning">Not covered</Badge> {name(u.entityId)}{" "}
                    is short <Money value={u.amount} currency={u.currency} />{" "}
                    and no company has surplus {u.currency}.
                  </div>
                ))}
                {!p.sweeps.length && !p.uncovered.length ? (
                  <p role="status" className="text-sm text-fg-muted">
                    No company is below its balance to keep.
                  </p>
                ) : null}
                {Number(p.offsetInCompany) ? (
                  <p className="text-xs text-fg-muted">
                    Overdrafts offset by credit balances in the same company:{" "}
                    <Money value={p.offsetInCompany} currency={c} />.
                  </p>
                ) : null}
              </div>
            </Card>
          </div>
          {can(org.role, "budgets.manage") ? (
            <PoolSettings
              key={JSON.stringify([p.policy, p.targets])}
              pool={p}
              base={base}
              orgId={orgId}
              groupId={groupId}
            />
          ) : null}
        </>
      ) : null}

      {g.data ? <NewLoan g={g.data} base={base} orgId={orgId} /> : null}
      <Card className="mt-4 overflow-x-auto">
        <div className="p-4 pb-0">
          <CardHeader
            title="Intercompany loans"
            description="Each advance, interest charge and repayment is posted in both companies with the same reference, and eliminated by its exact amount in the consolidation. Interest is simple, on the balance each day, actual/365."
          />
        </div>
        <ErrorAlert title="Could not load the loans" error={loans.error} />
        {loans.data && !loans.data.items.length ? (
          <EmptyState title="No intercompany loans yet">
            Record a loan above, then its advances.
          </EmptyState>
        ) : null}
        <div className="space-y-3 p-4">
          {loans.data?.items.map((l) => (
            <LoanCard
              key={l.id}
              loan={l}
              base={base}
              orgId={orgId}
              groupId={groupId}
            />
          ))}
        </div>
        {loans.data?.hidden ? (
          <p className="px-4 pb-4 text-xs text-fg-muted">
            {loans.data.hidden} loan{loans.data.hidden === 1 ? "" : "s"} between
            companies whose journals you cannot read are not shown.
          </p>
        ) : null}
      </Card>
      {loans.data?.byCompany.length ? (
        <Card className="mt-4 overflow-x-auto">
          <div className="p-4 pb-0">
            <CardHeader
              title="Funding by company"
              description="What each company has lent to and borrowed from the rest of the group, including interest charged and not repaid."
            />
          </div>
          <Table aria-label="Funding by company">
            <thead>
              <tr>
                <Th>Company</Th>
                <Th numeric>Lent</Th>
                <Th numeric>Borrowed</Th>
                <Th numeric>Net</Th>
              </tr>
            </thead>
            <tbody>
              {loans.data.byCompany.map((b) => (
                <Tr key={b.orgId}>
                  <Td>{b.name}</Td>
                  <Td numeric>
                    <Money value={b.lent} currency={b.currency} />
                  </Td>
                  <Td numeric>
                    <Money value={b.borrowed} currency={b.currency} />
                  </Td>
                  <Td numeric>
                    <Money value={b.net} currency={b.currency} signed />
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : null}
      {p ? <p className="mt-4 text-sm text-fg-muted">{p.note}</p> : null}
    </>
  );
}

function PoolSettings({
  pool,
  base,
  orgId,
  groupId,
}: {
  pool: CashPool;
  base: string;
  orgId: string;
  groupId: string;
}) {
  const qc = useQueryClient();
  const [v, setV] = useState({
    creditRate: pool.policy.creditRate,
    debitRate: pool.policy.debitRate,
    targets: Object.fromEntries(
      pool.members.map((m) => [m.entityId, pool.targets[m.entityId] ?? "0"]),
    ),
  });
  const save = useMutation({
    mutationFn: () =>
      api<CashPool>(`${base}/cash-pool`, { method: "PUT", body: v }),
    onSuccess: (d) => qc.setQueryData(["cash-pool", orgId, groupId], d),
  });
  return (
    <Card className="mt-4 p-4">
      <CardHeader
        title="Pool settings"
        description="The balance each company keeps for its own needs, in its own currency, and the rates used to price the saving."
      />
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        {pool.members.map((m) => (
          <Field key={m.entityId} label={`${m.name}: keep (${m.currency})`}>
            {(p) => (
              <Input
                {...p}
                className="w-40 num"
                inputMode="decimal"
                value={v.targets[m.entityId] ?? ""}
                onChange={(e) =>
                  setV({
                    ...v,
                    targets: { ...v.targets, [m.entityId]: e.target.value },
                  })
                }
              />
            )}
          </Field>
        ))}
        <Field label="Deposit rate (%)">
          {(p) => (
            <Input
              {...p}
              className="w-24 num"
              inputMode="decimal"
              value={v.creditRate}
              onChange={(e) => setV({ ...v, creditRate: e.target.value })}
            />
          )}
        </Field>
        <Field label="Borrowing rate (%)">
          {(p) => (
            <Input
              {...p}
              className="w-24 num"
              inputMode="decimal"
              value={v.debitRate}
              onChange={(e) => setV({ ...v, debitRate: e.target.value })}
            />
          )}
        </Field>
        <Button type="submit" loading={save.isPending}>
          Save pool settings
        </Button>
      </form>
      {save.error ? (
        <div className="mt-2">
          <ErrorAlert title="Could not save" error={save.error} />
        </div>
      ) : null}
    </Card>
  );
}

function NewLoan({
  g,
  base,
  orgId,
}: {
  g: GroupDetail;
  base: string;
  orgId: string;
}) {
  const qc = useQueryClient();
  const members = g.members.filter((m) => m.name);
  const [v, setV] = useState({
    lenderOrgId: members[0]?.orgId ?? "",
    borrowerOrgId: members[1]?.orgId ?? "",
    principal: "",
    ratePercent: "",
    startDate: today(),
    maturityDate: "",
    description: "",
  });
  const [acc, setAcc] = useState<IcLoanAccounts>({
    lenderLoan: "",
    lenderBank: "",
    lenderIncome: "",
    borrowerLoan: "",
    borrowerBank: "",
    borrowerExpense: "",
  });
  const lenderAccounts = useAccounts(v.lenderOrgId);
  const borrowerAccounts = useAccounts(v.borrowerOrgId);
  const create = useMutation({
    mutationFn: () =>
      api<IcLoan>(`${base}/loans`, {
        method: "POST",
        body: { ...v, accounts: acc },
      }),
    onSuccess: () => {
      setV({ ...v, principal: "", description: "" });
      void qc.invalidateQueries({ queryKey: ["ic-loans", orgId, g.id] });
    },
  });
  if (members.length < 2) return null;
  return (
    <Card className="mt-4 p-4">
      <CardHeader
        title="New intercompany loan"
        description="A loan from one group company to another in the same currency. Recording it posts nothing; each advance is posted when it is made."
      />
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <Field label="Lender">
            {(p) => (
              <Select
                {...p}
                value={v.lenderOrgId}
                onChange={(e) => setV({ ...v, lenderOrgId: e.target.value })}
              >
                {members.map((m) => (
                  <option key={m.orgId} value={m.orgId}>
                    {m.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Borrower">
            {(p) => (
              <Select
                {...p}
                value={v.borrowerOrgId}
                onChange={(e) => setV({ ...v, borrowerOrgId: e.target.value })}
              >
                {members.map((m) => (
                  <option key={m.orgId} value={m.orgId}>
                    {m.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Loan amount">
            {(p) => (
              <Input
                {...p}
                className="num"
                inputMode="decimal"
                value={v.principal}
                onChange={(e) => setV({ ...v, principal: e.target.value })}
              />
            )}
          </Field>
          <Field label="Interest rate (% a year)">
            {(p) => (
              <Input
                {...p}
                className="num"
                inputMode="decimal"
                value={v.ratePercent}
                onChange={(e) => setV({ ...v, ratePercent: e.target.value })}
              />
            )}
          </Field>
          <DateInput
            label="Starts"
            value={v.startDate}
            onChange={(d) => setV({ ...v, startDate: d })}
          />
          <DateInput
            label="Due back"
            value={v.maturityDate}
            onChange={(d) => setV({ ...v, maturityDate: d })}
          />
          <div className="md:col-span-2">
            <Field label="Description">
              {(p) => (
                <Input
                  {...p}
                  value={v.description}
                  onChange={(e) => setV({ ...v, description: e.target.value })}
                />
              )}
            </Field>
          </div>
          {LOAN_ACCOUNTS.map(([k, label, side, fits]) => (
            <Field key={k} label={label}>
              {(p) => (
                <Select
                  {...p}
                  value={acc[k]}
                  onChange={(e) => setAcc({ ...acc, [k]: e.target.value })}
                >
                  <option value="">Choose</option>
                  {(
                    (side === "lender" ? lenderAccounts : borrowerAccounts)
                      .data ?? []
                  )
                    .filter(fits)
                    .map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.code} · {a.name}
                      </option>
                    ))}
                </Select>
              )}
            </Field>
          ))}
        </div>
        {create.error ? (
          <ErrorAlert title="Not recorded" error={create.error} />
        ) : null}
        <Button type="submit" loading={create.isPending}>
          Record loan
        </Button>
      </form>
    </Card>
  );
}

function LoanCard({
  loan: l,
  base,
  orgId,
  groupId,
}: {
  loan: IcLoan;
  base: string;
  orgId: string;
  groupId: string;
}) {
  const qc = useQueryClient();
  const [ev, setEv] = useState<{
    kind: "ADVANCE" | "INTEREST" | "REPAYMENT";
    date: string;
    amount: string;
  }>({ kind: "ADVANCE", date: today(), amount: "" });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["ic-loans", orgId, groupId] });
    void qc.invalidateQueries({ queryKey: ["cash-pool", orgId, groupId] });
    void qc.invalidateQueries({
      queryKey: ["consolidation-report", orgId, groupId],
    });
  };
  const post = useMutation({
    mutationFn: () =>
      api<IcLoan>(`${base}/loans/${l.id}/events`, {
        method: "POST",
        body: {
          kind: ev.kind,
          date: ev.date,
          amount: ev.amount.trim() || null,
        },
      }),
    onSuccess: () => {
      setEv({ ...ev, amount: "" });
      refresh();
    },
  });
  const reverse = useMutation({
    mutationFn: (id: string) =>
      api<IcLoan>(`${base}/loans/${l.id}/events/${id}/reverse`, {
        method: "POST",
        body: { date: today() },
      }),
    onSuccess: refresh,
  });
  const live = l.events.filter((e) => !e.reversedOn);
  const last = live.at(-1);
  return (
    <section
      aria-label={`Loan ${l.reference}`}
      className="rounded-md border border-line p-4"
    >
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="num text-fg-muted">{l.reference}</span>
        <span className="font-medium">
          {l.lender.name} to {l.borrower.name}
        </span>
        <span className="text-sm text-fg-muted">
          {l.description} · <Money value={l.principal} currency={l.currency} />{" "}
          at {l.ratePercent}% · {date(l.startDate)} to {date(l.maturityDate)}
        </span>
        {l.flags.map((f) => (
          <Badge
            key={f.kind}
            tone={
              f.severity === "CRITICAL"
                ? "negative"
                : f.severity === "WARNING"
                  ? "warning"
                  : "neutral"
            }
          >
            {f.detail}
          </Badge>
        ))}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm md:grid-cols-5">
        <div>
          <dt className="text-fg-muted">Advanced</dt>
          <dd>
            <Money value={l.balance.advanced} currency={l.currency} />
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted">Interest charged</dt>
          <dd>
            <Money value={l.balance.interest} currency={l.currency} />
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted">Repaid</dt>
          <dd>
            <Money value={l.balance.repaid} currency={l.currency} />
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted">Owed</dt>
          <dd className="font-semibold">
            <Money value={l.balance.outstanding} currency={l.currency} />
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted">Interest due today</dt>
          <dd>
            <Money value={l.interestDue.amount} currency={l.currency} />
            {l.interestDue.days ? (
              <span className="block text-xs text-fg-faint">
                {l.interestDue.days} days
              </span>
            ) : null}
          </dd>
        </div>
      </dl>
      {l.events.length ? (
        <Table aria-label={`Events of ${l.reference}`} className="mt-3">
          <thead>
            <tr>
              <Th>Date</Th>
              <Th>Event</Th>
              <Th numeric>Amount</Th>
              <Th>Entries</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {l.events.map((e) => (
              <Tr key={e.id}>
                <Td>{date(e.date)}</Td>
                <Td>
                  {KIND_LABEL[e.kind]}{" "}
                  {e.reversedOn ? (
                    <Badge tone="warning">Reversed {date(e.reversedOn)}</Badge>
                  ) : null}
                </Td>
                <Td numeric>
                  <Money value={e.amount} currency={l.currency} />
                </Td>
                <Td className="text-xs">
                  <Link
                    className="text-accent hover:underline"
                    href={`/orgs/${l.lender.orgId}/journals/${e.lenderEntryId}`}
                  >
                    Lender
                  </Link>{" "}
                  ·{" "}
                  <Link
                    className="text-accent hover:underline"
                    href={`/orgs/${l.borrower.orgId}/journals/${e.borrowerEntryId}`}
                  >
                    Borrower
                  </Link>
                </Td>
                <Td>
                  {last?.id === e.id ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Reverse the ${KIND_LABEL[e.kind].toLowerCase()} on ${l.reference}`}
                      disabled={reverse.isPending}
                      onClick={() => reverse.mutate(e.id)}
                    >
                      Reverse
                    </Button>
                  ) : null}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : null}
      <form
        className="mt-3 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          post.mutate();
        }}
      >
        <Field label="Record">
          {(p) => (
            <Select
              {...p}
              value={ev.kind}
              onChange={(e) =>
                setEv({ ...ev, kind: e.target.value as typeof ev.kind })
              }
            >
              <option value="ADVANCE">Advance</option>
              <option value="INTEREST">Interest charge</option>
              <option value="REPAYMENT">Repayment</option>
            </Select>
          )}
        </Field>
        <DateInput
          label="On"
          value={ev.date}
          onChange={(d) => setEv({ ...ev, date: d })}
        />
        <Field
          label="Amount"
          hint={
            ev.kind === "INTEREST"
              ? "Leave empty to work it out to the date"
              : undefined
          }
        >
          {(p) => (
            <Input
              {...p}
              className="w-40 num"
              inputMode="decimal"
              value={ev.amount}
              onChange={(e) => setEv({ ...ev, amount: e.target.value })}
            />
          )}
        </Field>
        <Button type="submit" variant="secondary" loading={post.isPending}>
          Post in both companies
        </Button>
      </form>
      {post.error ? (
        <div className="mt-2">
          <ErrorAlert title="Not posted" error={post.error} />
        </div>
      ) : null}
      {reverse.error ? (
        <div className="mt-2">
          <ErrorAlert title="Not reversed" error={reverse.error} />
        </div>
      ) : null}
    </section>
  );
}
