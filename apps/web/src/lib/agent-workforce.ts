/** Types for the AI workforce pages (AGENT-002..051, AGENT-055..059). */
export type TaskStatus =
  | "WAITING"
  | "QUEUED"
  | "RUNNING"
  | "RETRYING"
  | "DONE"
  | "ESCALATED"
  | "CANCELLED";
export type Severity = "HIGH" | "MEDIUM" | "LOW";

export interface WorkforceAgent {
  id: string;
  name: string;
  section: string;
  does: string;
  link: string;
  permission: string;
  enabled: boolean;
  level: 1 | 3 | 4;
  levelLabel: string;
  canUse: boolean;
}

export interface WorkforceAuthorisation {
  id: string;
  agent: string;
  agentName: string;
  kind: string;
  kindLabel: string;
  maxPerDay: number;
  maxAmount: string | null;
  expiresOn: string;
  note: string;
  grantedBy: string;
  grantedAt: string;
  revokedBy: string | null;
  revokedAt: string | null;
  inForce: boolean;
}

export interface WorkforceCounts {
  waiting: number;
  running: number;
  escalated: number;
  awaitingApproval: number;
}

export interface WorkforceOverview {
  levels: { level: number; label: string }[];
  actions: {
    kind: string;
    label: string;
    risk: "LOW" | "MEDIUM" | "HIGH";
    riskLabel: string;
    permission: string | null;
  }[];
  agents: WorkforceAgent[];
  authorisations: WorkforceAuthorisation[];
  counts: WorkforceCounts;
  can: { manage: boolean };
}

export interface TaskSummary {
  id: string;
  number: number;
  reference: string;
  agent: string;
  agentName: string;
  title: string;
  status: TaskStatus;
  statusLabel: string;
  assignedBy: "MEMBER" | "ROUTER";
  requestedBy: string;
  attempts: number;
  maxAttempts: number;
  findings: number;
  severity: Record<Severity, number>;
  createdAt: string;
  finishedAt: string | null;
  awaitingApproval?: number;
}

export interface TaskProposal {
  id: string;
  findingKey: string;
  kind: string;
  kindLabel: string;
  risk: "LOW" | "MEDIUM" | "HIGH";
  riskLabel: string;
  title: string;
  link: string | null;
  amount: string | null;
  status: "PENDING" | "EXECUTED" | "REJECTED" | "CONFLICT" | "FAILED";
  gate: { decision: "EXECUTE" | "NEEDS_APPROVAL"; rule: string; level: number };
  permission: string;
  decidedBy: string | null;
  decidedAt: string | null;
  note: string | null;
  outcome: { kind: string; id: string | null; message: string } | null;
  canDecide: boolean;
}

export interface TaskDetail extends TaskSummary {
  request: string | null;
  routedTopics: string[];
  resources: string[];
  dependsOn: {
    id: string;
    reference: string;
    title: string;
    status: TaskStatus;
    statusLabel: string;
  }[];
  nextAttemptAt: string | null;
  lastError: { code: string; message: string } | null;
  escalation: { reason: string; humanTaskId: string | null; at: string } | null;
  result: {
    summary: string;
    figures: { label: string; value: string }[];
    sources: string[];
    skipped: string[];
    findings: {
      key: string;
      severity: Severity;
      severityLabel: string;
      title: string;
      detail: string;
      amount: string | null;
      link: string | null;
    }[];
  } | null;
  proposals: TaskProposal[];
  history: {
    id: string;
    type: string;
    message: string;
    by: string;
    at: string;
  }[];
  can: { cancel: boolean };
}

export const STATUS_TONE: Record<
  TaskStatus,
  "neutral" | "warning" | "positive" | "negative"
> = {
  WAITING: "neutral",
  QUEUED: "neutral",
  RUNNING: "warning",
  RETRYING: "warning",
  DONE: "positive",
  ESCALATED: "negative",
  CANCELLED: "neutral",
};

export const SEVERITY_TONE: Record<
  Severity,
  "negative" | "warning" | "neutral"
> = { HIGH: "negative", MEDIUM: "warning", LOW: "neutral" };
export const RISK_TONE = {
  LOW: "neutral",
  MEDIUM: "warning",
  HIGH: "negative",
} as const;

export const PROPOSAL_STATUS_LABEL: Record<TaskProposal["status"], string> = {
  PENDING: "Waiting for a person",
  EXECUTED: "Done",
  REJECTED: "Rejected",
  CONFLICT: "Already covered",
  FAILED: "Could not be done",
};

/** Whether a task may still change, so its page keeps looking. */
export function taskLive(s: TaskStatus): boolean {
  return (
    s === "WAITING" || s === "QUEUED" || s === "RUNNING" || s === "RETRYING"
  );
}
