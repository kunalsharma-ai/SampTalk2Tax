"use client";
import { useQuery } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Stat,
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";

type Health = "HEALTHY" | "DEGRADED" | "DOWN" | "UNUSED";
type Report = {
  generatedAt: string;
  deliveryWindowDays: number;
  totals: {
    connections: number;
    failing: number;
    organisationsAffected: number;
  };
  integrations: {
    integration: string;
    connections: number;
    organisations: number;
    ok: number;
    failing: number;
    untested: number;
    lastFailureAt: string | null;
    health: Health;
  }[];
  attention: {
    integration: string;
    orgId: string;
    organisation: string | null;
    problem: string;
    at: string | null;
  }[];
};
const HEALTH: Record<
  Health,
  { label: string; tone: "positive" | "warning" | "negative" | "neutral" }
> = {
  HEALTHY: { label: "Healthy", tone: "positive" },
  DEGRADED: { label: "Some failing", tone: "warning" },
  DOWN: { label: "Mostly failing", tone: "negative" },
  UNUSED: { label: "Not used", tone: "neutral" },
};

/** Integration health across organisations (ADMIN-014): connection metadata only, never records. */
export default function AdminIntegrationsPage() {
  const q = useQuery({
    queryKey: ["admin-integration-health"],
    queryFn: () => api<Report>("/v1/admin/integrations/health"),
  });
  const r = q.data;
  return (
    <>
      <PageHeader
        title="Integration health"
        description="How organisations' connections to outside services are doing, from what Talk2Tax already records when it tests, syncs or delivers: AI and email settings, connected apps, bank connections and automation deliveries. Connection details only, never records or secrets."
        actions={
          <Button
            size="sm"
            variant="secondary"
            loading={q.isFetching}
            onClick={() => void q.refetch()}
          >
            Refresh
          </Button>
        }
      />
      <ErrorAlert title="Could not load integration health" error={q.error} />
      {r ? (
        <div className="flex flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Stat label="Connections" value={String(r.totals.connections)} />
            <Stat label="Failing" value={String(r.totals.failing)} />
            <Stat
              label="Organisations affected"
              value={String(r.totals.organisationsAffected)}
            />
          </div>
          <Card>
            <CardHeader
              title="By integration"
              description={`Automation webhooks and API calls are judged by each organisation's latest delivery in the last ${r.deliveryWindowDays} days. Worked out ${dateTime(r.generatedAt)}.`}
            />
            <Table aria-label="By integration">
              <thead>
                <tr>
                  <Th>Integration</Th>
                  <Th>State</Th>
                  <Th className="num">Connections</Th>
                  <Th className="num">Organisations</Th>
                  <Th className="num">Working</Th>
                  <Th className="num">Failing</Th>
                  <Th className="num">Not checked</Th>
                  <Th>Last failure</Th>
                </tr>
              </thead>
              <tbody>
                {r.integrations.map((i) => (
                  <Tr key={i.integration}>
                    <Td>{i.integration}</Td>
                    <Td>
                      <Badge tone={HEALTH[i.health].tone}>
                        {HEALTH[i.health].label}
                      </Badge>
                    </Td>
                    <Td className="num">{i.connections}</Td>
                    <Td className="num">{i.organisations}</Td>
                    <Td className="num">{i.ok}</Td>
                    <Td className="num">{i.failing}</Td>
                    <Td className="num">{i.untested}</Td>
                    <Td>{i.lastFailureAt ? dateTime(i.lastFailureAt) : "—"}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </Card>
          <Card>
            <CardHeader
              title="Needs attention"
              description="Failing connections, newest first. The organisation fixes its own settings; tell them through support."
            />
            {r.attention.length ? (
              <Table aria-label="Needs attention">
                <thead>
                  <tr>
                    <Th>Organisation</Th>
                    <Th>Integration</Th>
                    <Th>Problem</Th>
                    <Th>Since</Th>
                  </tr>
                </thead>
                <tbody>
                  {r.attention.map((a, i) => (
                    <Tr key={i}>
                      <Td>{a.organisation ?? a.orgId}</Td>
                      <Td>{a.integration}</Td>
                      <Td className="max-w-md">{a.problem}</Td>
                      <Td>{a.at ? dateTime(a.at) : "—"}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="Nothing failing">
                Every checked connection is working.
              </EmptyState>
            )}
          </Card>
        </div>
      ) : null}
    </>
  );
}
