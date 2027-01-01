"use client";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardHeader,
  EmptyState,
  Field,
  Select,
  Stat,
  Table,
  Td,
  Th,
} from "@talk2tax/ui";
import Link from "next/link";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { api } from "@/lib/api";
import { BUDGET_STATUS, type Variance } from "@/lib/budgets";
import { money } from "@/lib/format";
import { monthLabel } from "@/lib/twin";

interface Figures {
  revenue: string;
  expenses: string;
  net: string;
}
interface SimulationMonth {
  month: string;
  budget: Figures;
  scenario: Figures;
  noChange: Figures | null;
  revenue: Variance;
  expenses: Variance;
  net: Variance;
}
interface BudgetChoice {
  id: string;
  fiscalYear: number;
  version: number;
  name: string;
  status: keyof typeof BUDGET_STATUS;
}
export interface BudgetSimulationView {
  currency: string;
  projectedFrom: string | null;
  projectedTo: string | null;
  budgets: BudgetChoice[];
  budget: BudgetChoice | null;
  simulation: {
    months: SimulationMonth[];
    totals: {
      budget: Figures;
      scenario: Figures;
      noChange: Figures | null;
      revenue: Variance;
      expenses: Variance;
      net: Variance;
    };
    outsideBudget: string[];
    notProjected: string[];
    shortfalls: { month: string; amount: string }[];
    netShortfall: string;
  } | null;
}

const tone = (v: Variance) =>
  v.favourable === null ? "" : v.favourable ? "text-positive" : "text-negative";
const signed = (v: string, currency: string) =>
  `${!v.startsWith("-") && !/^0(\.0+)?$/.test(v) ? "+" : ""}${money(v, currency)}`;

/**
 * Budget simulation (WAR-007): the scenario's projected months set against a budget, so the team
 * sees what the plan does to the budget before approving it. Re-run on every open; nothing saved.
 */
export function BudgetSimulation({
  orgId,
  scenarioId,
  version,
}: {
  orgId: string;
  scenarioId: string;
  version: number;
}) {
  const [budgetId, setBudgetId] = useState("");
  const q = useQuery({
    queryKey: ["twin-budget-simulation", orgId, scenarioId, version, budgetId],
    queryFn: () =>
      api<BudgetSimulationView>(
        `/v1/orgs/${orgId}/twin/scenarios/${scenarioId}/budget-simulation${budgetId ? `?budgetId=${budgetId}` : ""}`,
      ),
  });
  const d = q.data;
  const s = d?.simulation;
  const c = d?.currency ?? "";
  return (
    <Card aria-label="Against the budget">
      <CardHeader
        title="Against the budget"
        description="The scenario's projected months set against a budget: revenue including other income, and every cost down to net profit. Saved changes only; re-run against the latest actuals."
        actions={
          d && d.budgets.length > 1 ? (
            <Field label="Budget">
              {(p) => (
                <Select
                  {...p}
                  value={budgetId || d.budget?.id || ""}
                  onChange={(e) => setBudgetId(e.target.value)}
                >
                  {d.budgets.map((b) => (
                    <option
                      key={b.id}
                      value={b.id}
                    >{`FY${b.fiscalYear} v${b.version} ${b.name} (${BUDGET_STATUS[b.status].label})`}</option>
                  ))}
                </Select>
              )}
            </Field>
          ) : null
        }
      />
      <div className="space-y-4 p-4">
        <ErrorAlert title="Could not compare with the budget" error={q.error} />
        {d && !d.budget ? (
          <EmptyState title="No budget for these months">
            No budget covers{" "}
            {d.projectedFrom
              ? `${monthLabel(d.projectedFrom)} to ${monthLabel(d.projectedTo!)}`
              : "the projected months"}
            .{" "}
            <Link
              className="text-accent hover:underline"
              href={`/orgs/${orgId}/planning/budgets`}
            >
              Set up a budget
            </Link>{" "}
            to see this scenario against it.
          </EmptyState>
        ) : null}
        {d?.budget && s ? (
          <>
            <p className="text-sm text-fg-muted">
              {`Compared with FY${d.budget.fiscalYear} version ${d.budget.version}, ${d.budget.name} (${BUDGET_STATUS[d.budget.status].label.toLowerCase()}).`}
              {s.outsideBudget.length
                ? ` ${s.outsideBudget.length} projected month${s.outsideBudget.length === 1 ? " is" : "s are"} outside this budget (${monthLabel(s.outsideBudget[0])} onwards).`
                : ""}
            </p>
            {s.months.length ? (
              <>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <Stat
                    label="Net income, scenario"
                    value={money(s.totals.scenario.net, c)}
                    sub={`Budget ${money(s.totals.budget.net, c)}${s.totals.noChange ? ` · no change ${money(s.totals.noChange.net, c)}` : ""}`}
                  />
                  <Stat
                    label="Against the budget"
                    value={
                      <span className={tone(s.totals.net)}>
                        {signed(s.totals.net.variance ?? "0", c)}
                      </span>
                    }
                    sub={
                      s.totals.net.percent !== null
                        ? `${s.totals.net.percent}% of budgeted net income`
                        : "Over the months compared"
                    }
                  />
                  <Stat
                    label="Shortfall"
                    value={money(s.netShortfall, c)}
                    sub={
                      s.shortfalls.length
                        ? `Largest in ${monthLabel(s.shortfalls[0].month)}: ${money(s.shortfalls[0].amount, c)}`
                        : "No month falls short of the budget"
                    }
                  />
                </div>
                <div className="overflow-x-auto">
                  <Table>
                    <thead>
                      <tr>
                        <Th>Month</Th>
                        <Th numeric>Revenue</Th>
                        <Th numeric>Expenses</Th>
                        <Th numeric>Net income</Th>
                        <Th numeric>No change</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.months.map((m) => (
                        <tr key={m.month} aria-label={monthLabel(m.month)}>
                          <Td>{monthLabel(m.month)}</Td>
                          <Fig v={m.revenue} c={c} />
                          <Fig v={m.expenses} c={c} />
                          <Fig v={m.net} c={c} strong />
                          <Td numeric className="text-fg-muted">
                            {m.noChange ? money(m.noChange.net, c) : "—"}
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              </>
            ) : (
              <p className="text-sm">
                None of the projected months fall in this budget&apos;s year.
              </p>
            )}
          </>
        ) : null}
      </div>
    </Card>
  );
}

function Fig({ v, c, strong }: { v: Variance; c: string; strong?: boolean }) {
  return (
    <Td numeric className="whitespace-nowrap align-top">
      <span className={strong ? "block font-semibold" : "block"}>
        {money(v.actual ?? "0", c)}
      </span>
      <span className="block text-xs text-fg-muted">
        budget {money(v.budget, c)}
      </span>
      <span className={`block text-xs ${tone(v)}`}>
        {signed(v.variance ?? "0", c)}
        {v.percent !== null ? ` (${v.percent}%)` : ""}
      </span>
    </Td>
  );
}
