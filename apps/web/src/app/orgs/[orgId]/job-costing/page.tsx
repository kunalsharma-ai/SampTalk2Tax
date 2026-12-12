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
  CATEGORIES,
  CATEGORY_LABEL,
  KIND_HELP,
  KIND_LABEL,
  type CostCategory,
  type CostingKind,
  type JobAccounts,
  type SheetList,
} from "@/lib/job-costing";
import { useOrg } from "@/lib/org";

/** Cost sheets of jobs, services, projects and contracts (INV-017 to INV-020). */
export default function JobCostingPage() {
  const { org, orgId } = useOrg();
  const list = useQuery({
    queryKey: ["job-cost-sheets", orgId],
    queryFn: () => api<SheetList>(`/v1/orgs/${orgId}/job-costing/sheets`),
  });
  if (!org) return null;
  const cur = org.functionalCurrency;
  return (
    <>
      <PageHeader
        title="Job and project costing"
        description="A cost sheet for each job, service, project or contract: its budget by cost category against the costs actually posted to the project (bills, expenses, payroll, stock issued to it and journals), the revenue and margin, the cost per unit of a service, and for contracts the revenue earned by stage of completion."
        actions={
          <Link href={`/orgs/${orgId}/job-costing/research`}>
            <Button variant="secondary">Research studies</Button>
          </Link>
        }
      />
      {list.data?.can.manage ? (
        <NewSheet
          orgId={orgId}
          cur={cur}
          projects={list.data.projectsWithout}
        />
      ) : null}
      <ErrorAlert title="Could not load cost sheets" error={list.error} />
      <Card className="overflow-x-auto">
        <div className="p-4 pb-0">
          <CardHeader title="Cost sheets" />
        </div>
        {list.data?.sheets.length ? (
          <Table aria-label="Cost sheets">
            <thead>
              <tr>
                <Th>Project</Th>
                <Th>Costing</Th>
                <Th numeric>Budget</Th>
                <Th numeric>Cost to date</Th>
                <Th numeric>Revenue</Th>
                <Th numeric>Margin</Th>
                <Th>Over budget</Th>
              </tr>
            </thead>
            <tbody>
              {list.data.sheets.map((s) => (
                <Tr key={s.id}>
                  <Td>
                    <Link
                      className="font-medium text-accent hover:underline"
                      href={`/orgs/${orgId}/job-costing/${s.id}`}
                    >
                      {s.project.code} {s.project.name}
                    </Link>
                    {s.status === "CLOSED" ? (
                      <Badge tone="neutral" className="ml-2">
                        Closed
                      </Badge>
                    ) : null}
                  </Td>
                  <Td>{KIND_LABEL[s.kind]}</Td>
                  <Td numeric>
                    <Money value={s.budget} currency={cur} />
                  </Td>
                  <Td numeric>
                    <Money value={s.cost} currency={cur} />
                  </Td>
                  <Td numeric>
                    <Money value={s.revenue} currency={cur} />
                  </Td>
                  <Td numeric>
                    <Money value={s.margin} currency={cur} />
                  </Td>
                  <Td>
                    {s.overruns.length ? (
                      <Badge tone="warning">
                        {s.overruns.map((c) => CATEGORY_LABEL[c]).join(", ")}
                      </Badge>
                    ) : (
                      <span className="text-fg-faint">None</span>
                    )}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState title="No cost sheets yet">
            Add a project under Departments and projects, then start its cost
            sheet above.
          </EmptyState>
        )}
      </Card>
    </>
  );
}

function NewSheet({
  orgId,
  cur,
  projects,
}: {
  orgId: string;
  cur: string;
  projects: { id: string; code: string; name: string }[];
}) {
  const qc = useQueryClient();
  const router = useRouter();
  const accounts = useQuery({
    queryKey: ["job-costing-accounts", orgId],
    queryFn: () => api<JobAccounts>(`/v1/orgs/${orgId}/job-costing/accounts`),
  });
  const [f, setF] = useState({
    projectId: "",
    kind: "JOB" as CostingKind,
    serviceUnit: "",
    plannedUnits: "",
    contractValue: "",
    estimatedCost: "",
    revenueAccountId: "",
    contractAssetAccountId: "",
    contractLiabilityAccountId: "",
  });
  const [budget, setBudget] = useState<Partial<Record<CostCategory, string>>>(
    {},
  );
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) =>
    setF((x) => ({ ...x, [k]: e.target.value }));
  const pick = (
    list: { id: string; name: string }[] | undefined,
    chosen: string,
    like: RegExp,
  ) => chosen || (list?.find((a) => like.test(a.name)) ?? list?.[0])?.id || "";
  const revenue = pick(
    accounts.data?.revenue,
    f.revenueAccountId,
    /service|sales/i,
  );
  const asset = pick(
    accounts.data?.asset,
    f.contractAssetAccountId,
    /contract|unbilled|accrued income/i,
  );
  const liability = pick(
    accounts.data?.liability,
    f.contractLiabilityAccountId,
    /deferred|contract|advance/i,
  );
  const m = useMutation({
    mutationFn: () =>
      api<{ id: string }>(`/v1/orgs/${orgId}/job-costing/sheets`, {
        method: "POST",
        body: {
          projectId: f.projectId,
          kind: f.kind,
          budget: Object.fromEntries(
            Object.entries(budget).filter(([, v]) => v?.trim()),
          ),
          ...(f.kind === "SERVICE"
            ? {
                serviceUnit: f.serviceUnit,
                plannedUnits: f.plannedUnits || null,
              }
            : {}),
          ...(f.kind === "CONTRACT"
            ? {
                contractValue: f.contractValue,
                estimatedCost: f.estimatedCost || null,
                revenueAccountId: revenue,
                contractAssetAccountId: asset,
                contractLiabilityAccountId: liability,
              }
            : {}),
        },
      }),
    onSuccess: async (r) => {
      await qc.invalidateQueries({ queryKey: ["job-cost-sheets", orgId] });
      router.push(`/orgs/${orgId}/job-costing/${r.id}`);
    },
  });
  const acctSelect = (
    label: string,
    value: string,
    key: keyof typeof f,
    list: { id: string; code: string; name: string }[] | undefined,
    hint: string,
  ) => (
    <Field label={label} hint={hint}>
      {(p) => (
        <Select {...p} value={value} onChange={set(key)}>
          {(list ?? []).map((a) => (
            <option key={a.id} value={a.id}>
              {a.code} {a.name}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
  return (
    <Card className="mb-4 p-4">
      <CardHeader title="Start a cost sheet" />
      <form
        aria-label="Start a cost sheet"
        className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <Field
          label="Project"
          hint="Projects are added under Departments and projects"
        >
          {(p) => (
            <Select
              {...p}
              value={f.projectId}
              onChange={set("projectId")}
              required
            >
              <option value="">Choose a project</option>
              {projects.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.code} {x.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Costing" hint={KIND_HELP[f.kind]}>
          {(p) => (
            <Select {...p} value={f.kind} onChange={set("kind")}>
              {(Object.keys(KIND_LABEL) as CostingKind[]).map((k) => (
                <option key={k} value={k}>
                  {KIND_LABEL[k]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div />
        {CATEGORIES.map((c) => (
          <Field key={c} label={`${CATEGORY_LABEL[c]} budget (${cur})`}>
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                value={budget[c] ?? ""}
                onChange={(e) =>
                  setBudget((b) => ({ ...b, [c]: e.target.value }))
                }
              />
            )}
          </Field>
        ))}
        {f.kind === "SERVICE" ? (
          <>
            <Field
              label="Unit of service"
              hint="Such as hour, visit or interview"
            >
              {(p) => (
                <Input
                  {...p}
                  value={f.serviceUnit}
                  maxLength={40}
                  onChange={set("serviceUnit")}
                  required
                />
              )}
            </Field>
            <Field label="Units planned">
              {(p) => (
                <Input
                  {...p}
                  inputMode="decimal"
                  value={f.plannedUnits}
                  onChange={set("plannedUnits")}
                />
              )}
            </Field>
          </>
        ) : null}
        {f.kind === "CONTRACT" ? (
          <>
            <Field label={`Contract value (${cur})`}>
              {(p) => (
                <Input
                  {...p}
                  inputMode="decimal"
                  value={f.contractValue}
                  onChange={set("contractValue")}
                  required
                />
              )}
            </Field>
            <Field
              label={`Estimated total cost (${cur})`}
              hint="Leave empty to use the budget"
            >
              {(p) => (
                <Input
                  {...p}
                  inputMode="decimal"
                  value={f.estimatedCost}
                  onChange={set("estimatedCost")}
                />
              )}
            </Field>
            {acctSelect(
              "Revenue account",
              revenue,
              "revenueAccountId",
              accounts.data?.revenue,
              "Where contract revenue is recognised",
            )}
            {acctSelect(
              "Contract asset account",
              asset,
              "contractAssetAccountId",
              accounts.data?.asset,
              "Revenue earned but not yet billed",
            )}
            {acctSelect(
              "Contract liability account",
              liability,
              "contractLiabilityAccountId",
              accounts.data?.liability,
              "Amounts billed before they are earned",
            )}
          </>
        ) : null}
        <div className="md:col-span-3">
          <ErrorAlert title="Not started" error={m.error} />
        </div>
        <div className="md:col-span-3">
          <Button
            type="submit"
            loading={m.isPending}
            disabled={!projects.length}
          >
            Start cost sheet
          </Button>
          {!projects.length ? (
            <span className="ml-3 text-sm text-fg-muted">
              Every active project already has a cost sheet.
            </span>
          ) : null}
        </div>
      </form>
    </Card>
  );
}
