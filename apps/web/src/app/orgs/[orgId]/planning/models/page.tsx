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
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import {
  SCENARIO_LABEL,
  type CreateBody,
  type FinancialModel,
  type ModelSummary,
  type Scenario,
  type Suggestion,
} from "@/lib/financial-models";
import { useOrg } from "@/lib/org";
import { can } from "@/lib/types";

type UnitBody = {
  revenuePerCustomerMonthly: string;
  grossMarginPercent: string;
  monthlyChurnPercent: string;
  acquisitionCost: string;
};
type Unit = {
  contributionPerMonth: string;
  lifetimeMonths: string | null;
  lifetimeValue: string | null;
  ltvToCac: string | null;
  paybackMonths: string | null;
  healthy: boolean;
};

/** Financial models (FPA-005 to FPA-034): the models kept, a new one from the books, and unit economics. */
export default function FinancialModelsPage() {
  const { org, orgId } = useOrg();
  const router = useRouter();
  const qc = useQueryClient();
  const base = `/v1/orgs/${orgId}/financial-models`;
  const list = useQuery({
    queryKey: ["financial-models", orgId],
    queryFn: () => api<ModelSummary[]>(base),
  });
  const suggestion = useQuery({
    queryKey: ["financial-models", orgId, "suggestion"],
    queryFn: () => api<Suggestion>(`${base}/suggestion`),
  });
  const [name, setName] = useState("");
  const [scenario, setScenario] = useState<Scenario>("BASE");
  const [months, setMonths] = useState(12);
  const create = useMutation({
    mutationFn: (body: CreateBody) =>
      api<FinancialModel>(base, { method: "POST", body }),
    onSuccess: (m) => {
      void qc.invalidateQueries({ queryKey: ["financial-models", orgId] });
      router.push(`/orgs/${orgId}/planning/models/${m.id}`);
    },
  });
  if (!org) return null;
  const manage = can(org.role, "budgets.manage");
  const cur = org.functionalCurrency;
  return (
    <>
      <PageHeader
        title="Financial models"
        description="Three-statement models: revenue, margin, costs, people, purchases, working capital, tax and debt flow through the income statement, balance sheet and cash flow for up to five years. Every version is kept."
      />
      <ErrorAlert
        title="Could not load the models"
        error={list.error ?? suggestion.error}
      />
      <Card className="mb-4 overflow-x-auto p-4">
        <CardHeader title="Your models" />
        {list.data?.length ? (
          <Table aria-label="Your models">
            <thead>
              <tr>
                <Th>Model</Th>
                <Th>Scenario</Th>
                <Th>Period</Th>
                <Th numeric>Versions</Th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((m) => (
                <Tr key={m.id}>
                  <Td>
                    <Link
                      className="text-accent hover:underline"
                      href={`/orgs/${orgId}/planning/models/${m.id}`}
                    >
                      {m.name}
                    </Link>
                    <span className="block text-xs text-fg-muted">
                      {m.reference}
                    </span>
                  </Td>
                  <Td>
                    <Badge tone="neutral">{SCENARIO_LABEL[m.scenario]}</Badge>
                  </Td>
                  <Td className="text-xs">
                    {m.months} months from {m.startMonth}
                  </Td>
                  <Td numeric>{m.versions}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <p className="mt-2 text-sm text-fg-muted">No models yet.</p>
        )}
      </Card>
      {manage && suggestion.data ? (
        <Card className="mb-4 p-4">
          <CardHeader title="Start a model from your books" />
          <p className="mb-3 text-sm text-fg-muted">{suggestion.data.basis}</p>
          <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat
              label="Opening cash"
              value={
                <Money value={suggestion.data.opening.cash} currency={cur} />
              }
            />
            <Stat
              label="Revenue a month"
              value={
                <Money
                  value={suggestion.data.assumptions.monthlyRevenue}
                  currency={cur}
                />
              }
            />
            <Stat
              label="Gross margin"
              value={`${suggestion.data.assumptions.grossMarginPercent}%`}
            />
            <Stat
              label="Days to collect"
              value={String(suggestion.data.assumptions.receivableDays)}
            />
          </div>
          <form
            aria-label="New model"
            className="grid grid-cols-1 gap-3 md:grid-cols-4"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate({
                name,
                scenario,
                note: "Started from the books",
                assumptions: { ...suggestion.data!.assumptions, months },
              });
            }}
          >
            <Field label="Name">
              {(x) => (
                <Input
                  {...x}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Plan for next year"
                />
              )}
            </Field>
            <Field label="Scenario">
              {(x) => (
                <Select
                  {...x}
                  value={scenario}
                  onChange={(e) => setScenario(e.target.value as Scenario)}
                >
                  {Object.entries(SCENARIO_LABEL).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field
              label="Months to project"
              hint="Up to 60 for a five-year plan."
            >
              {(x) => (
                <Input
                  {...x}
                  type="number"
                  min={1}
                  max={60}
                  value={months}
                  onChange={(e) => setMonths(Number(e.target.value))}
                />
              )}
            </Field>
            <div className="flex items-end">
              <Button
                type="submit"
                loading={create.isPending}
                disabled={!name.trim()}
              >
                Create model
              </Button>
            </div>
          </form>
          <ErrorAlert title="The model was not created" error={create.error} />
        </Card>
      ) : null}
      <UnitEconomicsCard base={base} cur={cur} />
    </>
  );
}

function UnitEconomicsCard({ base, cur }: { base: string; cur: string }) {
  const [v, setV] = useState<UnitBody>({
    revenuePerCustomerMonthly: "",
    grossMarginPercent: "",
    monthlyChurnPercent: "",
    acquisitionCost: "",
  });
  const run = useMutation({
    mutationFn: (body: UnitBody) =>
      api<Unit>(`${base}/unit-economics`, { method: "POST", body }),
  });
  const f = (k: keyof UnitBody, label: string) => (
    <Field label={label}>
      {(x) => (
        <Input
          {...x}
          inputMode="decimal"
          value={v[k]}
          onChange={(e) => setV({ ...v, [k]: e.target.value })}
        />
      )}
    </Field>
  );
  const u = run.data;
  return (
    <Card className="p-4">
      <CardHeader title="Unit economics" />
      <form
        aria-label="Unit economics"
        className="grid grid-cols-1 gap-3 md:grid-cols-5"
        onSubmit={(e) => {
          e.preventDefault();
          run.mutate(v);
        }}
      >
        {f("revenuePerCustomerMonthly", "Revenue per customer a month")}
        {f("grossMarginPercent", "Gross margin %")}
        {f("monthlyChurnPercent", "Customers lost a month %")}
        {f("acquisitionCost", "Cost to win a customer")}
        <div className="flex items-end">
          <Button type="submit" variant="secondary" loading={run.isPending}>
            Work it out
          </Button>
        </div>
      </form>
      <ErrorAlert title="Could not work it out" error={run.error} />
      {u ? (
        <div
          className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-5"
          aria-label="Unit economics result"
        >
          <Stat
            label="Margin a month"
            value={<Money value={u.contributionPerMonth} currency={cur} />}
          />
          <Stat
            label="Customer lifetime"
            value={u.lifetimeMonths ? `${u.lifetimeMonths} months` : "No churn"}
          />
          <Stat
            label="Lifetime value"
            value={
              u.lifetimeValue ? (
                <Money value={u.lifetimeValue} currency={cur} />
              ) : (
                "Not limited"
              )
            }
          />
          <Stat
            label="Lifetime value to cost"
            value={u.ltvToCac ? `${u.ltvToCac}x` : "n/a"}
            sub={
              u.healthy
                ? "3x or more: healthy"
                : "Under 3x: check pricing or acquisition cost"
            }
          />
          <Stat
            label="Payback"
            value={u.paybackMonths ? `${u.paybackMonths} months` : "Never"}
          />
        </div>
      ) : null}
    </Card>
  );
}
