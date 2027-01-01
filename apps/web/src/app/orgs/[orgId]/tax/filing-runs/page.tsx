"use client";
import { useQuery } from "@tanstack/react-query";
import { FILING_RUN_LABEL, type FilingRunStep } from "@talk2tax/tax-engine";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  Stat,
  Table,
  Td,
  Th,
} from "@talk2tax/ui";
import Link from "next/link";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { useOrg } from "@/lib/org";

interface Row {
  key: string;
  kind: string;
  name: string;
  periodLabel: string;
  dueDate: string;
  daysLeft: number;
  filed: boolean;
  run: {
    id: string;
    status: "OPEN" | "FILED";
    current: FilingRunStep | null;
  } | null;
}
interface Board {
  today: string;
  summary: {
    returns: number;
    notStarted: number;
    inProgress: number;
    filed: number;
  };
  items: Row[];
  can: { prepare: boolean; authorise: boolean };
}

/** Filing runs (WFLOW-022): each return from the deadline to the stored confirmation. */
export default function FilingRunsPage() {
  const { org, orgId } = useOrg();
  const q = useQuery({
    queryKey: ["filing-runs", orgId],
    queryFn: () => api<Board>(`/v1/orgs/${orgId}/compliance/filing-runs`),
  });
  if (!org) return null;
  const r = q.data;
  const state = (i: Row) =>
    i.filed ? (
      <Badge tone="positive">Filed</Badge>
    ) : i.run ? (
      <Badge tone="accent">
        At: {i.run.current ? FILING_RUN_LABEL[i.run.current] : "Done"}
      </Badge>
    ) : (
      <Badge
        tone={
          i.daysLeft < 0 ? "negative" : i.daysLeft <= 10 ? "warning" : "neutral"
        }
      >
        Not started
      </Badge>
    );
  return (
    <>
      <PageHeader
        title="Filing runs"
        description="Each return from its deadline to the stored confirmation: records collected, reconciliation, exceptions cleared, a review by someone other than the preparer, the filing package, an owner's or admin's authorisation, and the acknowledgement from the portal. Talk2Tax never files a return itself."
        actions={
          <Link
            className="text-sm text-accent hover:underline"
            href={`/orgs/${orgId}/tax/compliance`}
          >
            Compliance calendar
          </Link>
        }
      />
      <ErrorAlert
        title="Could not load the filing runs"
        error={q.error as Error | null}
      />
      {r ? (
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <Stat
            label="Not started"
            value={String(r.summary.notStarted)}
            tone={r.summary.notStarted ? "warning" : "positive"}
            sub={`Of ${r.summary.returns} returns`}
          />
          <Stat
            label="Being prepared"
            value={String(r.summary.inProgress)}
            sub="A run is open"
          />
          <Stat
            label="Filed"
            value={String(r.summary.filed)}
            tone="positive"
            sub="Confirmation stored"
          />
        </div>
      ) : null}
      <Card>
        <CardHeader
          title="Returns"
          description="Returns due in the last 60 days and the next 45, and older ones still not filed, soonest first."
        />
        {r && !r.items.length ? (
          <EmptyState title="No returns due">
            Set up GST, TDS or payroll under Compliance calendar to see returns
            here.
          </EmptyState>
        ) : null}
        {r?.items.length ? (
          <Table aria-label="Returns">
            <thead>
              <tr>
                <Th>Return</Th>
                <Th>Period</Th>
                <Th>Due</Th>
                <Th>Where it stands</Th>
              </tr>
            </thead>
            <tbody>
              {r.items.map((i) => (
                <tr key={i.key}>
                  <Td>
                    <Link
                      className="text-accent hover:underline"
                      href={`/orgs/${orgId}/tax/filing-runs/${encodeURIComponent(i.key)}`}
                    >
                      {i.name}
                    </Link>
                  </Td>
                  <Td>{i.periodLabel}</Td>
                  <Td>
                    {date(i.dueDate)}
                    {!i.filed ? (
                      <span className="text-xs text-fg-muted">
                        {" "}
                        ·{" "}
                        {i.daysLeft < 0
                          ? `${-i.daysLeft} days overdue`
                          : i.daysLeft === 0
                            ? "today"
                            : `in ${i.daysLeft} days`}
                      </span>
                    ) : null}
                  </Td>
                  <Td>{state(i)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : null}
      </Card>
    </>
  );
}
