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
import { useEffect, useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { useOrg } from "@/lib/org";
import {
  PAY_INPUT_LABEL,
  type OvertimeForecast,
  type OvertimeRules,
  type PayInputKind,
  type PayInputs,
  type PayrollPolicy,
} from "@/lib/payroll-controls";
import { can } from "@/lib/types";

type InputBody = {
  employeeId: string;
  period: string;
  kind: PayInputKind;
  description: string;
  hours?: string | null;
  rate?: string | null;
  base?: string | null;
  amount?: string | null;
  countsAsWages: boolean;
};
type ImportBody = { period: string; csv: string; fileName: string | null };
type Imported = {
  imported: number;
  issues: string[];
  refreshedRun: string | null;
};
const TREND = {
  RISING: { label: "Rising", tone: "warning" },
  FALLING: { label: "Falling", tone: "positive" },
  STEADY: { label: "Steady", tone: "neutral" },
} as const;

/** Variable pay for a month (PAY-008, PAY-010), attendance (PAY-012) and overtime prediction (PAY-029). */
export default function PayInputsPage() {
  const { org, orgId } = useOrg();
  const qc = useQueryClient();
  const [period, setPeriod] = useState(() =>
    new Date().toISOString().slice(0, 7),
  );
  const ok = /^\d{4}-\d{2}$/.test(period);
  const key = ["payroll-inputs", orgId, period];
  const q = useQuery({
    queryKey: key,
    queryFn: () =>
      api<PayInputs>(`/v1/orgs/${orgId}/payroll/inputs?period=${period}`),
    enabled: ok,
  });
  const changed = () => {
    void qc.invalidateQueries({ queryKey: ["payroll-inputs", orgId] });
    void qc.invalidateQueries({ queryKey: ["pay-runs", orgId] });
  };
  const remove = useMutation({
    mutationFn: (id: string) =>
      api(`/v1/orgs/${orgId}/payroll/inputs/${id}`, { method: "DELETE" }),
    onSuccess: changed,
  });
  if (!org) return null;
  const d = q.data;
  const manage = can(org.role, "payroll.manage") && d?.run?.status !== "POSTED";
  return (
    <>
      <PageHeader
        title="Pay inputs"
        description="Commissions, overtime, incentives and arrears for a month, and attendance from your attendance system. Each line is added to the month's payslip as a one-off earning; unpaid absence counts as loss of pay. A draft pay run is worked out again straight away."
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
        {d?.run ? (
          <p className="text-sm text-fg-muted">
            Pay run{" "}
            <Link
              className="text-accent hover:underline"
              href={`/orgs/${orgId}/payroll/runs/${d.run.id}`}
            >
              {d.run.number}
            </Link>{" "}
            is{" "}
            {d.run.status === "POSTED"
              ? "posted, so this month is closed"
              : "a draft"}
            .
          </p>
        ) : (
          <p className="text-sm text-fg-muted">
            No pay run for this month yet; these lines are used when it is
            created.
          </p>
        )}
      </div>
      <ErrorAlert
        title="Could not load pay inputs"
        error={q.error ?? remove.error}
      />
      {d ? (
        <>
          <Card className="mb-4 overflow-x-auto p-4">
            <CardHeader title="Variable pay this month" />
            {d.inputs.length ? (
              <Table aria-label="Variable pay">
                <thead>
                  <tr>
                    <Th>Employee</Th>
                    <Th>Kind</Th>
                    <Th>What for</Th>
                    <Th numeric>Hours</Th>
                    <Th numeric>Rate</Th>
                    <Th numeric>Amount</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody>
                  {d.inputs.map((x) => (
                    <Tr key={x.id}>
                      <Td>{x.employee?.name ?? "Removed employee"}</Td>
                      <Td>
                        {x.label}
                        {x.countsAsWages ? (
                          <span className="block text-xs text-fg-muted">
                            Counts as wages
                          </span>
                        ) : null}
                      </Td>
                      <Td>
                        {x.description}
                        {x.source === "ATTENDANCE" ? (
                          <Badge tone="neutral" className="ml-1">
                            Attendance
                          </Badge>
                        ) : null}
                      </Td>
                      <Td numeric>{x.hours ?? "–"}</Td>
                      <Td numeric>
                        {x.rate ? (
                          x.kind === "COMMISSION" ? (
                            `${x.rate}%`
                          ) : (
                            <Money value={x.rate} currency="INR" />
                          )
                        ) : (
                          "–"
                        )}
                      </Td>
                      <Td numeric>
                        <Money value={x.amount} currency="INR" />
                      </Td>
                      <Td className="text-right">
                        {manage && x.source === "MANUAL" ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Remove ${x.description}`}
                            loading={
                              remove.isPending && remove.variables === x.id
                            }
                            onClick={() => remove.mutate(x.id)}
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
              <p className="mt-2 text-sm text-fg-muted">
                No variable pay for this month.
              </p>
            )}
            <p className="mt-2 text-sm">
              Total <Money value={d.total} currency="INR" />
            </p>
          </Card>
          {manage ? (
            <AddInputCard
              orgId={orgId}
              period={period}
              employees={d.employees}
              onAdded={changed}
            />
          ) : null}
          <AttendanceCard
            orgId={orgId}
            period={period}
            data={d}
            manage={manage}
            onImported={changed}
          />
        </>
      ) : null}
      <OvertimeForecastCard orgId={orgId} />
      <OvertimeRulesCard orgId={orgId} manage={can(org.role, "org.manage")} />
    </>
  );
}

function AddInputCard({
  orgId,
  period,
  employees,
  onAdded,
}: {
  orgId: string;
  period: string;
  employees: PayInputs["employees"];
  onAdded: () => void;
}) {
  const [v, setV] = useState({
    employeeId: employees[0]?.id ?? "",
    kind: "OVERTIME" as PayInputKind,
    description: "",
    hours: "",
    rate: "",
    base: "",
    amount: "",
    countsAsWages: false,
  });
  const add = useMutation({
    mutationFn: (body: InputBody) =>
      api(`/v1/orgs/${orgId}/payroll/inputs`, { method: "POST", body }),
    onSuccess: () => {
      setV({
        ...v,
        description: "",
        hours: "",
        rate: "",
        base: "",
        amount: "",
      });
      onAdded();
    },
  });
  const field = (
    k: "description" | "hours" | "rate" | "base" | "amount",
    label: string,
    hint?: string,
  ) => (
    <Field label={label} hint={hint}>
      {(x) => (
        <Input
          {...x}
          inputMode={k === "description" ? undefined : "decimal"}
          value={v[k]}
          onChange={(e) => setV({ ...v, [k]: e.target.value })}
        />
      )}
    </Field>
  );
  return (
    <Card className="mb-4 p-4">
      <CardHeader title="Add variable pay" />
      <form
        aria-label="Add variable pay"
        className="grid grid-cols-1 gap-3 md:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate({
            employeeId: v.employeeId,
            period,
            kind: v.kind,
            description: v.description,
            countsAsWages: v.countsAsWages,
            ...(v.kind === "OVERTIME"
              ? { hours: v.hours, rate: v.rate || null }
              : v.kind === "COMMISSION" && v.base
                ? { base: v.base, rate: v.rate }
                : { amount: v.amount }),
          });
        }}
      >
        <Field label="Employee">
          {(x) => (
            <Select
              {...x}
              value={v.employeeId}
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
                setV({
                  ...v,
                  kind: e.target.value as PayInputKind,
                  countsAsWages: e.target.value === "ARREARS",
                })
              }
            >
              {Object.entries(PAY_INPUT_LABEL).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {field("description", "What for")}
        {v.kind === "OVERTIME" ? (
          <>
            {field("hours", "Overtime hours")}
            {field(
              "rate",
              "Rate an hour",
              "Leave empty to use the overtime rules.",
            )}
          </>
        ) : v.kind === "COMMISSION" ? (
          <>
            {field(
              "base",
              "Sales or collections",
              "Or leave empty and enter the amount.",
            )}
            {field("rate", "Commission %")}
            {field("amount", "Amount")}
          </>
        ) : (
          field("amount", "Amount")
        )}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={v.countsAsWages}
            onChange={(e) => setV({ ...v, countsAsWages: e.target.checked })}
          />
          Counts as wages for PF and ESI
        </label>
        <div className="flex items-end">
          <Button
            type="submit"
            loading={add.isPending}
            disabled={!v.employeeId || !v.description.trim()}
          >
            Add to payslip
          </Button>
        </div>
      </form>
      <ErrorAlert title="Not added" error={add.error} />
    </Card>
  );
}

function AttendanceCard({
  orgId,
  period,
  data,
  manage,
  onImported,
}: {
  orgId: string;
  period: string;
  data: PayInputs;
  manage: boolean;
  onImported: () => void;
}) {
  const run = useMutation({
    mutationFn: (body: ImportBody) =>
      api<Imported>(`/v1/orgs/${orgId}/payroll/attendance/import`, {
        method: "POST",
        body,
      }),
    onSuccess: onImported,
  });
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader title="Attendance" />
      {manage ? (
        <div className="mb-3">
          <p className="mb-2 text-sm text-fg-muted">
            CSV with a header row: employee code, days present, unpaid absence
            days, overtime hours. Importing again replaces the month&apos;s
            attendance for those employees.
          </p>
          <Input
            type="file"
            accept=".csv,text/csv"
            aria-label="Attendance file"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f)
                run.mutate({ period, csv: await f.text(), fileName: f.name });
              e.target.value = "";
            }}
          />
          {run.data ? (
            <p className="mt-2 text-sm" role="status">
              Imported {run.data.imported}{" "}
              {run.data.imported === 1 ? "employee" : "employees"}
              {run.data.refreshedRun
                ? `; ${run.data.refreshedRun} worked out again`
                : ""}
              .
              {run.data.issues.length
                ? ` Skipped: ${run.data.issues.join("; ")}`
                : ""}
            </p>
          ) : null}
          <ErrorAlert title="Attendance not imported" error={run.error} />
        </div>
      ) : null}
      {data.attendance.length ? (
        <Table aria-label="Attendance">
          <thead>
            <tr>
              <Th>Employee</Th>
              <Th numeric>Days present</Th>
              <Th numeric>Unpaid absence</Th>
              <Th numeric>Overtime hours</Th>
              <Th>File</Th>
            </tr>
          </thead>
          <tbody>
            {data.attendance.map((a) => (
              <Tr key={a.employeeId}>
                <Td>{a.employee?.name ?? "Removed employee"}</Td>
                <Td numeric>{a.daysPresent}</Td>
                <Td numeric>{a.unpaidAbsenceDays}</Td>
                <Td numeric>{a.overtimeHours}</Td>
                <Td className="text-xs text-fg-muted">{a.fileName ?? "–"}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <p className="text-sm text-fg-muted">
          No attendance imported for this month.
        </p>
      )}
    </Card>
  );
}

function OvertimeForecastCard({ orgId }: { orgId: string }) {
  const q = useQuery({
    queryKey: ["overtime-forecast", orgId],
    queryFn: () =>
      api<OvertimeForecast>(`/v1/orgs/${orgId}/payroll/overtime-forecast`),
  });
  const d = q.data;
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader title="Overtime next month" />
      <ErrorAlert title="Could not predict overtime" error={q.error} />
      {d ? (
        d.rows.length ? (
          <>
            <div className="mb-3 grid grid-cols-2 gap-3">
              <Stat label="Predicted hours" value={d.totalHours} />
              <Stat
                label="Predicted cost"
                value={<Money value={d.totalCost} currency="INR" />}
              />
            </div>
            <Table aria-label="Overtime next month">
              <thead>
                <tr>
                  <Th>Employee</Th>
                  <Th numeric>Average hours</Th>
                  <Th numeric>Predicted hours</Th>
                  <Th numeric>Predicted cost</Th>
                  <Th>Trend</Th>
                </tr>
              </thead>
              <tbody>
                {d.rows.map((r) => (
                  <Tr key={r.employeeId}>
                    <Td>{r.employee?.name ?? "Removed employee"}</Td>
                    <Td numeric>{r.averageHours}</Td>
                    <Td numeric>{r.predictedHours}</Td>
                    <Td numeric>
                      <Money value={r.predictedCost} currency="INR" />
                    </Td>
                    <Td>
                      <Badge tone={TREND[r.trend].tone}>
                        {TREND[r.trend].label}
                      </Badge>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <p className="mt-2 text-xs text-fg-faint">
              From overtime in posted months ({d.basedOn.join(", ")}): the last
              three months&apos; average moved by half the change on the three
              before.
            </p>
          </>
        ) : (
          <p className="text-sm text-fg-muted">
            No overtime in posted months yet.
          </p>
        )
      ) : null}
    </Card>
  );
}

function OvertimeRulesCard({
  orgId,
  manage,
}: {
  orgId: string;
  manage: boolean;
}) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["payroll-policy", orgId],
    queryFn: () =>
      api<PayrollPolicy>(`/v1/orgs/${orgId}/payroll/controls/policy`),
  });
  const [o, setO] = useState<OvertimeRules | null>(null);
  useEffect(() => {
    if (q.data?.overtime) setO(q.data.overtime);
  }, [q.data]);
  const save = useMutation({
    mutationFn: (body: PayrollPolicy) =>
      api<PayrollPolicy>(`/v1/orgs/${orgId}/payroll/controls/policy`, {
        method: "PUT",
        body,
      }),
    onSuccess: (x) => qc.setQueryData(["payroll-policy", orgId], x),
  });
  if (!o || !q.data) return null;
  const f = (k: keyof OvertimeRules, label: string) => (
    <Field label={label}>
      {(x) => (
        <Input
          {...x}
          inputMode="decimal"
          disabled={!manage}
          value={o[k]}
          onChange={(e) => setO({ ...o, [k]: e.target.value })}
        />
      )}
    </Field>
  );
  return (
    <Card className="p-4">
      <CardHeader title="Overtime rules" />
      <form
        aria-label="Overtime rules"
        className="grid grid-cols-1 gap-3 md:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({
            requireApproval: q.data.requireApproval,
            netChangeThresholdPercent: q.data.netChangeThresholdPercent,
            overtime: o,
          });
        }}
      >
        {f("multiplier", "Times the ordinary rate")}
        {f("daysPerMonth", "Working days a month")}
        {f("hoursPerDay", "Hours a day")}
        {manage ? (
          <div className="flex items-end">
            <Button type="submit" variant="secondary" loading={save.isPending}>
              Save overtime rules
            </Button>
          </div>
        ) : null}
      </form>
      <p className="mt-2 text-xs text-fg-faint">
        The ordinary hourly rate is the month&apos;s wages (wage components of
        the salary) divided by working days and hours. Check the rules that
        apply to your establishment.
      </p>
      <ErrorAlert title="The rules were not saved" error={save.error} />
    </Card>
  );
}
