"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { D } from "@talk2tax/accounting-engine";
import {
  Badge,
  Button,
  Card,
  CardHeader,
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
import { date, today } from "@/lib/format";
import { useAccounts, useOrg } from "@/lib/org";
import { monthLabel } from "@/lib/payroll";
import type { BenefitKind, EmployeeBenefits } from "@/lib/payroll-controls";
import { can } from "@/lib/types";

/** Employee benefits accounting (PAY-015): gratuity provision, insurance premiums and monthly benefits. */
export default function EmployeeBenefitsPage() {
  const { org, orgId } = useOrg();
  const qc = useQueryClient();
  const [period, setPeriod] = useState(() => today().slice(0, 7));
  const ok = /^\d{4}-\d{2}$/.test(period);
  const q = useQuery({
    queryKey: ["employee-benefits", orgId, period],
    queryFn: () =>
      api<EmployeeBenefits>(
        `/v1/orgs/${orgId}/payroll/benefits?period=${period}`,
      ),
    enabled: ok,
  });
  const changed = () =>
    void qc.invalidateQueries({ queryKey: ["employee-benefits", orgId] });
  const post = useMutation({
    mutationFn: () =>
      api(`/v1/orgs/${orgId}/payroll/benefits/postings`, {
        method: "POST",
        body: { period },
      }),
    onSuccess: changed,
  });
  const voidIt = useMutation({
    mutationFn: (id: string) =>
      api(`/v1/orgs/${orgId}/payroll/benefits/postings/${id}/void`, {
        method: "POST",
        body: { reason: "Voided from the benefits page" },
      }),
    onSuccess: changed,
  });
  const end = useMutation({
    mutationFn: (id: string) =>
      api(`/v1/orgs/${orgId}/payroll/benefits/plans/${id}/end`, {
        method: "POST",
        body: { endMonth: period },
      }),
    onSuccess: changed,
  });
  if (!org) return null;
  const d = q.data;
  const manage = can(org.role, "payroll.manage");
  const poster = manage && can(org.role, "journals.post");
  const latest = d?.postings.find((p) => p.status === "POSTED");
  return (
    <>
      <PageHeader
        title="Employee benefits"
        description="Gratuity provided for service so far, insurance premiums spread over their cover and monthly benefits, accrued to the ledger month by month in one journal each."
      />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Field label="Month">
          {(x) => (
            <Input
              {...x}
              type="month"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            />
          )}
        </Field>
      </div>
      <ErrorAlert
        title="Could not load employee benefits"
        error={q.error ?? post.error ?? voidIt.error ?? end.error}
      />
      {d ? (
        <>
          <div className="mb-4 grid gap-4 sm:grid-cols-3">
            <Stat
              label="Gratuity provision"
              value={
                <Money
                  value={d.gratuity
                    .reduce((a, g) => a.plus(g.provision), new D(0))
                    .toFixed(2)}
                  currency="INR"
                />
              }
              sub={`If everyone left at the end of ${monthLabel(period)}`}
            />
            <Stat
              label="Payable if they left"
              value={
                <Money
                  value={d.gratuity
                    .reduce((a, g) => a.plus(g.payableIfLeft), new D(0))
                    .toFixed(2)}
                  currency="INR"
                />
              }
              sub="Five years' service or more"
            />
            <Stat
              label={`Benefits for ${monthLabel(period)}`}
              value={
                <Money
                  value={d.posting?.total ?? d.preview?.total ?? "0"}
                  currency="INR"
                />
              }
              sub={d.posting ? "Posted" : "Not posted yet"}
            />
          </div>
          <Card className="mb-4 overflow-x-auto p-4">
            <CardHeader
              title="Benefits this month"
              description={
                d.posting
                  ? `Posted to the ledger for ${monthLabel(period)}.`
                  : `What posting ${monthLabel(period)} would accrue: Dr employee benefits, Cr gratuity provision, prepaid benefits or benefits payable.`
              }
              actions={
                d.posting ? (
                  <Link
                    className="text-sm text-accent hover:underline"
                    href={`/orgs/${orgId}/journals/${d.posting.journalEntryId}`}
                  >
                    Journal
                  </Link>
                ) : null
              }
            />
            {d.preview ? (
              <>
                <Table aria-label="Benefits to accrue">
                  <thead>
                    <tr>
                      <Th>Benefit</Th>
                      <Th>Employee</Th>
                      <Th numeric>Amount</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.preview.lines.map((l, i) => (
                      <Tr key={`${l.planId}-${i}`}>
                        <Td>
                          {d.plans.find((p) => p.id === l.planId)?.name ??
                            l.kind}
                        </Td>
                        <Td>{l.employee ?? "Everyone covered"}</Td>
                        <Td numeric>
                          <Money value={l.amount} currency="INR" />
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
                {poster ? (
                  <Button
                    className="mt-3"
                    loading={post.isPending}
                    disabled={!d.preview.lines.length}
                    onClick={() => post.mutate()}
                  >
                    Post benefits for {monthLabel(period)}
                  </Button>
                ) : null}
              </>
            ) : null}
            {d.posting && poster && latest?.id === d.posting.id ? (
              <Button
                className="mt-3"
                variant="ghost"
                loading={voidIt.isPending}
                onClick={() => voidIt.mutate(d.posting!.id)}
              >
                Void this month
              </Button>
            ) : null}
          </Card>
          <Card className="mb-4 overflow-x-auto p-4">
            <CardHeader title="Benefit plans" />
            {d.plans.length ? (
              <Table aria-label="Benefit plans">
                <thead>
                  <tr>
                    <Th>Benefit</Th>
                    <Th>Kind</Th>
                    <Th>Covers</Th>
                    <Th numeric>Amount</Th>
                    <Th numeric>This month</Th>
                    <Th>Status</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody>
                  {d.plans.map((p) => (
                    <Tr key={p.id}>
                      <Td>
                        {p.name}
                        <span className="block text-xs text-fg-muted">
                          {p.reference}
                        </span>
                      </Td>
                      <Td>{p.kindLabel}</Td>
                      <Td>
                        {p.employees ? p.employees.join(", ") : "Everyone"}
                        {p.kind === "INSURANCE" && p.startMonth ? (
                          <span className="block text-xs text-fg-muted">
                            {p.coverMonths} months from{" "}
                            {monthLabel(p.startMonth)}, paid{" "}
                            {p.paidOn ? date(p.paidOn) : ""}
                          </span>
                        ) : null}
                      </Td>
                      <Td numeric>
                        {p.amount ? (
                          <Money value={p.amount} currency="INR" />
                        ) : p.ceiling ? (
                          <span className="text-xs text-fg-muted">
                            Ceiling {Number(p.ceiling).toLocaleString("en-IN")}
                          </span>
                        ) : (
                          "–"
                        )}
                      </Td>
                      <Td numeric>
                        {p.thisMonth ? (
                          <Money value={p.thisMonth} currency="INR" />
                        ) : (
                          "–"
                        )}
                      </Td>
                      <Td>
                        <Badge
                          tone={p.status === "ACTIVE" ? "positive" : "neutral"}
                        >
                          {p.status === "ACTIVE"
                            ? "Active"
                            : `Ended ${p.endMonth ? monthLabel(p.endMonth) : ""}`}
                        </Badge>
                      </Td>
                      <Td className="text-right">
                        {manage && p.status === "ACTIVE" ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`End ${p.name} after ${monthLabel(period)}`}
                            loading={end.isPending && end.variables === p.id}
                            onClick={() => end.mutate(p.id)}
                          >
                            End
                          </Button>
                        ) : null}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <p className="mt-2 text-sm text-fg-muted">
                No benefits set up yet.
              </p>
            )}
          </Card>
          {manage ? (
            <AddBenefitCard orgId={orgId} onDone={changed} canPay={poster} />
          ) : null}
          {d.gratuity.length ? (
            <Card className="mb-4 overflow-x-auto p-4">
              <CardHeader
                title="Gratuity register"
                description="15/26 of monthly wages (basic and DA) for each year of service, capped at the ceiling. The statutory estimate, not an actuarial valuation."
              />
              <Table aria-label="Gratuity register">
                <thead>
                  <tr>
                    <Th>Employee</Th>
                    <Th>Joined</Th>
                    <Th numeric>Monthly wages</Th>
                    <Th numeric>Provision</Th>
                    <Th numeric>Provided so far</Th>
                    <Th numeric>Payable if they left</Th>
                  </tr>
                </thead>
                <tbody>
                  {d.gratuity.map((g) => (
                    <Tr key={g.employeeId}>
                      <Td>{g.employee}</Td>
                      <Td>{date(g.joined)}</Td>
                      <Td numeric>
                        <Money value={g.wages} currency="INR" />
                      </Td>
                      <Td numeric>
                        <Money value={g.provision} currency="INR" />
                      </Td>
                      <Td numeric>
                        <Money value={g.providedSoFar} currency="INR" />
                      </Td>
                      <Td numeric>
                        {g.eligible ? (
                          <Money value={g.payableIfLeft} currency="INR" />
                        ) : (
                          <span className="text-xs text-fg-muted">
                            Under five years
                          </span>
                        )}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : null}
          {d.postings.length ? (
            <Card className="mb-4 overflow-x-auto p-4">
              <CardHeader title="Benefit postings" />
              <Table aria-label="Benefit postings">
                <thead>
                  <tr>
                    <Th>Month</Th>
                    <Th numeric>Total</Th>
                    <Th>Status</Th>
                  </tr>
                </thead>
                <tbody>
                  {d.postings.map((p) => (
                    <Tr key={p.id}>
                      <Td>
                        <Link
                          className="text-accent hover:underline"
                          href={`/orgs/${orgId}/journals/${p.journalEntryId}`}
                        >
                          {monthLabel(p.period)}
                        </Link>
                      </Td>
                      <Td numeric>
                        <Money value={p.total} currency="INR" />
                      </Td>
                      <Td>
                        <Badge
                          tone={p.status === "POSTED" ? "positive" : "neutral"}
                        >
                          {p.status === "POSTED" ? "Posted" : "Void"}
                        </Badge>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : null}
        </>
      ) : null}
    </>
  );
}

function AddBenefitCard({
  orgId,
  onDone,
  canPay,
}: {
  orgId: string;
  onDone: () => void;
  canPay: boolean;
}) {
  const accounts = useAccounts();
  const banks = (accounts.data ?? []).filter(
    (a) =>
      a.isPostable && a.isActive && ["BANK", "CASH"].includes(a.subtype ?? ""),
  );
  const blank = {
    name: "",
    kind: "INSURANCE" as BenefitKind,
    amount: "",
    startMonth: today().slice(0, 7),
    coverMonths: "12",
    paidOn: today(),
    bankAccountId: "",
  };
  const [v, setV] = useState(blank);
  const add = useMutation({
    mutationFn: () =>
      api(`/v1/orgs/${orgId}/payroll/benefits/plans`, {
        method: "POST",
        body:
          v.kind === "GRATUITY"
            ? { name: v.name, kind: v.kind }
            : v.kind === "MONTHLY"
              ? {
                  name: v.name,
                  kind: v.kind,
                  amount: v.amount,
                  startMonth: v.startMonth,
                }
              : {
                  name: v.name,
                  kind: v.kind,
                  amount: v.amount,
                  startMonth: v.startMonth,
                  coverMonths: Number(v.coverMonths),
                  paidOn: v.paidOn,
                  bankAccountId: v.bankAccountId || banks[0]?.id,
                },
      }),
    onSuccess: () => {
      setV({ ...blank, kind: v.kind });
      onDone();
    },
  });
  return (
    <Card className="mb-4 p-4">
      <CardHeader
        title="Add a benefit"
        description="An insurance premium is posted as paid now (Dr prepaid employee benefits, Cr the bank) and spread over its cover."
      />
      <form
        aria-label="Add a benefit"
        className="grid grid-cols-1 gap-3 md:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate();
        }}
      >
        <Field label="Kind">
          {(x) => (
            <Select
              {...x}
              value={v.kind}
              onChange={(e) =>
                setV({ ...v, kind: e.target.value as BenefitKind })
              }
            >
              <option value="INSURANCE">Insurance premium</option>
              <option value="MONTHLY">Monthly benefit</option>
              <option value="GRATUITY">Gratuity provision</option>
            </Select>
          )}
        </Field>
        <Field label="Name">
          {(x) => (
            <Input
              {...x}
              value={v.name}
              onChange={(e) => setV({ ...v, name: e.target.value })}
            />
          )}
        </Field>
        {v.kind !== "GRATUITY" ? (
          <>
            <Field
              label={
                v.kind === "INSURANCE" ? "Premium" : "Per employee a month"
              }
            >
              {(x) => (
                <Input
                  {...x}
                  inputMode="decimal"
                  value={v.amount}
                  onChange={(e) => setV({ ...v, amount: e.target.value })}
                />
              )}
            </Field>
            <Field label="From month">
              {(x) => (
                <Input
                  {...x}
                  type="month"
                  value={v.startMonth}
                  onChange={(e) => setV({ ...v, startMonth: e.target.value })}
                />
              )}
            </Field>
          </>
        ) : null}
        {v.kind === "INSURANCE" ? (
          <>
            <Field label="Months covered">
              {(x) => (
                <Input
                  {...x}
                  inputMode="numeric"
                  value={v.coverMonths}
                  onChange={(e) => setV({ ...v, coverMonths: e.target.value })}
                />
              )}
            </Field>
            <Field label="Paid on">
              {(x) => (
                <Input
                  {...x}
                  type="date"
                  value={v.paidOn}
                  onChange={(e) => setV({ ...v, paidOn: e.target.value })}
                />
              )}
            </Field>
            <Field label="Paid from">
              {(x) => (
                <Select
                  {...x}
                  value={v.bankAccountId || banks[0]?.id || ""}
                  onChange={(e) =>
                    setV({ ...v, bankAccountId: e.target.value })
                  }
                >
                  {banks.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} · {a.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </>
        ) : null}
        <div className="md:col-span-4">
          <ErrorAlert title="Could not add the benefit" error={add.error} />
          <Button
            type="submit"
            loading={add.isPending}
            disabled={!v.name.trim() || (v.kind === "INSURANCE" && !canPay)}
          >
            Add benefit
          </Button>
        </div>
      </form>
    </Card>
  );
}
