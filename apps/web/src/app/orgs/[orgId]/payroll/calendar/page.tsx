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
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date, today } from "@/lib/format";
import { useOrg } from "@/lib/org";
import { monthLabel } from "@/lib/payroll";
import type { PayCalendar, PayCalendarSettings } from "@/lib/payroll-controls";
import { can } from "@/lib/types";

const NEXT = {
  CREATE_RUN: { label: "Create the pay run", tone: "neutral" },
  CREATE_RUN_LATE: { label: "Pay run not created", tone: "negative" },
  POST: { label: "Review and post", tone: "neutral" },
  POST_LATE: { label: "Posting is late", tone: "negative" },
  PAY: { label: "Pay salaries", tone: "warning" },
  PAY_LATE: { label: "Salaries not paid", tone: "negative" },
  DONE: { label: "Paid", tone: "positive" },
} as const;
const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/** Payroll calendars (PAY-004): pay day, inputs cut-off, approval and statutory due dates month by month. */
export default function PayrollCalendarPage() {
  const { org, orgId } = useOrg();
  const [from, setFrom] = useState(() => today().slice(0, 7));
  const ok = /^\d{4}-\d{2}$/.test(from);
  const q = useQuery({
    queryKey: ["payroll-calendar", orgId, from],
    queryFn: () =>
      api<PayCalendar>(
        `/v1/orgs/${orgId}/payroll/calendar?from=${from}&months=12`,
      ),
    enabled: ok,
  });
  if (!org) return null;
  const d = q.data;
  return (
    <>
      <PageHeader
        title="Payroll calendar"
        description="When each month's salaries are paid, when pay inputs are due and the run must be approved, and when PF, ESI, TDS and professional tax fall due, with where each month stands."
      />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Field label="From month">
          {(x) => (
            <Input
              {...x}
              type="month"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          )}
        </Field>
      </div>
      <ErrorAlert title="Could not load the payroll calendar" error={q.error} />
      {d ? (
        <>
          <Card className="mb-4 overflow-x-auto p-4">
            <CardHeader
              title="Pay calendar"
              description="Weekends move to the working day before. Holidays are not known: check those yourself."
            />
            <Table aria-label="Pay calendar">
              <thead>
                <tr>
                  <Th>Month</Th>
                  <Th>Inputs due</Th>
                  <Th>Approve by</Th>
                  <Th>Pay day</Th>
                  <Th>TDS</Th>
                  <Th>PF and ESI</Th>
                  <Th>Prof. tax</Th>
                  <Th>Where it stands</Th>
                </tr>
              </thead>
              <tbody>
                {d.months.map((m) => {
                  const due = (l: string) =>
                    m.statutory.find((s) => s.liability === l)!;
                  const cell = (l: string) => {
                    const s = due(l);
                    return (
                      <>
                        {date(s.dueDate)}
                        {s.paidOn ? (
                          <span className="block text-xs text-fg-muted">
                            Paid {date(s.paidOn)}
                          </span>
                        ) : null}
                      </>
                    );
                  };
                  return (
                    <Tr key={m.period}>
                      <Td className="font-medium">{monthLabel(m.period)}</Td>
                      <Td>{date(m.inputsCutoff)}</Td>
                      <Td>{date(m.approveBy)}</Td>
                      <Td>
                        {date(m.payDate)}
                        {m.late ? (
                          <span className="block text-xs text-warning">
                            After the 7th (Code on Wages)
                          </span>
                        ) : null}
                      </Td>
                      <Td>{cell("TDS")}</Td>
                      <Td>{cell("PF")}</Td>
                      <Td>{cell("PT")}</Td>
                      <Td>
                        <Badge tone={NEXT[m.next].tone}>
                          {NEXT[m.next].label}
                        </Badge>
                        {m.run ? (
                          <Link
                            className="ml-2 whitespace-nowrap text-sm text-accent hover:underline"
                            href={`/orgs/${orgId}/payroll/runs/${m.run.id}`}
                          >
                            {m.run.number}
                          </Link>
                        ) : null}
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>
          <RulesCard
            orgId={orgId}
            settings={d.settings}
            manage={can(org.role, "org.manage")}
          />
        </>
      ) : null}
    </>
  );
}

function RulesCard({
  orgId,
  settings,
  manage,
}: {
  orgId: string;
  settings: PayCalendarSettings;
  manage: boolean;
}) {
  const qc = useQueryClient();
  const [v, setV] = useState(settings);
  useEffect(() => setV(settings), [settings]);
  const save = useMutation({
    mutationFn: () =>
      api<PayCalendarSettings>(`/v1/orgs/${orgId}/payroll/calendar/settings`, {
        method: "PUT",
        body: { ...v },
      }),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: ["payroll-calendar", orgId] }),
  });
  const day = v.payDay.kind === "LAST_WORKING_DAY" ? 28 : v.payDay.day;
  return (
    <Card className="mb-4 p-4">
      <CardHeader
        title="Pay day rules"
        description="Monthly wages must be paid before the end of the 7th of the next month (Code on Wages, s.17)."
      />
      <form
        aria-label="Pay day rules"
        className="grid grid-cols-1 gap-3 md:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Salaries are paid">
          {(x) => (
            <Select
              {...x}
              disabled={!manage}
              value={v.payDay.kind}
              onChange={(e) =>
                setV({
                  ...v,
                  payDay:
                    e.target.value === "LAST_WORKING_DAY"
                      ? { kind: "LAST_WORKING_DAY" }
                      : {
                          kind: e.target.value as
                            | "DAY_OF_MONTH"
                            | "DAY_OF_NEXT_MONTH",
                          day: Math.min(day, 28),
                        },
                })
              }
            >
              <option value="LAST_WORKING_DAY">
                On the last working day of the month
              </option>
              <option value="DAY_OF_MONTH">On a day of the same month</option>
              <option value="DAY_OF_NEXT_MONTH">
                On a day of the next month
              </option>
            </Select>
          )}
        </Field>
        {v.payDay.kind !== "LAST_WORKING_DAY" ? (
          <Field label="Pay day of the month">
            {(x) => (
              <Input
                {...x}
                disabled={!manage}
                inputMode="numeric"
                value={String(
                  v.payDay.kind === "LAST_WORKING_DAY" ? "" : v.payDay.day,
                )}
                onChange={(e) =>
                  setV({
                    ...v,
                    payDay: {
                      kind: v.payDay.kind as "DAY_OF_MONTH",
                      day: Number(e.target.value) || 0,
                    },
                  })
                }
              />
            )}
          </Field>
        ) : null}
        <Field
          label="Inputs due, working days before"
          hint="Overtime, commission and attendance"
        >
          {(x) => (
            <Input
              {...x}
              disabled={!manage}
              inputMode="numeric"
              value={String(v.inputsCutoffDays)}
              onChange={(e) =>
                setV({ ...v, inputsCutoffDays: Number(e.target.value) || 0 })
              }
            />
          )}
        </Field>
        <Field label="Approve, working days before">
          {(x) => (
            <Input
              {...x}
              disabled={!manage}
              inputMode="numeric"
              value={String(v.approvalDays)}
              onChange={(e) =>
                setV({ ...v, approvalDays: Number(e.target.value) || 0 })
              }
            />
          )}
        </Field>
        <fieldset className="md:col-span-4">
          <legend className="mb-1 text-sm text-fg-muted">Weekend days</legend>
          <div className="flex flex-wrap gap-3">
            {DAYS.map((name, i) => (
              <label key={name} className="flex items-center gap-1 text-sm">
                <input
                  type="checkbox"
                  disabled={!manage}
                  checked={v.weekend.includes(i)}
                  onChange={(e) =>
                    setV({
                      ...v,
                      weekend: e.target.checked
                        ? [...v.weekend, i]
                        : v.weekend.filter((x) => x !== i),
                    })
                  }
                />
                {name}
              </label>
            ))}
          </div>
        </fieldset>
        {manage ? (
          <div className="md:col-span-4">
            <ErrorAlert
              title="Could not save the pay day rules"
              error={save.error}
            />
            <Button type="submit" loading={save.isPending}>
              Save pay day rules
            </Button>
          </div>
        ) : null}
      </form>
    </Card>
  );
}
