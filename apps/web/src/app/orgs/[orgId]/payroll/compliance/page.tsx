"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  Stat,
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { useOrg } from "@/lib/org";
import {
  SEVERITY_LABEL,
  SEVERITY_TONE,
  type PayrollCompliance,
  type PayrollPolicy,
} from "@/lib/payroll-controls";
import { can } from "@/lib/types";

const STATE: Record<
  PayrollCompliance["remittances"][number]["state"],
  { label: string; tone: "negative" | "warning" | "neutral" }
> = {
  OVERDUE: { label: "Overdue", tone: "negative" },
  DUE_SOON: { label: "Due soon", tone: "warning" },
  UPCOMING: { label: "Upcoming", tone: "neutral" },
};

/** Payroll compliance (PAY-032) and the pay run approval policy (PAY-019). */
export default function PayrollCompliancePage() {
  const { org, orgId } = useOrg();
  const q = useQuery({
    queryKey: ["payroll-compliance", orgId],
    queryFn: () =>
      api<PayrollCompliance>(`/v1/orgs/${orgId}/payroll/compliance`),
  });
  if (!org) return null;
  const d = q.data;
  return (
    <>
      <PageHeader
        title="Payroll compliance"
        description="PF, ESI and TDS from posted pay runs that are not yet paid, with their usual due dates, and employee records missing what returns and salary files need. Due dates follow the common rules; check them with your payroll adviser."
      />
      <ErrorAlert title="Could not load payroll compliance" error={q.error} />
      {d ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
            <Stat
              label="Overdue payments"
              value={String(d.overdue)}
              tone={d.overdue ? "negative" : undefined}
            />
            <Stat label="Unpaid amounts" value={String(d.remittances.length)} />
            <Stat label="Record gaps" value={String(d.records.length)} />
          </div>
          <Card className="mb-4 overflow-x-auto p-4">
            <CardHeader title="Statutory payments due" />
            {d.remittances.length ? (
              <Table aria-label="Statutory payments due">
                <thead>
                  <tr>
                    <Th>Pay run</Th>
                    <Th>Liability</Th>
                    <Th numeric>Amount</Th>
                    <Th>Due</Th>
                    <Th>State</Th>
                  </tr>
                </thead>
                <tbody>
                  {d.remittances.map((r) => (
                    <Tr key={`${r.runId}-${r.liability}`}>
                      <Td>
                        <Link
                          className="text-accent hover:underline"
                          href={`/orgs/${orgId}/payroll/runs/${r.runId}`}
                        >
                          {r.runNumber}
                        </Link>
                        <span className="block text-xs text-fg-muted">
                          {r.period}
                        </span>
                      </Td>
                      <Td>{r.liability}</Td>
                      <Td numeric>
                        <Money value={r.amount} currency="INR" />
                      </Td>
                      <Td>{date(r.dueDate)}</Td>
                      <Td>
                        <Badge tone={STATE[r.state].tone}>
                          {STATE[r.state].label}
                        </Badge>
                        {r.daysLate ? (
                          <span className="ml-1 text-xs text-fg-muted">
                            {r.daysLate} days late
                          </span>
                        ) : null}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <p className="mt-2 text-sm text-fg-muted">
                Every posted pay run&apos;s PF, ESI and TDS is paid.
              </p>
            )}
          </Card>
          <Card className="mb-4 p-4">
            <CardHeader title="Employee record gaps" />
            {d.records.length ? (
              <ul
                className="flex flex-col gap-2"
                aria-label="Employee record gaps"
              >
                {d.records.map((x, i) => (
                  <li
                    key={`${x.code}-${i}`}
                    className="flex flex-wrap items-start gap-2 text-sm"
                  >
                    <Badge tone={SEVERITY_TONE[x.severity]}>
                      {SEVERITY_LABEL[x.severity]}
                    </Badge>
                    <span className="font-medium">{x.label}</span>
                    <span className="text-fg-muted">{x.message}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-fg-muted">
                Every current employee has a PAN, UAN, ESI number and salary
                account where needed.
              </p>
            )}
          </Card>
        </>
      ) : null}
      <PolicyCard orgId={orgId} manage={can(org.role, "org.manage")} />
    </>
  );
}

function PolicyCard({ orgId, manage }: { orgId: string; manage: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["payroll-policy", orgId],
    queryFn: () =>
      api<PayrollPolicy>(`/v1/orgs/${orgId}/payroll/controls/policy`),
  });
  const [p, setP] = useState<PayrollPolicy | null>(null);
  useEffect(() => {
    if (q.data) setP(q.data);
  }, [q.data]);
  const save = useMutation({
    mutationFn: (body: PayrollPolicy) =>
      api<PayrollPolicy>(`/v1/orgs/${orgId}/payroll/controls/policy`, {
        method: "PUT",
        body,
      }),
    onSuccess: (x) => qc.setQueryData(["payroll-policy", orgId], x),
  });
  if (!p) return null;
  return (
    <Card className="p-4">
      <CardHeader title="Pay run approval" />
      <form
        aria-label="Pay run approval"
        className="grid grid-cols-1 gap-3 md:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(p);
        }}
      >
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={p.requireApproval}
            disabled={!manage}
            onChange={(e) => setP({ ...p, requireApproval: e.target.checked })}
          />
          Pay runs need approval before posting
        </label>
        <Field label="Flag net pay changes over %">
          {(x) => (
            <Input
              {...x}
              inputMode="decimal"
              disabled={!manage}
              value={p.netChangeThresholdPercent}
              onChange={(e) =>
                setP({ ...p, netChangeThresholdPercent: e.target.value })
              }
            />
          )}
        </Field>
        {manage ? (
          <div className="flex items-end">
            <Button type="submit" variant="secondary" loading={save.isPending}>
              Save approval rule
            </Button>
          </div>
        ) : null}
      </form>
      <ErrorAlert title="The rule was not saved" error={save.error} />
      {save.isSuccess ? (
        <p className="mt-2 text-sm text-fg-muted">Saved.</p>
      ) : null}
    </Card>
  );
}
