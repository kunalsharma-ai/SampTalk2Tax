"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  FilingException,
  FilingRunState,
  FilingRunStep,
} from "@talk2tax/tax-engine";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  Textarea,
} from "@talk2tax/ui";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { useOrg } from "@/lib/org";

interface Detail {
  obligation: {
    key: string;
    name: string;
    periodLabel: string;
    periodFrom: string;
    periodTo: string;
    dueDate: string;
    daysLeft: number;
    source: string;
  };
  run: {
    id: string;
    status: "OPEN" | "FILED";
    preparerId: string | null;
    package: {
      at: string;
      by: string;
      contents: Record<string, unknown>;
    } | null;
  } | null;
  reconciliation: { source: string; exceptions: FilingException[] } | null;
  steps: {
    step: FilingRunStep;
    label: string;
    state: FilingRunState;
    detail: string;
  }[];
  current: FilingRunStep | null;
  blocking: number;
  packageStale: boolean;
  can: { prepare: boolean; authorise: boolean };
}

const TONE: Record<FilingRunState, "positive" | "warning" | "neutral"> = {
  DONE: "positive",
  ATTENTION: "warning",
  WAITING: "neutral",
  SKIPPED: "neutral",
};
const STATE: Record<FilingRunState, string> = {
  DONE: "Done",
  ATTENTION: "Needs someone",
  WAITING: "Waiting",
  SKIPPED: "Not built",
};
const SEVERITY: Record<
  FilingException["severity"],
  "negative" | "warning" | "neutral"
> = { HIGH: "negative", MEDIUM: "warning", LOW: "neutral" };

