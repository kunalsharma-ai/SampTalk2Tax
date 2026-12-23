"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
} from "@talk2tax/ui";
import { useState } from "react";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import {
  SEVERITY_LABEL,
  SEVERITY_TONE,
  type RunControls,
} from "@/lib/payroll-controls";

type ApproveBody = { note: string };

/** Checks on a pay run against the month before (PAY-027, PAY-031, PAY-032) and its approval (PAY-019). */
export function RunControlsCard({
  orgId,
  runId,
  canApprove,
}: {
  orgId: string;
  runId: string;
  canApprove: boolean;
}) {
  const qc = useQueryClient();
  const key = ["pay-run-controls", orgId, runId];
  const q = useQuery({
    queryKey: key,
    queryFn: () =>
      api<RunControls>(`/v1/orgs/${orgId}/payroll/runs/${runId}/controls`),
  });
  const [note, setNote] = useState("");
  const approve = useMutation({
    mutationFn: (body: ApproveBody) =>
      api<RunControls>(`/v1/orgs/${orgId}/payroll/runs/${runId}/approve`, {
        method: "POST",
        body,
      }),
    onSuccess: (c) => {
      qc.setQueryData(key, c);
      setNote("");
    },
  });
  const c = q.data;
  if (!c)
    return q.error ? (
      <Alert title="Could not load the checks">{q.error.message}</Alert>
    ) : null;
  const a = c.approval;
  return (
    <Card>
      <CardHeader
        title="Checks and approval"
        description={
          c.comparedWith
            ? `Compared with ${c.comparedWith.number} for ${c.comparedWith.period}. Net pay moving by more than ${c.policy.netChangeThresholdPercent}% is flagged.`
            : "No earlier posted pay run to compare with; employee records are still checked."
        }
      />
      <div className="px-5 py-4">
        {c.checks.length ? (
          <ul className="mb-4 flex flex-col gap-2" aria-label="Pay run checks">
            {c.checks.map((x, i) => (
              <li
                key={`${x.code}-${i}`}
                className="flex flex-wrap items-start gap-2 text-sm"
              >
                <Badge tone={SEVERITY_TONE[x.severity]}>
                  {SEVERITY_LABEL[x.severity]}
                </Badge>
                <span className="font-medium">{x.label}</span>
                <span className="text-fg-muted">{x.message}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mb-4 text-sm text-fg-muted">Nothing unusual found.</p>
        )}
        {c.status === "DRAFT" ? (
          <div className="border-t border-border pt-3">
            {a.required ? (
              a.approved ? (
                <Alert tone="positive" title="Approved">
                  These payslips are approved and can be posted.
                </Alert>
              ) : (
                <Alert tone="warning" title="Needs approval">
                  {a.approvals.length
                    ? "The payslips changed after the last approval, so they need approving again."
                    : "Someone who did not prepare or change this pay run must approve it before it is posted."}
                </Alert>
              )
            ) : (
              <p className="text-sm text-fg-muted">
                Approval is optional for this organisation; an approval is still
                recorded.
              </p>
            )}
            {canApprove ? (
              <form
                aria-label="Approve the pay run"
                className="mt-3 flex flex-wrap items-end gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  approve.mutate({ note });
                }}
              >
                <Field label="Approval note">
                  {(x) => (
                    <Input
                      {...x}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="What you checked"
                    />
                  )}
                </Field>
                <Button
                  type="submit"
                  variant="secondary"
                  loading={approve.isPending}
                >
                  Approve payslips
                </Button>
              </form>
            ) : null}
            {approve.error ? (
              <Alert title="Not approved">{approve.error.message}</Alert>
            ) : null}
          </div>
        ) : null}
        {a.approvals.length ? (
          <ul
            className="mt-3 flex flex-col gap-1 text-sm"
            aria-label="Approvals"
          >
            {a.approvals.map((x, i) => (
              <li key={i}>
                {x.approvedBy} approved on {date(x.at.slice(0, 10))}
                {x.note ? `: ${x.note}` : ""}{" "}
                {x.current ? null : (
                  <Badge tone="neutral">Before later changes</Badge>
                )}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Card>
  );
}
