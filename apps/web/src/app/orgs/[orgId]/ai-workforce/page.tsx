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
  Input,
  Select,
  Table,
  Td,
  Textarea,
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import {
  STATUS_TONE,
  type TaskDetail,
  type TaskSummary,
  type WorkforceAgent,
  type WorkforceOverview,
} from "@/lib/agent-workforce";
import { date } from "@/lib/format";
import { useOrg } from "@/lib/org";

const todayPlus = (days: number) =>
  new Date(Date.now() + 5.5 * 3_600_000 + days * 86_400_000)
    .toISOString()
    .slice(0, 10);

/** Governance → AI workforce (AGENT-002..051, AGENT-055..059): specialist agents, their tasks, levels and authorisations. */
export default function AiWorkforcePage() {
  const { org, orgId } = useOrg();
  const router = useRouter();
  const qc = useQueryClient();
  const base = `/v1/orgs/${orgId}/agent-workforce`;
  const overview = useQuery({
    queryKey: ["agent-workforce", orgId],
    queryFn: () => api<WorkforceOverview>(base),
  });
  const tasks = useQuery({
    queryKey: ["agent-workforce-tasks", orgId],
    queryFn: () => api<{ tasks: TaskSummary[] }>(`${base}/tasks?limit=50`),
    // Tasks change in the background: never show a cached list when coming back to the page.
    refetchOnMount: "always",
    refetchInterval: (s) =>
      s.state.data?.tasks.some((t) =>
        ["WAITING", "QUEUED", "RUNNING", "RETRYING"].includes(t.status),
      )
        ? 2000
        : false,
  });
  const [request, setRequest] = useState("");
  const [agent, setAgent] = useState("");
  const [dependsOn, setDependsOn] = useState("");
  const create = useMutation({
    mutationFn: () =>
      api<TaskDetail>(`${base}/tasks`, {
        method: "POST",
        body: {
          request: request.trim() || null,
          agent: agent || null,
          dependsOn: dependsOn ? [dependsOn] : [],
        },
      }),
    onSuccess: (t) => {
      void qc.invalidateQueries({ queryKey: ["agent-workforce-tasks", orgId] });
      router.push(`/orgs/${orgId}/ai-workforce/${t.id}`);
    },
  });
  const [editing, setEditing] = useState<WorkforceAgent | null>(null);
  const [authorising, setAuthorising] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  if (!org) return null;
  const v = overview.data;
  const usable = v?.agents.filter((a) => a.canUse && a.enabled) ?? [];
  const open =
    tasks.data?.tasks.filter((t) =>
      ["WAITING", "QUEUED", "RUNNING", "RETRYING"].includes(t.status),
    ) ?? [];
  return (
    <>
      <PageHeader
        title="AI workforce"
        description="Specialist agents that read your books through Talk2Tax's own checks and report what needs attention, with the records behind each finding. Give one a task in your own words and it goes to the right agent. What an agent may do on its own depends on its level; anything that moves money, posts to the books or writes to a customer or vendor always waits for a person."
      />
      <ErrorAlert
        title="Could not load the AI workforce"
        error={overview.error ?? tasks.error}
      />
      {v ? (
        <div className="grid gap-4 sm:grid-cols-4">
          <Card className="p-4">
            <p className="text-sm text-fg-muted">Waiting to run</p>
            <p className="mt-1 text-2xl font-semibold">{v.counts.waiting}</p>
          </Card>
          <Card className="p-4">
            <p className="text-sm text-fg-muted">Running</p>
            <p className="mt-1 text-2xl font-semibold">{v.counts.running}</p>
          </Card>
          <Card className="p-4">
            <p className="text-sm text-fg-muted">Waiting for your approval</p>
            <p className="mt-1 text-2xl font-semibold">
              {v.counts.awaitingApproval}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-sm text-fg-muted">Handed to a person</p>
            <p className="mt-1 text-2xl font-semibold text-negative">
              {v.counts.escalated}
            </p>
          </Card>
        </div>
      ) : null}

      <Card className="mt-6" role="region" aria-label="Give an agent a task">
        <CardHeader
          title="Give an agent a task"
          description="Say what you want checked, or pick the agent yourself. It runs in the background as you, so it sees only what you may see."
        />
        <form
          className="grid gap-4 p-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          {create.error ? (
            <div className="sm:col-span-2">
              <Alert title="Could not create the task">
                {create.error.message}
              </Alert>
            </div>
          ) : null}
          <div className="sm:col-span-2">
            <Field label="What should be checked?">
              {(p) => (
                <Textarea
                  {...p}
                  rows={2}
                  maxLength={1000}
                  placeholder="For example: which overdue customers should we call first?"
                  value={request}
                  onChange={(e) => setRequest(e.target.value)}
                />
              )}
            </Field>
          </div>
          <Field label="Agent">
            {(p) => (
              <Select
                {...p}
                value={agent}
                onChange={(e) => setAgent(e.target.value)}
              >
                <option value="">Choose from what I wrote</option>
                {usable.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Wait for another task first">
            {(p) => (
              <Select
                {...p}
                value={dependsOn}
                onChange={(e) => setDependsOn(e.target.value)}
              >
                <option value="">No, run it now</option>
                {open.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.reference} {t.title}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <div className="flex justify-end sm:col-span-2">
            <Button
              type="submit"
              loading={create.isPending}
              disabled={!agent && request.trim().length < 3}
            >
              Give it the task
            </Button>
          </div>
        </form>
      </Card>

      <Card className="mt-6" role="region" aria-label="Agent tasks">
        <CardHeader
          title="Agent tasks"
          description="Newest first. Open one for its findings, what the agent proposes and everything that happened to it."
        />
        {tasks.data?.tasks.length ? (
          <Table>
            <thead>
              <Tr>
                <Th>Task</Th>
                <Th>Agent</Th>
                <Th>Status</Th>
                <Th numeric>Findings</Th>
                <Th>Asked by</Th>
              </Tr>
            </thead>
            <tbody>
              {tasks.data.tasks.map((t) => (
                <Tr key={t.id}>
                  <Td>
                    <Link
                      className="font-medium underline"
                      href={`/orgs/${orgId}/ai-workforce/${t.id}`}
                    >
                      {t.reference}
                    </Link>{" "}
                    {t.title}
                    {t.awaitingApproval ? (
                      <span className="block text-xs text-warning">
                        {t.awaitingApproval} waiting for approval
                      </span>
                    ) : null}
                  </Td>
                  <Td>{t.agentName}</Td>
                  <Td>
                    <Badge tone={STATUS_TONE[t.status]}>{t.statusLabel}</Badge>
                  </Td>
                  <Td numeric>
                    {t.findings}
                    {t.severity.HIGH ? (
                      <span className="block text-xs text-negative">
                        {t.severity.HIGH} high
                      </span>
                    ) : null}
                  </Td>
                  <Td>
                    {t.requestedBy}
                    <span className="block text-xs text-fg-muted">
                      {date(t.createdAt.slice(0, 10))}
                    </span>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState title="No tasks yet">
            Give an agent a task above.
          </EmptyState>
        )}
      </Card>

      {v ? (
        <Card className="mt-6" role="region" aria-label="Agents and levels">
          <CardHeader
            title="Agents and levels"
            description="Level 1 drafts recommendations for a person to approve. Level 3 also carries out low-risk actions, such as creating a follow-up task, on its own. Level 4 also carries out medium-risk actions an owner or admin authorised below, within their limits. High-risk actions always wait for a person."
          />
          <Table>
            <thead>
              <Tr>
                <Th>Agent</Th>
                <Th>Looks at</Th>
                <Th>Level</Th>
                <Th>
                  <span className="sr-only">Actions</span>
                </Th>
              </Tr>
            </thead>
            <tbody>
              {v.agents.map((a) => (
                <Tr key={a.id}>
                  <Td>
                    <span className="font-medium">{a.name}</span>
                    <span className="block text-xs text-fg-muted">
                      {a.section}
                    </span>
                  </Td>
                  <Td className="max-w-xl text-sm">
                    {a.does}{" "}
                    <Link
                      className="underline"
                      href={`/orgs/${orgId}${a.link}`}
                    >
                      Open its checks
                    </Link>
                  </Td>
                  <Td>
                    {a.enabled ? (
                      <Badge tone="neutral">Level {a.level}</Badge>
                    ) : (
                      <Badge tone="warning">Off</Badge>
                    )}
                    <span className="block text-xs text-fg-muted">
                      {a.levelLabel}
                    </span>
                  </Td>
                  <Td>
                    {v.can.manage ? (
                      <Button
                        variant="ghost"
                        onClick={() => setEditing(a)}
                        aria-label={`Change ${a.name}`}
                      >
                        Change
                      </Button>
                    ) : null}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : null}

      {v ? (
        <Card className="mt-6" role="region" aria-label="Authorisations">
          <CardHeader
            title="Authorisations"
            description="For level 4 agents: a specific medium-risk action the agent may carry out on its own, at most so many a day and up to an amount, until a date at most 90 days away. It acts on behalf of the person who authorised it. High-risk actions cannot be authorised."
            actions={
              v.can.manage ? (
                <Button onClick={() => setAuthorising(true)}>
                  Authorise an action
                </Button>
              ) : null
            }
          />
          {v.authorisations.length ? (
            <Table>
              <thead>
                <Tr>
                  <Th>Agent and action</Th>
                  <Th>Limits</Th>
                  <Th>Given by</Th>
                  <Th>
                    <span className="sr-only">Actions</span>
                  </Th>
                </Tr>
              </thead>
              <tbody>
                {v.authorisations.map((a) => (
                  <Tr key={a.id}>
                    <Td>
                      <span className="font-medium">{a.agentName}</span>
                      <span className="block text-sm">{a.kindLabel}</span>
                      <span className="block text-xs text-fg-muted">
                        {a.note}
                      </span>
                    </Td>
                    <Td className="text-sm">
                      At most {a.maxPerDay} a day
                      {a.maxAmount ? `, up to ${a.maxAmount}` : ""}, until{" "}
                      {date(a.expiresOn)}
                    </Td>
                    <Td className="text-sm">
                      {a.grantedBy}
                      {a.revokedBy ? (
                        <span className="block text-xs text-fg-muted">
                          Revoked by {a.revokedBy}
                        </span>
                      ) : null}
                    </Td>
                    <Td>
                      {a.inForce ? (
                        <Badge tone="positive">In force</Badge>
                      ) : (
                        <Badge tone="neutral">
                          {a.revokedAt ? "Revoked" : "Expired"}
                        </Badge>
                      )}
                      {a.inForce && v.can.manage ? (
                        <Button
                          variant="ghost"
                          onClick={() => setRevoking(a.id)}
                        >
                          Revoke
                        </Button>
                      ) : null}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <EmptyState title="No authorisations">
              Level 4 agents leave medium-risk actions for a person until one is
              authorised here.
            </EmptyState>
          )}
        </Card>
      ) : null}

      {editing ? (
        <LevelDialog
          base={base}
          agent={editing}
          onClose={() => setEditing(null)}
          onDone={(o) => {
            qc.setQueryData(["agent-workforce", orgId], o);
            setEditing(null);
          }}
        />
      ) : null}
      {authorising && v ? (
        <AuthoriseDialog
          base={base}
          agents={v.agents}
          onClose={() => setAuthorising(false)}
          onDone={(o) => {
            qc.setQueryData(["agent-workforce", orgId], o);
            setAuthorising(false);
          }}
        />
      ) : null}
      {revoking ? (
        <RevokeDialog
          base={base}
          id={revoking}
          onClose={() => setRevoking(null)}
          onDone={(o) => {
            qc.setQueryData(["agent-workforce", orgId], o);
            setRevoking(null);
          }}
        />
      ) : null}
    </>
  );
}

function LevelDialog({
  base,
  agent,
  onClose,
  onDone,
}: {
  base: string;
  agent: WorkforceAgent;
  onClose: () => void;
  onDone: (o: WorkforceOverview) => void;
}) {
  const [enabled, setEnabled] = useState(agent.enabled);
  const [level, setLevel] = useState<1 | 3 | 4>(agent.level);
  const save = useMutation({
    mutationFn: () =>
      api<WorkforceOverview>(`${base}/agents/${agent.id}`, {
        method: "PUT",
        body: { enabled, level },
      }),
    onSuccess: onDone,
  });
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Change the ${agent.name.toLowerCase()}`}
      description="Turning it off stops new tasks; tasks already waiting are handed to a person when they come to run."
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
        <Field label="On or off">
          {(p) => (
            <Select
              {...p}
              value={enabled ? "on" : "off"}
              onChange={(e) => setEnabled(e.target.value === "on")}
            >
              <option value="on">On</option>
              <option value="off">Off</option>
            </Select>
          )}
        </Field>
        <Field label="Level">
          {(p) => (
            <Select
              {...p}
              value={String(level)}
              onChange={(e) => setLevel(Number(e.target.value) as 1 | 3 | 4)}
            >
              <option value="1">1: Draft recommendations</option>
              <option value="3">3: Execute approved low-risk workflows</option>
              <option value="4">
                4: Execute authorised actions within strict limits
              </option>
            </Select>
          )}
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={save.isPending}>
            Save
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function AuthoriseDialog({
  base,
  agents,
  onClose,
  onDone,
}: {
  base: string;
  agents: WorkforceAgent[];
  onClose: () => void;
  onDone: (o: WorkforceOverview) => void;
}) {
  const [agent, setAgent] = useState(
    agents.find((a) => a.id === "EXPENSE_AUDIT")?.id ?? agents[0]!.id,
  );
  const [maxPerDay, setMaxPerDay] = useState("5");
  const [maxAmount, setMaxAmount] = useState("");
  const [expiresOn, setExpiresOn] = useState(todayPlus(30));
  const [note, setNote] = useState("");
  const save = useMutation({
    mutationFn: () =>
      api<WorkforceOverview>(`${base}/authorisations`, {
        method: "POST",
        body: {
          agent,
          kind: "RECEIPT_REQUEST",
          maxPerDay: Number.parseInt(maxPerDay, 10),
          maxAmount: maxAmount.trim() || null,
          expiresOn,
          note,
        },
      }),
    onSuccess: onDone,
  });
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Authorise an action"
      description="The agent asks claimants for missing receipts on its own, on your behalf, within these limits. It still needs to be at level 4."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        {save.error ? (
          <Alert title="Could not authorise">{save.error.message}</Alert>
        ) : null}
        <Field label="Agent">
          {(p) => (
            <Select
              {...p}
              value={agent}
              onChange={(e) => setAgent(e.target.value)}
            >
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="At most this many a day">
          {(p) => (
            <Input
              {...p}
              inputMode="numeric"
              value={maxPerDay}
              onChange={(e) =>
                setMaxPerDay(e.target.value.replace(/\D/g, "").slice(0, 3))
              }
              required
            />
          )}
        </Field>
        <Field label="Only for claims up to (optional)">
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              value={maxAmount}
              onChange={(e) =>
                setMaxAmount(e.target.value.replace(/[^\d.]/g, "").slice(0, 16))
              }
            />
          )}
        </Field>
        <Field label="Until">
          {(p) => (
            <Input
              {...p}
              type="date"
              value={expiresOn}
              onChange={(e) => setExpiresOn(e.target.value)}
              required
            />
          )}
        </Field>
        <Field label="What it is for">
          {(p) => (
            <Textarea
              {...p}
              rows={2}
              minLength={3}
              maxLength={500}
              required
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
            Authorise
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function RevokeDialog({
  base,
  id,
  onClose,
  onDone,
}: {
  base: string;
  id: string;
  onClose: () => void;
  onDone: (o: WorkforceOverview) => void;
}) {
  const [reason, setReason] = useState("");
  const save = useMutation({
    mutationFn: () =>
      api<WorkforceOverview>(`${base}/authorisations/${id}/revoke`, {
        method: "POST",
        body: { reason },
      }),
    onSuccess: onDone,
  });
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Revoke the authorisation"
      description="The agent stops at once; its proposals wait for a person again."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        {save.error ? (
          <Alert title="Could not revoke">{save.error.message}</Alert>
        ) : null}
        <Field label="Reason">
          {(p) => (
            <Textarea
              {...p}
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
            Cancel
          </Button>
          <Button type="submit" loading={save.isPending}>
            Revoke
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
