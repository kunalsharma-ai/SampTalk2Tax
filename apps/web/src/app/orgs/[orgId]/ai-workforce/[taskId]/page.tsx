"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Dialog,
  EmptyState,
  Field,
  Table,
  Td,
  Textarea,
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import {
  PROPOSAL_STATUS_LABEL,
  RISK_TONE,
  SEVERITY_TONE,
  STATUS_TONE,
  taskLive,
  type TaskDetail,
  type TaskProposal,
} from "@/lib/agent-workforce";
import { dateTime } from "@/lib/collections";
import { useOrg } from "@/lib/org";

/** One AI workforce task: its findings, proposals waiting for a person and full history (AGENT-046, AGENT-047, AGENT-050, AGENT-051). */
export default function AgentTaskPage() {
  const { org, orgId } = useOrg();
  const { taskId } = useParams<{ taskId: string }>();
  const qc = useQueryClient();
  const base = `/v1/orgs/${orgId}/agent-workforce`;
  const key = ["agent-task", orgId, taskId];
  const q = useQuery({
    queryKey: key,
    queryFn: () => api<TaskDetail>(`${base}/tasks/${taskId}`),
    refetchInterval: (s) =>
      s.state.data && taskLive(s.state.data.status) ? 1500 : false,
  });
  const [deciding, setDeciding] = useState<{
    p: TaskProposal;
    decision: "APPROVE" | "REJECT";
  } | null>(null);
  const [cancelling, setCancelling] = useState(false);
  if (!org) return null;
  const t = q.data;
  const set = (v: TaskDetail) => {
    qc.setQueryData(key, v);
    void qc.invalidateQueries({ queryKey: ["agent-workforce", orgId] });
    void qc.invalidateQueries({ queryKey: ["agent-workforce-tasks", orgId] });
  };
  return (
    <>
      <PageHeader
        title={t ? `${t.reference} ${t.title}` : "Agent task"}
        description={
          t
            ? `${t.agentName}, asked by ${t.requestedBy}${t.assignedBy === "ROUTER" ? ` and routed there because the request mentions ${t.routedTopics.map((x) => `"${x}"`).join(", ")}` : ""}.`
            : undefined
        }
        actions={
          <div className="flex gap-2">
            <Link
              className="text-sm underline"
              href={`/orgs/${orgId}/ai-workforce`}
            >
              All tasks
            </Link>
            {t?.can.cancel ? (
              <Button variant="ghost" onClick={() => setCancelling(true)}>
                Cancel task
              </Button>
            ) : null}
          </div>
        }
      />
      <ErrorAlert title="Could not load the task" error={q.error} />
      {t ? (
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={STATUS_TONE[t.status]}>{t.statusLabel}</Badge>
          <span className="text-sm text-fg-muted">
            Attempt {t.attempts} of {t.maxAttempts}
          </span>
          {t.dependsOn.length ? (
            <span className="text-sm">
              Waits on{" "}
              {t.dependsOn.map((d, i) => (
                <span key={d.id}>
                  {i ? ", " : ""}
                  <Link
                    className="underline"
                    href={`/orgs/${orgId}/ai-workforce/${d.id}`}
                  >
                    {d.reference}
                  </Link>{" "}
                  ({d.statusLabel.toLowerCase()})
                </span>
              ))}
            </span>
          ) : null}
        </div>
      ) : null}
      {t?.escalation ? (
        <div className="mt-4">
          <Alert title="Handed to a person">
            {t.escalation.reason}. Owners and admins have a task for it.
          </Alert>
        </div>
      ) : t?.status === "RETRYING" && t.lastError ? (
        <div className="mt-4">
          <Alert tone="warning" title="Will try again">
            {t.lastError.message}. Next try{" "}
            {t.nextAttemptAt ? dateTime(t.nextAttemptAt) : "soon"}.
          </Alert>
        </div>
      ) : null}

      {t?.result ? (
        <Card className="mt-6" role="region" aria-label="What the agent found">
          <CardHeader
            title="What the agent found"
            description={`${t.result.summary} Read from: ${t.result.sources.join("; ")}.`}
          />
          <dl className="grid gap-3 p-4 sm:grid-cols-4">
            {t.result.figures.map((f) => (
              <div key={f.label}>
                <dt className="text-sm text-fg-muted">{f.label}</dt>
                <dd className="text-lg font-semibold">{f.value}</dd>
              </div>
            ))}
          </dl>
          {t.result.skipped.length ? (
            <div className="px-4 pb-4">
              <Alert tone="warning" title="Not checked">
                {t.result.skipped.join(". ")}.
              </Alert>
            </div>
          ) : null}
          {t.result.findings.length ? (
            <Table>
              <thead>
                <Tr>
                  <Th>Finding</Th>
                  <Th numeric>Amount</Th>
                </Tr>
              </thead>
              <tbody>
                {t.result.findings.map((f) => (
                  <Tr key={f.key}>
                    <Td>
                      <Badge tone={SEVERITY_TONE[f.severity]}>
                        {f.severityLabel}
                      </Badge>{" "}
                      <span className="font-medium">{f.title}</span>
                      <span className="block max-w-3xl text-sm text-fg-muted">
                        {f.detail}
                      </span>
                      {f.link ? (
                        <Link
                          className="text-sm underline"
                          href={`/orgs/${orgId}${f.link}`}
                        >
                          Open the record
                        </Link>
                      ) : null}
                    </Td>
                    <Td numeric>{f.amount ?? ""}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <EmptyState title="Nothing found">
              The checks this agent reads found nothing that needs attention.
            </EmptyState>
          )}
        </Card>
      ) : null}

      {t?.proposals.length ? (
        <Card
          className="mt-6"
          role="region"
          aria-label="What the agent proposes"
        >
          <CardHeader
            title="What the agent proposes"
            description="Each proposal says why it ran on its own or waits for a person. Approving a high-risk one gives you a task to do it yourself: the agent never moves money, posts or writes to a customer or vendor."
          />
          <Table>
            <thead>
              <Tr>
                <Th>Proposal</Th>
                <Th>Status</Th>
                <Th>
                  <span className="sr-only">Actions</span>
                </Th>
              </Tr>
            </thead>
            <tbody>
              {t.proposals.map((p) => (
                <Tr key={p.id}>
                  <Td>
                    <Badge tone={RISK_TONE[p.risk]}>{p.riskLabel}</Badge>{" "}
                    <span className="text-xs text-fg-muted">{p.kindLabel}</span>
                    <span className="block font-medium">{p.title}</span>
                    <span className="block text-xs text-fg-muted">
                      {p.gate.rule}
                    </span>
                  </Td>
                  <Td className="text-sm">
                    {PROPOSAL_STATUS_LABEL[p.status]}
                    {p.decidedBy ? (
                      <span className="block text-xs text-fg-muted">
                        {p.decidedBy}
                        {p.decidedAt ? `, ${dateTime(p.decidedAt)}` : ""}
                      </span>
                    ) : null}
                    {p.outcome ? (
                      <span className="block text-xs">{p.outcome.message}</span>
                    ) : null}
                    {p.note ? (
                      <span className="block text-xs text-fg-muted">
                        {p.note}
                      </span>
                    ) : null}
                  </Td>
                  <Td>
                    {p.canDecide ? (
                      <div className="flex gap-2">
                        <Button
                          onClick={() =>
                            setDeciding({ p, decision: "APPROVE" })
                          }
                          aria-label={`Approve: ${p.title}`}
                        >
                          Approve
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() => setDeciding({ p, decision: "REJECT" })}
                          aria-label={`Reject: ${p.title}`}
                        >
                          Reject
                        </Button>
                      </div>
                    ) : null}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : null}

      {t ? (
        <Card className="mt-6" role="region" aria-label="Task history">
          <CardHeader
            title="Task history"
            description="Everything that happened to the task, with the rule behind each decision. Kept as recorded."
          />
          <ol className="flex flex-col gap-2 p-4">
            {t.history.map((h) => (
              <li key={h.id} className="text-sm">
                <span className="text-fg-muted">{dateTime(h.at)}</span>{" "}
                <span className="font-medium">{h.by}</span>: {h.message}
              </li>
            ))}
          </ol>
        </Card>
      ) : null}

      {deciding ? (
        <DecideDialog
          base={base}
          p={deciding.p}
          decision={deciding.decision}
          onClose={() => setDeciding(null)}
          onDone={(v) => {
            set(v);
            setDeciding(null);
          }}
        />
      ) : null}
      {cancelling ? (
        <CancelDialog
          base={base}
          id={taskId}
          onClose={() => setCancelling(false)}
          onDone={(v) => {
            set(v);
            setCancelling(false);
          }}
        />
      ) : null}
    </>
  );
}

function DecideDialog({
  base,
  p,
  decision,
  onClose,
  onDone,
}: {
  base: string;
  p: TaskProposal;
  decision: "APPROVE" | "REJECT";
  onClose: () => void;
  onDone: (v: TaskDetail) => void;
}) {
  const [note, setNote] = useState("");
  const save = useMutation({
    mutationFn: () =>
      api<TaskDetail>(`${base}/proposals/${p.id}/decide`, {
        method: "POST",
        body: { decision, note: note.trim() || null },
      }),
    onSuccess: onDone,
  });
  const approve = decision === "APPROVE";
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={approve ? "Approve the proposal" : "Reject the proposal"}
      description={
        approve
          ? p.risk === "HIGH"
            ? `${p.title}. You get a task to do it yourself.`
            : `${p.title}. It is carried out now, as you.`
          : `${p.title}. Say why, for the record.`
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        {save.error ? (
          <Alert title="Could not save">{save.error.message}</Alert>
        ) : null}
        <Field label={approve ? "Note (optional)" : "Reason"}>
          {(f) => (
            <Textarea
              {...f}
              rows={2}
              maxLength={500}
              required={!approve}
              minLength={approve ? undefined : 3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          )}
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={save.isPending}>
            {approve ? "Approve" : "Reject"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function CancelDialog({
  base,
  id,
  onClose,
  onDone,
}: {
  base: string;
  id: string;
  onClose: () => void;
  onDone: (v: TaskDetail) => void;
}) {
  const [reason, setReason] = useState("");
  const save = useMutation({
    mutationFn: () =>
      api<TaskDetail>(`${base}/tasks/${id}/cancel`, {
        method: "POST",
        body: { reason },
      }),
    onSuccess: onDone,
  });
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Cancel the task"
      description="Tasks waiting on it are handed to a person."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        {save.error ? (
          <Alert title="Could not cancel">{save.error.message}</Alert>
        ) : null}
        <Field label="Reason">
          {(f) => (
            <Textarea
              {...f}
              rows={2}
              minLength={3}
              maxLength={500}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          )}
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Keep it
          </Button>
          <Button type="submit" loading={save.isPending}>
            Cancel task
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
