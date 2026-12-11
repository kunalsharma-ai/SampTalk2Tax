"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Select,
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import {
  COSTING_HELP,
  COSTING_LABEL,
  type CostingMethod,
} from "@/lib/inventory";
import { useOrg } from "@/lib/org";

type Part = "costing" | "accounts" | "modules";
interface Configuration {
  industries: { key: string; label: string }[];
  fromSetup: string | null;
  industry: string | null;
  size: string | null;
  defaultCosting: CostingMethod;
  configuredFor: string | null;
  canManage: boolean;
  configuration: {
    industry: string;
    costing: CostingMethod;
    costingWhy: string;
    notes: string[];
  } | null;
  status: {
    applied: boolean;
    costingApplied: boolean;
    accounts: {
      code: string;
      name: string;
      type: string;
      why: string;
      status: "ADDED" | "MISSING" | "CODE_TAKEN";
      takenBy: string | null;
    }[];
    modules: { key: string; why: string; on: boolean; applied: boolean }[];
  } | null;
  skipped?: string[];
}

const ACCOUNT_STATUS = {
  ADDED: "In your chart",
  MISSING: "Not added yet",
  CODE_TAKEN: "Code in use",
} as const;

/**
 * Industry configuration (INV-021): the starting configuration for the organisation's industry
 * (costing of new stock items, the industry's accounts, menu modules and workflow notes), where
 * the organisation stands against it, and applying each part.
 */
