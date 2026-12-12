"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import type {
  EmployeeLoan,
  EmployeeLoanKind,
  EmployeeLoans,
} from "@/lib/payroll-controls";
import { can } from "@/lib/types";

const STATUS = {
  ACTIVE: { label: "Being recovered", tone: "warning" },
  CLOSED: { label: "Paid off", tone: "positive" },
  VOID: { label: "Void", tone: "neutral" },
} as const;
const KIND: Record<EmployeeLoanKind, string> = {
  ADVANCE: "Salary advance",
  LOAN: "Loan",
};

/** Salary advances and employee loans, recovered from net pay by pay runs (PAY-013, PAY-014). */
export default function EmployeeLoansPage() {
  const { org, orgId } = useOrg();
  const qc = useQueryClient();
  const [open, setOpen] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["employee-loans", orgId],
    queryFn: () => api<EmployeeLoans>(`/v1/orgs/${orgId}/payroll/loans`),
  });
  const accounts = useAccounts();
  const banks = (accounts.data ?? []).filter(
    (a) =>
      a.isPostable && a.isActive && ["BANK", "CASH"].includes(a.subtype ?? ""),
  );
  const changed = () => {
    void qc.invalidateQueries({ queryKey: ["employee-loans", orgId] });
    void qc.invalidateQueries({ queryKey: ["pay-runs", orgId] });
  };
  if (!org) return null;
  const d = q.data;
  const manage =
    can(org.role, "payroll.manage") && can(org.role, "journals.post");
  const shown = d?.loans.find((l) => l.id === open) ?? null;
  return (
    <>
      <PageHeader
        title="Employee loans and advances"
        description="Money paid to employees ahead of salary, or lent to them. Each pay run takes the monthly recovery out of net pay, oldest first and never more than the net pay; employees can also pay back directly."
      />
      <ErrorAlert title="Could not load loans and advances" error={q.error} />
      {d ? (
        <>
          <div className="mb-4 grid gap-4 sm:grid-cols-2">
            <Stat
              label="Still owed by employees"
              value={<Money value={d.outstanding} currency="INR" />}
              sub="Employee loans and advances account"
            />
            <Stat
              label="Being recovered"
              value={String(d.active)}
              sub="Loans and advances"
            />
          </div>
          {manage ? (
            <IssueCard
              orgId={orgId}
              employees={d.employees}
              banks={banks}
              onDone={changed}
            />
          ) : null}
          <Card className="mb-4 overflow-x-auto p-4">
            <CardHeader title="Loans and advances" />
            {d.loans.length ? (
              <Table aria-label="Loans and advances">
                <thead>
                  <tr>
                    <Th>Reference</Th>
                    <Th>Employee</Th>
                    <Th>Kind</Th>
                    <Th numeric>Amount</Th>
                    <Th numeric>Monthly recovery</Th>
                    <Th numeric>Still owed</Th>
                    <Th>Status</Th>
                  </tr>
                </thead>
                <tbody>
                  {d.loans.map((l) => (
                    <Tr key={l.id}>
                      <Td>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-expanded={open === l.id}
                          onClick={() => setOpen(open === l.id ? null : l.id)}
                        >
                          {l.reference}
                        </Button>
                      </Td>
                      <Td>
                        {l.employee ? (
                          <Link
                            className="text-accent hover:underline"
                            href={`/orgs/${orgId}/payroll/employees/${l.employeeId}`}
                          >
                            {l.employee.name}
                          </Link>
                        ) : (
                          "Removed employee"
                        )}
                      </Td>
                      <Td>{KIND[l.kind]}</Td>
                      <Td numeric>
                        <Money value={l.principal} currency="INR" />
                      </Td>
                      <Td numeric>
                        <Money value={l.monthlyInstalment} currency="INR" />
                      </Td>
                      <Td numeric>
                        <Money value={l.outstanding} currency="INR" />
                      </Td>
                      <Td>
                        <Badge tone={STATUS[l.status].tone}>
                          {STATUS[l.status].label}
                        </Badge>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <p className="mt-2 text-sm text-fg-muted">
                No loans or advances yet.
              </p>
            )}
          </Card>
          {shown ? (
            <LoanCard
              orgId={orgId}
              loan={shown}
              banks={banks}
              manage={manage && can(org.role, "journals.reverse")}
              canRepay={manage}
              onDone={changed}
            />
          ) : null}
        </>
      ) : null}
    </>
  );
}

type Bank = { id: string; code: string; name: string };

function IssueCard({
  orgId,
  employees,
  banks,
  onDone,
}: {
  orgId: string;
  employees: EmployeeLoans["employees"];
  banks: Bank[];
  onDone: () => void;
}) {
  const blank = {
    employeeId: "",
    kind: "ADVANCE" as EmployeeLoanKind,
    principal: "",
    monthlyInstalment: "",
    firstRecoveryMonth: today().slice(0, 7),
    issuedOn: today(),
    bankAccountId: "",
    note: "",
  };
  const [v, setV] = useState(blank);
  const issue = useMutation({
    mutationFn: () =>
      api(`/v1/orgs/${orgId}/payroll/loans`, {
        method: "POST",
        body: {
          ...v,
          employeeId: v.employeeId || employees[0]?.id,
          bankAccountId: v.bankAccountId || banks[0]?.id,
          note: v.note || null,
        },
      }),
    onSuccess: () => {
      setV({
        ...blank,
        employeeId: v.employeeId,
        bankAccountId: v.bankAccountId,
      });
      onDone();
    },
  });
  const text = (
    k: "principal" | "monthlyInstalment" | "note",
    label: string,
    hint?: string,
  ) => (
    <Field label={label} hint={hint}>
      {(x) => (
        <Input
          {...x}
          inputMode={k === "note" ? undefined : "decimal"}
          value={v[k]}
          onChange={(e) => setV({ ...v, [k]: e.target.value })}
        />
      )}
    </Field>
  );
  return (
    <Card className="mb-4 p-4">
      <CardHeader
        title="Pay out a loan or advance"
        description="Posts Dr employee loans and advances, Cr the bank or cash account it is paid from."
      />
      <form
        aria-label="Pay out a loan or advance"
        className="grid grid-cols-1 gap-3 md:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          issue.mutate();
        }}
      >
        <Field label="Employee">
          {(x) => (
            <Select
              {...x}
              value={v.employeeId || employees[0]?.id || ""}
              onChange={(e) => setV({ ...v, employeeId: e.target.value })}
            >
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({e.code})
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Kind">
          {(x) => (
            <Select
              {...x}
              value={v.kind}
              onChange={(e) =>
                setV({ ...v, kind: e.target.value as EmployeeLoanKind })
              }
            >
              <option value="ADVANCE">Salary advance</option>
              <option value="LOAN">Loan</option>
            </Select>
          )}
        </Field>
        {text("principal", "Amount")}
        {text(
          "monthlyInstalment",
          "Monthly recovery",
          "Taken from net pay each month",
        )}
        <Field label="First recovery month">
          {(x) => (
            <Input
              {...x}
              type="month"
              value={v.firstRecoveryMonth}
              onChange={(e) =>
                setV({ ...v, firstRecoveryMonth: e.target.value })
              }
            />
          )}
        </Field>
        <Field label="Paid on">
          {(x) => (
            <Input
              {...x}
              type="date"
              value={v.issuedOn}
              onChange={(e) => setV({ ...v, issuedOn: e.target.value })}
            />
          )}
        </Field>
        <Field label="Paid from">
          {(x) => (
            <Select
              {...x}
              value={v.bankAccountId || banks[0]?.id || ""}
              onChange={(e) => setV({ ...v, bankAccountId: e.target.value })}
            >
              {banks.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} · {a.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {text("note", "Note")}
        <div className="md:col-span-4">
          <ErrorAlert title="Could not pay it out" error={issue.error} />
          <Button
            type="submit"
            loading={issue.isPending}
            disabled={
              !employees.length ||
              !banks.length ||
              !v.principal ||
              !v.monthlyInstalment
            }
          >
            Pay out
          </Button>
        </div>
      </form>
    </Card>
  );
}

function LoanCard({
  orgId,
  loan: l,
  banks,
  manage,
  canRepay,
  onDone,
}: {
  orgId: string;
  loan: EmployeeLoan;
  banks: Bank[];
  manage: boolean;
  canRepay: boolean;
  onDone: () => void;
}) {
  const [repay, setRepay] = useState({
    date: today(),
    amount: "",
    bankAccountId: "",
    reference: "",
  });
  const [reason, setReason] = useState("");
  const pay = useMutation({
    mutationFn: () =>
      api(`/v1/orgs/${orgId}/payroll/loans/${l.id}/repay`, {
        method: "POST",
        body: { ...repay, bankAccountId: repay.bankAccountId || banks[0]?.id },
      }),
    onSuccess: () => {
      setRepay({ ...repay, amount: "", reference: "" });
      onDone();
    },
  });
  const cancel = useMutation({
    mutationFn: () =>
      api(`/v1/orgs/${orgId}/payroll/loans/${l.id}/void`, {
        method: "POST",
        body: { reason },
      }),
    onSuccess: onDone,
  });
  const voidable =
    l.status !== "VOID" &&
    !l.recoveries.some((r) => !r.reversed) &&
    !l.repayments.some((r) => !r.reversed);
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader
        title="Recovery schedule"
        description={`${l.reference} · ${KIND[l.kind].toLowerCase()} to ${l.employee?.name ?? "a removed employee"}, paid ${date(l.issuedOn)}${l.note ? ` · ${l.note}` : ""}`}
        actions={
          <Link
            className="text-sm text-accent hover:underline"
            href={`/orgs/${orgId}/journals/${l.issueJournalEntryId}`}
          >
            Payment journal
          </Link>
        }
      />
      {l.schedule.length ? (
        <Table aria-label="Recoveries still to come">
          <thead>
            <tr>
              <Th>Month</Th>
              <Th numeric>Recovery</Th>
              <Th numeric>Owed after</Th>
            </tr>
          </thead>
          <tbody>
            {l.schedule.map((s) => (
              <Tr key={s.period}>
                <Td>{monthLabel(s.period)}</Td>
                <Td numeric>
                  <Money value={s.amount} currency="INR" />
                </Td>
                <Td numeric>
                  <Money value={s.after} currency="INR" />
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <p className="mt-2 text-sm text-fg-muted">Nothing left to recover.</p>
      )}
      {l.recoveries.length || l.repayments.length ? (
        <ul className="mt-3 space-y-1 text-sm" aria-label="Recovered so far">
          {l.recoveries.map((r) => (
            <li
              key={`${r.payRunId}-${r.period}`}
              className={r.reversed ? "text-fg-muted line-through" : undefined}
            >
              Pay run for {monthLabel(r.period)}:{" "}
              <Money value={r.amount} currency="INR" />
              {r.reversed ? " (pay run voided)" : ""}
            </li>
          ))}
          {l.repayments.map((r) => (
            <li key={r.journalEntryId}>
              Repaid {date(r.date)}: <Money value={r.amount} currency="INR" /> ·{" "}
              {r.reference}
            </li>
          ))}
        </ul>
      ) : null}
      {canRepay && l.status === "ACTIVE" ? (
        <form
          aria-label="Record a repayment"
          className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-5"
          onSubmit={(e) => {
            e.preventDefault();
            pay.mutate();
          }}
        >
          <Field label="Repaid on">
            {(x) => (
              <Input
                {...x}
                type="date"
                value={repay.date}
                onChange={(e) => setRepay({ ...repay, date: e.target.value })}
              />
            )}
          </Field>
          <Field label="Amount repaid">
            {(x) => (
              <Input
                {...x}
                inputMode="decimal"
                value={repay.amount}
                onChange={(e) => setRepay({ ...repay, amount: e.target.value })}
              />
            )}
          </Field>
          <Field label="Received in">
            {(x) => (
              <Select
                {...x}
                value={repay.bankAccountId || banks[0]?.id || ""}
                onChange={(e) =>
                  setRepay({ ...repay, bankAccountId: e.target.value })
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
          <Field label="Reference">
            {(x) => (
              <Input
                {...x}
                maxLength={100}
                value={repay.reference}
                onChange={(e) =>
                  setRepay({ ...repay, reference: e.target.value })
                }
              />
            )}
          </Field>
          <div className="flex items-end">
            <Button
              type="submit"
              loading={pay.isPending}
              disabled={!repay.amount || !repay.reference.trim()}
            >
              Record repayment
            </Button>
          </div>
          <div className="md:col-span-5">
            <ErrorAlert
              title="Could not record the repayment"
              error={pay.error}
            />
          </div>
        </form>
      ) : null}
      {manage && voidable ? (
        <form
          aria-label="Void this loan"
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            cancel.mutate();
          }}
        >
          <Field label="Reason for voiding">
            {(x) => (
              <Input
                {...x}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            )}
          </Field>
          <Button
            type="submit"
            variant="danger"
            loading={cancel.isPending}
            disabled={!reason.trim()}
          >
            Void
          </Button>
          <ErrorAlert title="Could not void it" error={cancel.error} />
        </form>
      ) : null}
    </Card>
  );
}
