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
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { today } from "@/lib/format";
import { useOrg } from "@/lib/org";
import { monthLabel } from "@/lib/payroll";
import type {
  WorkforceChange,
  WorkforceForecastView,
  WorkforceScenarioRun,
  WorkforceSuggestions,
} from "@/lib/payroll-controls";
import { can } from "@/lib/types";

const TONE = { HIGH: "negative", MEDIUM: "warning", LOW: "neutral" } as const;
const nextMonth = () => {
  const d = new Date(`${today().slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 7);
};

/** Workforce planning: salary cost forecast (PAY-028), cost optimisation (PAY-030), budget simulations (PAY-034). */
export default function WorkforcePlanningPage() {
  const { org, orgId } = useOrg();
  const [from, setFrom] = useState(nextMonth);
  const [months, setMonths] = useState("12");
  const [open, setOpen] = useState<string | null>(null);
  const ok =
    /^\d{4}-\d{2}$/.test(from) && Number(months) >= 1 && Number(months) <= 36; // not money
  const f = useQuery({
    queryKey: ["workforce-forecast", orgId, from, months],
    queryFn: () =>
      api<WorkforceForecastView>(
        `/v1/orgs/${orgId}/payroll/workforce/forecast?from=${from}&months=${months}`,
      ),
    enabled: ok,
  });
  const o = useQuery({
    queryKey: ["workforce-optimisation", orgId],
    queryFn: () =>
      api<WorkforceSuggestions>(
        `/v1/orgs/${orgId}/payroll/workforce/optimisation`,
      ),
  });
  const list = useQuery({
    queryKey: ["workforce-scenarios", orgId],
    queryFn: () =>
      api<
        {
          id: string;
          name: string;
          from: string;
          months: number;
          budget: string | null;
          changes: number;
        }[]
      >(`/v1/orgs/${orgId}/payroll/workforce/scenarios`),
  });
  if (!org) return null;
  const d = f.data;
  return (
    <>
      <PageHeader
        title="Workforce planning"
        description="Salary cost month by month from today's salaries, what posted payroll suggests could cost less, and what-if scenarios of hires, leavers and increments against a budget. Nothing here changes payroll."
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
        <Field label="Months">
          {(x) => (
            <Input
              {...x}
              inputMode="numeric"
              value={months}
              onChange={(e) => setMonths(e.target.value)}
            />
          )}
        </Field>
      </div>
      <ErrorAlert
        title="Could not load workforce planning"
        error={f.error ?? o.error ?? list.error}
      />
      {d ? (
        <>
          <div className="mb-4 grid gap-4 sm:grid-cols-3">
            <Stat
              label="Salary cost"
              value={<Money value={d.forecast.total} currency="INR" />}
              sub={`${monthLabel(d.forecast.months[0]!.period)} to ${monthLabel(d.forecast.months[d.forecast.months.length - 1]!.period)}`}
            />
            <Stat
              label="Gross pay"
              value={<Money value={d.forecast.gross} currency="INR" />}
              sub={`${d.employees.length} on the payroll`}
            />
            <Stat
              label="Employer contributions"
              value={<Money value={d.forecast.employerCost} currency="INR" />}
              sub={`Average ${d.averageEmployerRate}% of gross, from posted payslips`}
            />
          </div>
          <Card className="mb-4 overflow-x-auto p-4">
            <CardHeader
              title="Salary cost forecast"
              description="Today's salary structures, joiners from their month and leavers until theirs. Employer contributions use each employee's latest posted payslip."
            />
            <Table aria-label="Salary cost by month">
              <thead>
                <tr>
                  <Th>Month</Th>
                  <Th numeric>People</Th>
                  <Th numeric>Gross</Th>
                  <Th numeric>Employer</Th>
                  <Th numeric>Total</Th>
                  <Th>By department</Th>
                </tr>
              </thead>
              <tbody>
                {d.forecast.months.map((m) => (
                  <Tr key={m.period}>
                    <Td>{monthLabel(m.period)}</Td>
                    <Td numeric>{m.headcount}</Td>
                    <Td numeric>
                      <Money value={m.gross} currency="INR" />
                    </Td>
                    <Td numeric>
                      <Money value={m.employerCost} currency="INR" />
                    </Td>
                    <Td numeric>
                      <Money value={m.total} currency="INR" />
                    </Td>
                    <Td className="text-xs text-fg-muted">
                      {m.byDepartment.map((x) => x.department).join(", ")}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </>
      ) : null}
      {o.data ? (
        <Card className="mb-4 p-4">
          <CardHeader
            title="Cost optimisation"
            description={
              o.data.basedOn.length
                ? `From posted pay runs ${monthLabel(o.data.basedOn[0]!)} to ${monthLabel(o.data.basedOn[o.data.basedOn.length - 1]!)}. Suggestions to weigh, not changes.`
                : "Post pay runs to get suggestions."
            }
          />
          {o.data.suggestions.length ? (
            <ul className="mt-2 space-y-3" aria-label="Suggestions">
              {o.data.suggestions.map((s, i) => (
                <li
                  key={`${s.code}-${i}`}
                  className="rounded-md border border-border p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">
                      <Badge tone={TONE[s.severity]} className="mr-2">
                        {s.severity === "HIGH"
                          ? "High"
                          : s.severity === "MEDIUM"
                            ? "Medium"
                            : "Low"}
                      </Badge>
                      {s.title}
                    </p>
                    {s.monthlySaving ? (
                      <span className="text-sm">
                        Could save{" "}
                        <Money value={s.monthlySaving} currency="INR" /> a month
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-sm text-fg-muted">{s.detail}</p>
                </li>
              ))}
            </ul>
          ) : o.data.basedOn.length ? (
            <p className="mt-2 text-sm text-fg-muted">Nothing stands out.</p>
          ) : null}
        </Card>
      ) : null}
      <Card className="mb-4 overflow-x-auto p-4">
        <CardHeader title="Workforce scenarios" />
        {list.data?.length ? (
          <Table aria-label="Workforce scenarios">
            <thead>
              <tr>
                <Th>Scenario</Th>
                <Th>From</Th>
                <Th numeric>Months</Th>
                <Th numeric>Budget</Th>
                <Th numeric>Changes</Th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((s) => (
                <Tr key={s.id}>
                  <Td>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-expanded={open === s.id}
                      onClick={() => setOpen(open === s.id ? null : s.id)}
                    >
                      {s.name}
                    </Button>
                  </Td>
                  <Td>{monthLabel(s.from)}</Td>
                  <Td numeric>{s.months}</Td>
                  <Td numeric>
                    {s.budget ? <Money value={s.budget} currency="INR" /> : "–"}
                  </Td>
                  <Td numeric>{s.changes}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <p className="mt-2 text-sm text-fg-muted">No saved scenarios yet.</p>
        )}
      </Card>
      {open ? (
        <SavedScenario
          orgId={orgId}
          id={open}
          canEdit={can(org.role, "payroll.manage")}
          onClosed={() => setOpen(null)}
        />
      ) : null}
      {d ? (
        <ScenarioBuilder
          orgId={orgId}
          from={from}
          months={Number(months)}
          view={d}
          canSave={can(org.role, "payroll.manage")}
          onSaved={(id) => setOpen(id)}
        />
      ) : null}
    </>
  );
}

function SavedScenario({
  orgId,
  id,
  canEdit,
  onClosed,
}: {
  orgId: string;
  id: string;
  canEdit: boolean;
  onClosed: () => void;
}) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["workforce-scenario", orgId, id],
    queryFn: () =>
      api<WorkforceScenarioRun>(
        `/v1/orgs/${orgId}/payroll/workforce/scenarios/${id}`,
      ),
  });
  const del = useMutation({
    mutationFn: () =>
      api(`/v1/orgs/${orgId}/payroll/workforce/scenarios/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["workforce-scenarios", orgId] });
      onClosed();
    },
  });
  return (
    <>
      <ErrorAlert
        title="Could not load the scenario"
        error={q.error ?? del.error}
      />
      {q.data ? (
        <ScenarioResult
          run={q.data}
          action={
            canEdit ? (
              <Button
                size="sm"
                variant="ghost"
                loading={del.isPending}
                onClick={() => del.mutate()}
              >
                Delete scenario
              </Button>
            ) : null
          }
        />
      ) : null}
    </>
  );
}

