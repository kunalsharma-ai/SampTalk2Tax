"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Dialog,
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
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { useOrg } from "@/lib/org";
import {
  type CovenantKind,
  type DebtOverview,
  FREQUENCY,
  type FinancingResult,
  type Frequency,
  type RefinanceResult,
  STATUS,
} from "@/lib/treasury-debt";

export default function TreasuryDebtPage() {
  const { org, orgId } = useOrg();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["treasury-debt", orgId],
    queryFn: () => api<DebtOverview>(`/v1/orgs/${orgId}/treasury/debt`),
  });
  const [adding, setAdding] = useState(false);
  const act = useMutation({
    mutationFn: ({ id, what }: { id: string; what: "tests" | "retire" }) =>
      api(`/v1/orgs/${orgId}/treasury/debt/covenants/${id}/${what}`, {
        method: "POST",
        body: what === "tests" ? {} : undefined,
      }),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: ["treasury-debt", orgId] }),
  });
  if (!org) return null;
  const cur = org.functionalCurrency;
  const d = q.data;
  const show = (unit: "RATIO" | "MONEY", v: string | null) =>
    v === null ? (
      "—"
    ) : unit === "MONEY" ? (
      <Money value={v} currency={cur} signed />
    ) : (
      `${v}×`
    );
  return (
    <>
      <PageHeader
        title="Debt and covenants"
        description="Loan covenants tested against the books, financing options compared on their full cost, and whether refinancing a loan pays. Analysis only: borrowing and repaying go through Loans."
        actions={
          <Link href={`/orgs/${orgId}/loans`}>
            <Button variant="secondary">Loans</Button>
          </Link>
        }
      />
      <ErrorAlert title="Could not load debt" error={q.error} />
      {d ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Stat
              label="Loans outstanding"
              value={<Money value={d.facts.totalDebt} currency={cur} />}
              tone="violet"
              sub={
                <>
                  Due in 12 months{" "}
                  <Money value={d.facts.debtService} currency={cur} />
                </>
              }
            />
            <Stat
              label="EBITDA, 12 months"
              value={<Money value={d.facts.ebitda} currency={cur} signed />}
              tone="accent"
              sub={`${date(d.facts.from)} to ${date(d.facts.to)}`}
            />
            <Stat
              label="Covenants"
              value={String(d.summary.active)}
              sub={`${d.summary.breached} breached, ${d.summary.atRisk} at risk`}
              tone={
                d.summary.breached
                  ? "negative"
                  : d.summary.atRisk
                    ? "warning"
                    : "positive"
              }
            />
            <Stat
              label="Net worth"
              value={<Money value={d.facts.netWorth} currency={cur} signed />}
              sub="Assets less liabilities"
            />
          </div>
          <Card className="overflow-x-auto">
            <div className="flex items-start justify-between gap-3 p-4 pb-0">
              <CardHeader title="Loan covenants" description={d.note} />
              {d.can.manage ? (
                <Button onClick={() => setAdding(true)}>Add covenant</Button>
              ) : null}
            </div>
            {d.covenants.length ? (
              <Table aria-label="Covenants">
                <thead>
                  <tr>
                    <Th>Covenant</Th>
                    <Th>Loan</Th>
                    <Th numeric>Limit</Th>
                    <Th numeric>Now</Th>
                    <Th numeric>Headroom</Th>
                    <Th>Status</Th>
                    <Th>Next test</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody>
                  {d.covenants.map((c) => (
                    <Tr key={c.id}>
                      <Td>
                        <span className="font-medium">{c.label}</span>
                        {c.lender ? (
                          <span className="block text-xs text-fg-faint">
                            {c.lender}
                          </span>
                        ) : null}
                      </Td>
                      <Td>
                        {c.loan
                          ? `${c.loan.reference} ${c.loan.name}`
                          : "All borrowing"}
                      </Td>
                      <Td numeric>
                        {c.test.comparator === "AT_LEAST"
                          ? "at least "
                          : "at most "}
                        {show(c.unit, c.threshold)}
                      </Td>
                      <Td numeric>{show(c.unit, c.test.value)}</Td>
                      <Td numeric>
                        {c.test.headroom === null ? "—" : `${c.test.headroom}%`}
                      </Td>
                      <Td>
                        {c.active ? (
                          <span title={c.test.reason}>
                            <Badge tone={STATUS[c.test.status].tone}>
                              {STATUS[c.test.status].label}
                            </Badge>
                          </span>
                        ) : (
                          <Badge tone="neutral">Retired</Badge>
                        )}
                      </Td>
                      <Td className="whitespace-nowrap">
                        {c.nextTest
                          ? `${date(c.nextTest)} · ${FREQUENCY[c.frequency]}`
                          : "—"}
                        {c.lastTest ? (
                          <span className="block text-xs text-fg-faint">
                            Recorded {date(c.lastTest.asOf)}:{" "}
                            {STATUS[c.lastTest.status].label}
                          </span>
                        ) : null}
                      </Td>
                      <Td>
                        {d.can.manage && c.active ? (
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="secondary"
                              aria-label={`Record test of ${c.label}`}
                              loading={
                                act.isPending &&
                                act.variables?.id === c.id &&
                                act.variables.what === "tests"
                              }
                              onClick={() =>
                                act.mutate({ id: c.id, what: "tests" })
                              }
                            >
                              Record test
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={`Retire ${c.label}`}
                              onClick={() =>
                                act.mutate({ id: c.id, what: "retire" })
                              }
                            >
                              Retire
                            </Button>
                          </div>
                        ) : null}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="No covenants">
                Add the limits your lenders set, such as debt service coverage
                or debt to EBITDA, to see them tested against the books.
              </EmptyState>
            )}
            <div className="px-4 pb-4">
              <ErrorAlert title="Not done" error={act.error} />
            </div>
          </Card>
          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <FinancingCard currency={cur} />
            <RefinanceCard currency={cur} loans={d.loans} />
          </div>
          {adding ? (
            <CovenantDialog d={d} onClose={() => setAdding(false)} />
          ) : null}
        </>
      ) : null}
    </>
  );
}

function CovenantDialog({
  d,
  onClose,
}: {
  d: DebtOverview;
  onClose: () => void;
}) {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    kind: "DSCR" as CovenantKind,
    threshold: "",
    loanId: "",
    frequency: "QUARTERLY" as Frequency,
    warnPercent: "10",
    lender: "",
  });
  const save = useMutation({
    mutationFn: () =>
      api(`/v1/orgs/${orgId}/treasury/debt/covenants`, {
        method: "POST",
        body: {
          kind: form.kind,
          threshold: form.threshold.trim(),
          loanId: form.loanId || null,
          frequency: form.frequency,
          warnPercent: Number(form.warnPercent),
          lender: form.lender.trim() || null,
          note: null,
        },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["treasury-debt", orgId] });
      onClose();
    },
  });
  const def = d.kinds[form.kind];
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Add covenant"
      description={def.formula}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Covenant">
          {(p) => (
            <Select
              {...p}
              value={form.kind}
              onChange={(e) =>
                setForm({ ...form, kind: e.target.value as CovenantKind })
              }
            >
              {Object.entries(d.kinds).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label} (
                  {v.comparator === "AT_LEAST" ? "at least" : "at most"})
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field
          label={
            def.unit === "MONEY" ? `Limit (${d.currency})` : "Limit (times)"
          }
        >
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              className="num"
              value={form.threshold}
              onChange={(e) => setForm({ ...form, threshold: e.target.value })}
            />
          )}
        </Field>
        <Field label="Loan">
          {(p) => (
            <Select
              {...p}
              value={form.loanId}
              onChange={(e) => setForm({ ...form, loanId: e.target.value })}
            >
              <option value="">All borrowing</option>
              {d.loans.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.reference} {l.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tested">
            {(p) => (
              <Select
                {...p}
                value={form.frequency}
                onChange={(e) =>
                  setForm({ ...form, frequency: e.target.value as Frequency })
                }
              >
                {Object.entries(FREQUENCY).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Warn within (%)">
            {(p) => (
              <Input
                {...p}
                inputMode="numeric"
                className="num"
                value={form.warnPercent}
                onChange={(e) =>
                  setForm({ ...form, warnPercent: e.target.value })
                }
              />
            )}
          </Field>
        </div>
        <Field label="Lender (optional)">
          {(p) => (
            <Input
              {...p}
              maxLength={120}
              value={form.lender}
              onChange={(e) => setForm({ ...form, lender: e.target.value })}
            />
          )}
        </Field>
        <ErrorAlert title="Not saved" error={save.error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={save.isPending}>
            Add covenant
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

const blankOption = (name: string, rate: string, fee: string) => ({
  name,
  principal: "1000000",
  annualRate: rate,
  months: "36",
  feePercent: fee,
  fixedFees: "0",
});

function FinancingCard({ currency }: { currency: string }) {
  const { orgId } = useOrg();
  const [opts, setOpts] = useState([
    blankOption("Option A", "10", "1"),
    blankOption("Option B", "9.5", "2"),
  ]);
  const run = useMutation({
    mutationFn: () =>
      api<FinancingResult>(`/v1/orgs/${orgId}/treasury/debt/financing`, {
        method: "POST",
        body: {
          options: opts.map((o) => ({
            name: o.name.trim(),
            principal: o.principal.trim(),
            annualRate: o.annualRate.trim(),
            months: Number(o.months),
            method: "EMI",
            feePercent: o.feePercent.trim(),
            fixedFees: o.fixedFees.trim(),
          })),
        },
      }),
  });
  const set =
    (i: number, k: keyof ReturnType<typeof blankOption>) =>
    (e: React.ChangeEvent<HTMLInputElement>) =>
      setOpts(
        opts.map((o, j) => (j === i ? { ...o, [k]: e.target.value } : o)),
      );
  const r = run.data;
  return (
    <Card className="overflow-x-auto">
      <div className="p-4 pb-0">
        <CardHeader
          title="Financing options"
          description="Compare loans on interest and fees together, the effective annual rate, and what each does to debt service coverage and debt to EBITDA."
        />
      </div>
      <form
        className="flex flex-col gap-3 px-4 pb-4"
        onSubmit={(e) => {
          e.preventDefault();
          run.mutate();
        }}
      >
        {opts.map((o, i) => (
          <div key={i} className="grid grid-cols-2 gap-2 md:grid-cols-5">
            <Field label={`Option ${i + 1} name`}>
              {(p) => <Input {...p} value={o.name} onChange={set(i, "name")} />}
            </Field>
            <Field label={`Option ${i + 1} amount`}>
              {(p) => (
                <Input
                  {...p}
                  inputMode="decimal"
                  className="num"
                  value={o.principal}
                  onChange={set(i, "principal")}
                />
              )}
            </Field>
            <Field label={`Option ${i + 1} rate (%)`}>
              {(p) => (
                <Input
                  {...p}
                  inputMode="decimal"
                  className="num"
                  value={o.annualRate}
                  onChange={set(i, "annualRate")}
                />
              )}
            </Field>
            <Field label={`Option ${i + 1} months`}>
              {(p) => (
                <Input
                  {...p}
                  inputMode="numeric"
                  className="num"
                  value={o.months}
                  onChange={set(i, "months")}
                />
              )}
            </Field>
            <Field label={`Option ${i + 1} fee (%)`}>
              {(p) => (
                <Input
                  {...p}
                  inputMode="decimal"
                  className="num"
                  value={o.feePercent}
                  onChange={set(i, "feePercent")}
                />
              )}
            </Field>
          </div>
        ))}
        <div className="flex gap-2">
          <Button type="submit" variant="secondary" loading={run.isPending}>
            Compare
          </Button>
          {opts.length < 4 ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                setOpts([
                  ...opts,
                  blankOption(
                    `Option ${String.fromCharCode(65 + opts.length)}`,
                    "10",
                    "1",
                  ),
                ])
              }
            >
              Add option
            </Button>
          ) : null}
        </div>
        <ErrorAlert title="Could not compare" error={run.error} />
      </form>
      {r ? (
        <Table aria-label="Financing comparison">
          <thead>
            <tr>
              <Th>Option</Th>
              <Th numeric>Installment</Th>
              <Th numeric>Interest and fees</Th>
              <Th numeric>Effective rate</Th>
              <Th numeric>Coverage after</Th>
              <Th numeric>Debt to EBITDA after</Th>
            </tr>
          </thead>
          <tbody>
            {r.options.map((o) => (
              <Tr key={o.name}>
                <Td>
                  {o.name}{" "}
                  {o.name === r.cheapest ? (
                    <Badge tone="positive">Cheapest</Badge>
                  ) : null}
                  {o.issues.length ? (
                    <span className="block text-xs text-negative">
                      {o.issues.join(" ")}
                    </span>
                  ) : null}
                </Td>
                <Td numeric>
                  <Money value={o.installment} currency={currency} />
                </Td>
                <Td numeric>
                  <Money value={o.totalCost} currency={currency} />
                </Td>
                <Td numeric>{o.effectiveRate}%</Td>
                <Td numeric>{o.dscrAfter ? `${o.dscrAfter}×` : "—"}</Td>
                <Td numeric>{o.leverageAfter ? `${o.leverageAfter}×` : "—"}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : null}
    </Card>
  );
}

function RefinanceCard({
  currency,
  loans,
}: {
  currency: string;
  loans: DebtOverview["loans"];
}) {
  const { orgId } = useOrg();
  const [form, setForm] = useState({
    loanId: loans[0]?.id ?? "",
    newRate: "",
    newMonths: "",
    prepaymentPercent: "2",
    fees: "0",
  });
  const run = useMutation({
    mutationFn: () =>
      api<RefinanceResult>(`/v1/orgs/${orgId}/treasury/debt/refinancing`, {
        method: "POST",
        body: {
          loanId: form.loanId,
          newRate: form.newRate.trim(),
          newMonths: Number(form.newMonths),
          method: "EMI",
          prepaymentPercent: form.prepaymentPercent.trim(),
          fees: form.fees.trim(),
        },
      }),
  });
  const r = run.data;
  return (
    <Card className="overflow-x-auto">
      <div className="p-4 pb-0">
        <CardHeader
          title="Refinancing"
          description="The interest left on a loan against a new loan for its balance, after the prepayment charge and fees, and the month the savings cover those costs."
        />
      </div>
      {loans.length ? (
        <form
          className="grid grid-cols-2 items-end gap-3 px-4 pb-4 md:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            run.mutate();
          }}
        >
          <Field label="Loan to refinance">
            {(p) => (
              <Select
                {...p}
                value={form.loanId}
                onChange={(e) => setForm({ ...form, loanId: e.target.value })}
              >
                {loans.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.reference} {l.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="New rate (%)">
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                className="num"
                value={form.newRate}
                onChange={(e) => setForm({ ...form, newRate: e.target.value })}
              />
            )}
          </Field>
          <Field label="New term (months)">
            {(p) => (
              <Input
                {...p}
                inputMode="numeric"
                className="num"
                value={form.newMonths}
                onChange={(e) =>
                  setForm({ ...form, newMonths: e.target.value })
                }
              />
            )}
          </Field>
          <Field label="Prepayment charge (%)">
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                className="num"
                value={form.prepaymentPercent}
                onChange={(e) =>
                  setForm({ ...form, prepaymentPercent: e.target.value })
                }
              />
            )}
          </Field>
          <Field label={`New loan fees (${currency})`}>
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                className="num"
                value={form.fees}
                onChange={(e) => setForm({ ...form, fees: e.target.value })}
              />
            )}
          </Field>
          <Button type="submit" variant="secondary" loading={run.isPending}>
            Work it out
          </Button>
          <div className="col-span-full">
            <ErrorAlert title="Could not work it out" error={run.error} />
          </div>
        </form>
      ) : (
        <EmptyState title="No active loans">
          Add a loan under Loans to test refinancing it.
        </EmptyState>
      )}
      {r ? (
        <>
          <Table aria-label="Refinancing">
            <thead>
              <tr>
                <Th />
                <Th numeric>Installment</Th>
                <Th numeric>Months</Th>
                <Th numeric>Interest left</Th>
                <Th>Ends</Th>
              </tr>
            </thead>
            <tbody>
              <Tr>
                <Td>
                  Keep {r.loan.reference} at {r.loan.annualRate}%
                </Td>
                <Td numeric>
                  <Money value={r.current.installment} currency={currency} />
                </Td>
                <Td numeric>{r.current.months}</Td>
                <Td numeric>
                  <Money value={r.current.interest} currency={currency} />
                </Td>
                <Td>{date(r.current.endsOn)}</Td>
              </Tr>
              <Tr>
                <Td>Refinance</Td>
                <Td numeric>
                  <Money value={r.proposed.installment} currency={currency} />
                </Td>
                <Td numeric>{r.proposed.months}</Td>
                <Td numeric>
                  <Money value={r.proposed.interest} currency={currency} />
                </Td>
                <Td>{date(r.proposed.endsOn)}</Td>
              </Tr>
            </tbody>
          </Table>
          <div className="flex flex-col gap-1 p-4 text-sm">
            <p>
              Charges and fees <Money value={r.costs} currency={currency} />,
              net saving{" "}
              <span className="font-medium">
                <Money value={r.netSaving} currency={currency} signed />
              </span>
            </p>
            <p>
              <Badge
                tone={r.recommendation === "REFINANCE" ? "positive" : "warning"}
              >
                {r.recommendation === "REFINANCE"
                  ? "Refinancing pays"
                  : "Keep the loan"}
              </Badge>{" "}
              <span className="text-fg-muted">{r.reason}</span>
            </p>
          </div>
        </>
      ) : null}
    </Card>
  );
}