export default function IndustryConfigurationPage() {
  const { org, orgId } = useOrg();
  const qc = useQueryClient();
  const [chosen, setChosen] = useState<string | null>(null);
  const key = ["industry-configuration", orgId, chosen];
  const q = useQuery({
    queryKey: key,
    queryFn: () =>
      api<Configuration>(
        `/v1/orgs/${orgId}/industry-configuration${chosen ? `?industry=${chosen}` : ""}`,
      ),
  });
  const apply = useMutation({
    mutationFn: (parts: Part[]) =>
      api<Configuration>(`/v1/orgs/${orgId}/industry-configuration/apply`, {
        method: "POST",
        body: { industry: q.data!.industry, parts },
      }),
    onSuccess: (r) => {
      qc.setQueryData(key, r);
      void qc.invalidateQueries({ queryKey: ["org-modules", orgId] });
      void qc.invalidateQueries({ queryKey: ["inventory-accounts", orgId] });
    },
  });
  if (!org) return null;
  const d = q.data;
  const c = d?.configuration;
  const s = d?.status;
  const label = (k: string | null) =>
    d?.industries.find((i) => i.key === k)?.label ?? k ?? "";
  const applyButton = (parts: Part[], text: string, done: boolean) =>
    d?.canManage ? (
      <Button
        size="sm"
        variant={done ? "ghost" : "secondary"}
        disabled={done}
        loading={apply.isPending && apply.variables?.join() === parts.join()}
        onClick={() => apply.mutate(parts)}
      >
        {done ? "Applied" : text}
      </Button>
    ) : null;
  return (
    <>
      <PageHeader
        title="Industry configuration"
        description="A starting configuration that fits how your industry trades: how stock is costed, the accounts it usually needs, the modules it uses and the workflows that suit it. Nothing changes until you apply a part."
        actions={
          d ? (
            <Field label="Industry">
              {(p) => (
                <Select
                  {...p}
                  value={d.industry ?? ""}
                  onChange={(e) => setChosen(e.target.value || null)}
                >
                  {!d.industry ? (
                    <option value="">Choose an industry</option>
                  ) : null}
                  {d.industries.map((i) => (
                    <option key={i.key} value={i.key}>
                      {i.label}
                      {i.key === d.fromSetup ? " (your profile)" : ""}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          ) : null
        }
      />
      <ErrorAlert title="Could not load the configuration" error={q.error} />
      <ErrorAlert title="Not applied" error={apply.error} />
      {apply.data?.skipped?.length ? (
        <div className="mb-4">
          <Alert tone="warning" title="Some of it was left out">
            {apply.data.skipped.join(". ")}.
          </Alert>
        </div>
      ) : null}
      {d && !c ? (
        <Card>
          <EmptyState
            title="Your industry is not set"
            action={
              <Link href={`/orgs/${orgId}/setup`}>
                <Button>Organisation setup</Button>
              </Link>
            }
          >
            Add your industry to the business profile, or choose one above to
            see its configuration.
          </EmptyState>
        </Card>
      ) : null}
      {d && c && s ? (
        <div className="grid gap-4">
          {d.industry !== d.fromSetup && d.fromSetup ? (
            <Alert tone="neutral" title={`Comparing with ${label(d.industry)}`}>
              Your business profile says {label(d.fromSetup)}. Applying this
              configuration does not change the profile.
            </Alert>
          ) : null}
          <Card className="p-4">
            <CardHeader
              title="How new stock is costed"
              description={c.costingWhy}
              actions={applyButton(
                ["costing"],
                `Use ${COSTING_LABEL[c.costing].toLowerCase()}`,
                s.costingApplied,
              )}
            />
            <p className="mt-3 text-sm">
              Suggested:{" "}
              <span className="font-medium">{COSTING_LABEL[c.costing]}</span>.{" "}
              {COSTING_HELP[c.costing]} Now:{" "}
              <span className="font-medium">
                {COSTING_LABEL[d.defaultCosting]}
              </span>
              . Items already added keep their method.
            </p>
          </Card>
          <Card className="overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader
                title="Industry accounts"
                description="Accounts this industry usually needs, added to your chart of accounts. A code already used for something else is left alone."
                actions={
                  c && s.accounts.length
                    ? applyButton(
                        ["accounts"],
                        "Add the accounts",
                        s.accounts.every((a) => a.status !== "MISSING"),
                      )
                    : null
                }
              />
            </div>
            {s.accounts.length ? (
              <Table aria-label="Industry accounts">
                <thead>
                  <tr>
                    <Th>Code</Th>
                    <Th>Account</Th>
                    <Th>Why</Th>
                    <Th>Status</Th>
                  </tr>
                </thead>
                <tbody>
                  {s.accounts.map((a) => (
                    <Tr key={a.code}>
                      <Td>{a.code}</Td>
                      <Td>
                        {a.name}{" "}
                        <span className="text-xs text-fg-faint">
                          {a.type.toLowerCase()}
                        </span>
                      </Td>
                      <Td className="text-sm text-fg-muted">{a.why}</Td>
                      <Td>
                        <Badge
                          tone={
                            a.status === "ADDED"
                              ? "positive"
                              : a.status === "MISSING"
                                ? "neutral"
                                : "warning"
                          }
                        >
                          {ACCOUNT_STATUS[a.status]}
                        </Badge>
                        {a.takenBy ? (
                          <span className="block text-xs text-fg-faint">
                            Used by {a.takenBy}
                          </span>
                        ) : null}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <p className="p-4 text-sm text-fg-muted">
                This industry needs no accounts beyond the standard chart.
              </p>
            )}
          </Card>
          <Card className="p-4">
            <CardHeader
              title="Industry modules"
              description="Parts of the menu to show or hide for this industry. You can change them later under Modules."
              actions={
                s.modules.length
                  ? applyButton(
                      ["modules"],
                      "Set the modules",
                      s.modules.every((m) => m.applied),
                    )
                  : null
              }
            />
            {s.modules.length ? (
              <ul className="mt-3 grid gap-2 text-sm">
                {s.modules.map((m) => (
                  <li key={m.key} className="flex flex-wrap items-center gap-2">
                    <Badge tone={m.applied ? "positive" : "neutral"}>
                      {m.on ? `${m.key} on` : `${m.key} off`}
                    </Badge>
                    <span className="text-fg-muted">{m.why}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-fg-muted">
                Every module stays as it is.
              </p>
            )}
          </Card>
          <Card className="p-4">
            <CardHeader
              title="Workflows that suit this industry"
              description="How businesses in this industry usually use Talk2Tax."
            />
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
              {c.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </Card>
          {d.canManage && !s.applied ? (
            <div>
              <Button
                loading={apply.isPending && apply.variables?.length === 3}
                onClick={() => apply.mutate(["costing", "accounts", "modules"])}
              >
                Apply all of it
              </Button>
            </div>
          ) : null}
          {s.applied ? (
            <p className="text-sm text-positive" role="status">
              This organisation is configured for {label(d.industry)}.
            </p>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