function ScenarioResult({
  run,
  action,
}: {
  run: WorkforceScenarioRun;
  action?: React.ReactNode;
}) {
  const c = run.comparison;
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader
        title="Scenario against plan"
        description={`${run.name}: ${monthLabel(run.from)} to ${monthLabel(run.to)}.`}
        actions={action}
      />
      <div className="mb-3 grid gap-4 sm:grid-cols-3">
        <Stat
          label="Scenario cost"
          value={<Money value={c.scenario} currency="INR" />}
          sub={
            <>
              Plan <Money value={c.baseline} currency="INR" />
            </>
          }
        />
        <Stat
          label="Change against plan"
          value={<Money value={c.difference} currency="INR" />}
          sub={`${c.headcountChange >= 0 ? "+" : ""}${c.headcountChange} people by the end`}
        />
        <Stat
          label="Against budget"
          value={
            c.budgetVariance ? (
              <Money value={c.budgetVariance} currency="INR" />
            ) : (
              "No budget"
            )
          }
          tone={
            c.fitsBudget === false
              ? "negative"
              : c.fitsBudget
                ? "positive"
                : undefined
          }
          sub={
            c.fitsBudget === null
              ? "Add a budget to compare"
              : c.fitsBudget
                ? "Within budget"
                : "Over budget"
          }
        />
      </div>
      <ul className="mb-3 list-disc pl-5 text-sm" aria-label="Planned changes">
        {run.changes.map((x, i) => (
          <li key={i}>{x.describe}</li>
        ))}
      </ul>
      <Table aria-label="Scenario by month">
        <thead>
          <tr>
            <Th>Month</Th>
            <Th numeric>Plan</Th>
            <Th numeric>Scenario</Th>
            <Th numeric>Difference</Th>
            <Th numeric>Over budget</Th>
          </tr>
        </thead>
        <tbody>
          {c.months.map((m) => (
            <Tr key={m.period}>
              <Td>{monthLabel(m.period)}</Td>
              <Td numeric>
                <Money value={m.baseline} currency="INR" />
              </Td>
              <Td numeric>
                <Money value={m.scenario} currency="INR" />
              </Td>
              <Td numeric>
                <Money value={m.difference} currency="INR" />
              </Td>
              <Td numeric>
                {m.overBudget ? (
                  <Money value={m.overBudget} currency="INR" />
                ) : (
                  "–"
                )}
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
      <p className="mt-3 text-sm text-fg-muted">
        By department:{" "}
        {run.byDepartment.map((x, i) => (
          <span key={x.department}>
            {i ? " · " : ""}
            {x.department} <Money value={x.total} currency="INR" />
          </span>
        ))}
      </p>
    </Card>
  );
}

function ScenarioBuilder({
  orgId,
  from,
  months,
  view,
  canSave,
  onSaved,
}: {
  orgId: string;
  from: string;
  months: number;
  view: WorkforceForecastView;
  canSave: boolean;
  onSaved: (id: string) => void;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [budget, setBudget] = useState("");
  const [changes, setChanges] = useState<WorkforceChange[]>([]);
  const [draft, setDraft] = useState({
    kind: "HIRE" as WorkforceChange["kind"],
    label: "",
    departmentId: "",
    monthlyGross: "",
    count: "1",
    employeeId: "",
    percent: "",
    month: from,
  });
  const body = () => ({
    name: name || "Untitled scenario",
    from,
    months,
    budget: budget || null,
    changes,
  });
  const sim = useMutation({
    mutationFn: () =>
      api<WorkforceScenarioRun>(
        `/v1/orgs/${orgId}/payroll/workforce/simulate`,
        { method: "POST", body: body() },
      ),
  });
  const save = useMutation({
    mutationFn: () =>
      api<WorkforceScenarioRun>(
        `/v1/orgs/${orgId}/payroll/workforce/scenarios`,
        { method: "POST", body: body() },
      ),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ["workforce-scenarios", orgId] });
      if (r.id) onSaved(r.id);
    },
  });
  const addChange = () => {
    const c: WorkforceChange =
      draft.kind === "HIRE"
        ? {
            kind: "HIRE",
            label: draft.label,
            departmentId: draft.departmentId || null,
            monthlyGross: draft.monthlyGross,
            month: draft.month,
            count: Number(draft.count),
          }
        : draft.kind === "LEAVER"
          ? {
              kind: "LEAVER",
              employeeId: draft.employeeId || view.employees[0]?.id || "",
              month: draft.month,
            }
          : {
              kind: "INCREMENT",
              percent: draft.percent,
              month: draft.month,
              ...(draft.departmentId
                ? { departmentId: draft.departmentId }
                : {}),
            };
    setChanges([...changes, c]);
    setDraft({ ...draft, label: "", monthlyGross: "", percent: "" });
  };
  const deptName = (id: string | null | undefined) =>
    id
      ? (view.departments.find((x) => x.id === id)?.name ??
        "Removed department")
      : null;
  const describe = (c: WorkforceChange) =>
    c.kind === "HIRE"
      ? `Hire ${c.count} × ${c.label}${c.departmentId ? ` (${deptName(c.departmentId)})` : ""} at ${c.monthlyGross} a month from ${monthLabel(c.month)}`
      : c.kind === "LEAVER"
        ? `${view.employees.find((e) => e.id === c.employeeId)?.name ?? "Someone"} leaves from ${monthLabel(c.month)}`
        : `${c.percent}% increment ${c.departmentId ? `for ${deptName(c.departmentId)}` : "for everyone"} from ${monthLabel(c.month)}`;
  return (
    <>
      <Card className="mb-4 p-4">
        <CardHeader
          title="Build a scenario"
          description={`Over the forecast above (${monthLabel(from)}, ${months} months). Simulate to compare it with the plan; save it to come back to.`}
        />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Field label="Scenario name">
            {(x) => (
              <Input
                {...x}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            )}
          </Field>
          <Field label="Budget for the period" hint="Optional">
            {(x) => (
              <Input
                {...x}
                inputMode="decimal"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
              />
            )}
          </Field>
        </div>
        <form
          aria-label="Add a change"
          className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-6"
          onSubmit={(e) => {
            e.preventDefault();
            addChange();
          }}
        >
          <Field label="Change">
            {(x) => (
              <Select
                {...x}
                value={draft.kind}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    kind: e.target.value as WorkforceChange["kind"],
                  })
                }
              >
                <option value="HIRE">Hire</option>
                <option value="LEAVER">Leaver</option>
                <option value="INCREMENT">Increment</option>
              </Select>
            )}
          </Field>
          {draft.kind === "HIRE" ? (
            <>
              <Field label="Role">
                {(x) => (
                  <Input
                    {...x}
                    value={draft.label}
                    onChange={(e) =>
                      setDraft({ ...draft, label: e.target.value })
                    }
                  />
                )}
              </Field>
              <Field label="Monthly gross">
                {(x) => (
                  <Input
                    {...x}
                    inputMode="decimal"
                    value={draft.monthlyGross}
                    onChange={(e) =>
                      setDraft({ ...draft, monthlyGross: e.target.value })
                    }
                  />
                )}
              </Field>
              <Field label="How many">
                {(x) => (
                  <Input
                    {...x}
                    inputMode="numeric"
                    value={draft.count}
                    onChange={(e) =>
                      setDraft({ ...draft, count: e.target.value })
                    }
                  />
                )}
              </Field>
            </>
          ) : draft.kind === "LEAVER" ? (
            <Field label="Who leaves">
              {(x) => (
                <Select
                  {...x}
                  value={draft.employeeId || view.employees[0]?.id || ""}
                  onChange={(e) =>
                    setDraft({ ...draft, employeeId: e.target.value })
                  }
                >
                  {view.employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          ) : (
            <Field label="Increment %">
              {(x) => (
                <Input
                  {...x}
                  inputMode="decimal"
                  value={draft.percent}
                  onChange={(e) =>
                    setDraft({ ...draft, percent: e.target.value })
                  }
                />
              )}
            </Field>
          )}
          {draft.kind !== "LEAVER" ? (
            <Field label="Department">
              {(x) => (
                <Select
                  {...x}
                  value={draft.departmentId}
                  onChange={(e) =>
                    setDraft({ ...draft, departmentId: e.target.value })
                  }
                >
                  <option value="">
                    {draft.kind === "HIRE" ? "No department" : "Everyone"}
                  </option>
                  {view.departments.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          ) : null}
          <Field label="Starting">
            {(x) => (
              <Input
                {...x}
                type="month"
                value={draft.month}
                onChange={(e) => setDraft({ ...draft, month: e.target.value })}
              />
            )}
          </Field>
          <div className="flex items-end">
            <Button type="submit" variant="ghost">
              Add change
            </Button>
          </div>
        </form>
        {changes.length ? (
          <ul
            className="mt-3 space-y-1 text-sm"
            aria-label="Changes in this scenario"
          >
            {changes.map((c, i) => (
              <li key={i} className="flex items-center justify-between gap-2">
                <span>{describe(c)}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Remove change ${i + 1}`}
                  onClick={() => setChanges(changes.filter((_, j) => j !== i))}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button loading={sim.isPending} onClick={() => sim.mutate()}>
            Simulate
          </Button>
          {canSave ? (
            <Button
              variant="ghost"
              loading={save.isPending}
              disabled={!name.trim()}
              onClick={() => save.mutate()}
            >
              Save scenario
            </Button>
          ) : null}
        </div>
        <ErrorAlert
          title="Could not run the scenario"
          error={sim.error ?? save.error}
        />
      </Card>
      {sim.data ? <ScenarioResult run={sim.data} /> : null}
    </>
  );
}
