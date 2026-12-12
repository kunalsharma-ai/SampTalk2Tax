"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { type ResearchList, type ResearchTemplate } from "@/lib/job-costing";
import { useOrg } from "@/lib/org";

/** Research studies and the optional market research template (PROJ-020 to PROJ-033). */
export default function ResearchStudiesPage() {
  const { org, orgId } = useOrg();
  const qc = useQueryClient();
  const key = ["research-studies", orgId];
  const q = useQuery({
    queryKey: key,
    queryFn: () => api<ResearchList>(`/v1/orgs/${orgId}/job-costing/research`),
  });
  const apply = useMutation({
    mutationFn: () =>
      api<ResearchTemplate>(
        `/v1/orgs/${orgId}/job-costing/research-template/apply`,
        { method: "POST" },
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
  if (!org) return null;
  const cur = org.functionalCurrency;
  const d = q.data;
  return (
    <>
      <PageHeader
        title="Research studies"
        description="An optional template for market research agencies: quote a study from its sample, incentives, programming and data processing, then follow its fieldwork, cost per complete, sample suppliers and margin. It is ordinary project costing with research terms and needs no panel marketplace."
        actions={
          <Link href={`/orgs/${orgId}/job-costing`}>
            <Button variant="secondary">Cost sheets</Button>
          </Link>
        }
      />
      <ErrorAlert title="Could not load research studies" error={q.error} />
      {d ? (
        <>
          <Card className="mb-4 p-4">
            <CardHeader title="Market research template" />
            <p className="mt-2 text-sm text-fg-muted">
              Applying it adds four cost accounts so research costs can be read
              by type. Nothing else changes, and a project uses the template
              only once a research quotation is saved on its cost sheet.
            </p>
            <ul className="mt-3 flex flex-col gap-2 text-sm">
              {d.template.accounts.map((a) => (
                <li key={a.code} className="flex flex-wrap items-center gap-2">
                  <Badge
                    tone={
                      a.state === "PRESENT"
                        ? "positive"
                        : a.state === "CODE_TAKEN"
                          ? "warning"
                          : "neutral"
                    }
                  >
                    {a.state === "PRESENT"
                      ? "Added"
                      : a.state === "CODE_TAKEN"
                        ? "Code in use"
                        : "Not added"}
                  </Badge>
                  <span className="num">{a.code}</span> {a.name}
                  <span className="text-fg-faint">
                    {a.takenBy ? `${a.code} is already "${a.takenBy}"` : a.why}
                  </span>
                </li>
              ))}
            </ul>
            {!d.template.applied ? (
              <div className="mt-3">
                <Button
                  loading={apply.isPending}
                  onClick={() => apply.mutate()}
                >
                  Apply the template
                </Button>
              </div>
            ) : null}
            <ErrorAlert title="Not applied" error={apply.error} />
          </Card>
          <Card className="overflow-x-auto p-4">
            <CardHeader title="Margin by study" />
            {d.studies.length ? (
              <Table aria-label="Research studies">
                <thead>
                  <tr>
                    <Th>Study</Th>
                    <Th numeric>Quoted</Th>
                    <Th numeric>Revenue</Th>
                    <Th numeric>Cost</Th>
                    <Th numeric>Margin quoted</Th>
                    <Th numeric>Margin so far</Th>
                    <Th numeric>Completes</Th>
                    <Th numeric>Cost per complete</Th>
                  </tr>
                </thead>
                <tbody>
                  {d.studies.map((s) => (
                    <Tr key={s.sheetId}>
                      <Td>
                        <Link
                          className="text-accent hover:underline"
                          href={`/orgs/${orgId}/job-costing/${s.sheetId}/research`}
                        >
                          {s.project.code} {s.project.name}
                        </Link>
                        {s.status === "CLOSED" ? (
                          <Badge tone="neutral">Closed</Badge>
                        ) : null}
                      </Td>
                      <Td numeric>
                        <Money value={s.price} currency={cur} />
                      </Td>
                      <Td numeric>
                        <Money value={s.revenue} currency={cur} />
                      </Td>
                      <Td numeric>
                        <Money value={s.cost} currency={cur} />
                      </Td>
                      <Td numeric className="num">
                        {s.quotedMarginPercent
                          ? `${s.quotedMarginPercent}%`
                          : ""}
                      </Td>
                      <Td numeric className="num">
                        {s.marginPercent ? `${s.marginPercent}%` : ""}
                      </Td>
                      <Td numeric className="num">
                        {s.completes} of {s.quotedCompletes}
                      </Td>
                      <Td numeric>
                        {s.costPerComplete ? (
                          <Money value={s.costPerComplete} currency={cur} />
                        ) : (
                          ""
                        )}
                        <span className="block text-xs text-fg-faint">
                          quoted{" "}
                          <Money
                            value={s.quotedCostPerComplete}
                            currency={cur}
                          />
                        </span>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="No research studies yet">
                Open a project's cost sheet and choose Research study to quote
                it.
              </EmptyState>
            )}
          </Card>
        </>
      ) : null}
    </>
  );
}