/** One filing run (WFLOW-022): the steps, and the one action each step needs. */
export default function FilingRunPage() {
  const { org, orgId } = useOrg();
  const { key: raw } = useParams<{ key: string }>();
  const key = decodeURIComponent(raw);
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const [filedOn, setFiledOn] = useState("");
  const [reference, setReference] = useState("");
  const base = `/v1/orgs/${orgId}/compliance/filing-runs/${encodeURIComponent(key)}`;
  const qk = ["filing-run", orgId, key];
  const q = useQuery({ queryKey: qk, queryFn: () => api<Detail>(base) });
  const act = useMutation({
    mutationFn: ({
      path,
      body,
    }: {
      path: string;
      body?: Record<string, string | null>;
    }) => api<Detail>(`${base}/${path}`, { method: "POST", body: body ?? {} }),
    onSuccess: (d) => {
      qc.setQueryData(qk, d);
      qc.invalidateQueries({ queryKey: ["filing-runs", orgId] });
      setNote("");
    },
  });
  if (!org) return null;
  const r = q.data;
  const cur = r?.current;
  const noteField = (label: string, hint: string) => (
    <Field label={label} hint={hint}>
      {(p) => (
        <Textarea
          {...p}
          rows={2}
          maxLength={2000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      )}
    </Field>
  );
  let action: React.ReactNode = null;
  if (r && r.can.prepare && !r.run) {
    action = (
      <Button
        onClick={() => act.mutate({ path: "start" })}
        loading={act.isPending}
      >
        Start preparing
      </Button>
    );
  } else if (r?.run?.status === "OPEN") {
    if (cur === "RECORDS" && r.can.prepare)
      action = (
        <>
          {noteField(
            "Note (optional)",
            "What you checked: sales, purchases, credit notes, journals.",
          )}
          <Button
            onClick={() =>
              act.mutate({ path: "records", body: { note: note || null } })
            }
            loading={act.isPending}
          >
            Confirm records are complete
          </Button>
        </>
      );
    else if (cur === "EXCEPTIONS" && r.can.prepare)
      action = (
        <>
          {noteField(
            "How the exceptions were dealt with",
            "Say what was corrected, or why each one is right.",
          )}
          <Button
            onClick={() => act.mutate({ path: "exceptions", body: { note } })}
            disabled={note.trim().length < 3}
            loading={act.isPending}
          >
            Record the explanation
          </Button>
        </>
      );
    else if (cur === "REVIEW" && r.can.prepare)
      action = (
        <>
          {noteField(
            "Review note (optional)",
            "The reviewer must not be the preparer.",
          )}
          <Button
            onClick={() =>
              act.mutate({ path: "review", body: { note: note || null } })
            }
            loading={act.isPending}
          >
            Mark reviewed
          </Button>
        </>
      );
    else if (cur === "PACKAGE" && r.can.prepare)
      action = (
        <Button
          onClick={() => act.mutate({ path: "package" })}
          loading={act.isPending}
        >
          {r.packageStale
            ? "Prepare the package again"
            : "Prepare the filing package"}
        </Button>
      );
    else if (cur === "AUTHORISED" && r.can.authorise)
      action = (
        <>
          {noteField(
            "Note (optional)",
            "Authorises a person to file this return on the portal.",
          )}
          <Button
            onClick={() =>
              act.mutate({ path: "authorise", body: { note: note || null } })
            }
            loading={act.isPending}
          >
            Authorise submission
          </Button>
        </>
      );
    else if (cur === "AUTHORISED")
      action = (
        <p className="text-sm text-fg-muted">
          Waiting for an owner or admin to authorise submission.
        </p>
      );
    else if (cur === "CONFIRMED" && r.can.prepare)
      action = (
        <div className="grid gap-3 md:grid-cols-[1fr_1.5fr_auto] md:items-end">
          <Field label="Filed on">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={filedOn}
                onChange={(e) => setFiledOn(e.target.value)}
              />
            )}
          </Field>
          <Field label="Acknowledgement number">
            {(p) => (
              <Input
                {...p}
                value={reference}
                maxLength={100}
                onChange={(e) => setReference(e.target.value)}
              />
            )}
          </Field>
          <Button
            onClick={() =>
              act.mutate({ path: "confirm", body: { filedOn, reference } })
            }
            disabled={!filedOn || reference.trim().length < 3}
            loading={act.isPending}
          >
            Store the confirmation
          </Button>
        </div>
      );
  }
  return (
    <>
      <PageHeader
        title={
          r ? `${r.obligation.name}: ${r.obligation.periodLabel}` : "Filing run"
        }
        description={
          r
            ? `Due ${date(r.obligation.dueDate)}. ${r.obligation.source}`
            : undefined
        }
        actions={
          <Link
            className="text-sm text-accent hover:underline"
            href={`/orgs/${orgId}/tax/filing-runs`}
          >
            All filing runs
          </Link>
        }
      />
      <ErrorAlert
        title="Could not load the filing run"
        error={q.error as Error | null}
      />
      <ErrorAlert title="Could not do that" error={act.error as Error | null} />
      {r ? (
        <>
          <Card className="mb-4">
            <CardHeader
              title="Steps"
              description="The return stands at the first step that needs someone. Each sign-off is kept with who and when."
            />
            <ol
              className="grid gap-2 p-4 pt-0 md:grid-cols-2"
              aria-label="Filing steps"
            >
              {r.steps.map((s) => (
                <li
                  key={s.step}
                  className={`rounded-md border p-3 text-sm ${s.step === cur ? "border-accent" : "border-border"}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{s.label}</span>
                    <Badge tone={TONE[s.state]}>{STATE[s.state]}</Badge>
                  </div>
                  <p className="mt-1 text-fg-muted">{s.detail}</p>
                </li>
              ))}
            </ol>
          </Card>
          {action ? (
            <Card className="mb-4">
              <CardHeader
                title="Next step"
                description={
                  cur
                    ? r.steps.find((s) => s.step === cur)?.label
                    : "Start the run to work through the steps."
                }
              />
              <div className="flex flex-col gap-3 p-4 pt-0">{action}</div>
            </Card>
          ) : null}
          {r.reconciliation ? (
            <Card className="mb-4">
              <CardHeader
                title="Exceptions"
                description={`From the ${r.reconciliation.source}, worked out now from the books.`}
              />
              {r.reconciliation.exceptions.length ? (
                <ul className="divide-y divide-border" aria-label="Exceptions">
                  {r.reconciliation.exceptions.map((e, i) => (
                    <li key={i} className="flex items-start gap-2 p-3 text-sm">
                      <Badge tone={SEVERITY[e.severity]}>
                        {e.severity === "HIGH"
                          ? "High"
                          : e.severity === "MEDIUM"
                            ? "Medium"
                            : "Low"}
                      </Badge>
                      <span>{e.message}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="p-4 pt-0 text-sm text-fg-muted">None.</p>
              )}
            </Card>
          ) : null}
          {r.run?.package ? (
            <Card>
              <CardHeader
                title="Filing package"
                description={`Prepared by ${r.run.package.by} on ${date(r.run.package.at.slice(0, 10))}. Kept as it stood.`}
              />
              <pre
                className="max-h-80 overflow-auto whitespace-pre-wrap p-4 pt-0 text-xs"
                aria-label="Package contents"
              >
                {JSON.stringify(r.run.package.contents, null, 2)}
              </pre>
            </Card>
          ) : null}
        </>
      ) : null}
    </>
  );
}
