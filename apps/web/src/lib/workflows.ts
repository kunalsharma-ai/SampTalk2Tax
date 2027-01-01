export type FactType = 'money' | 'text' | 'enum' | 'date';
export interface FactDef {
  key: string;
  label: string;
  type: FactType;
  options?: { value: string; label: string }[];
}
export interface TriggerDef {
  key: string;
  label: string;
  description: string;
  kind: 'event' | 'schedule';
  emailsContact: boolean;
  /** Whether the event's record can hold a generated document. */
  attachesDocuments?: boolean;
  facts: FactDef[];
}
export interface TriggerParams {
  frequency?: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  time?: string;
  weekday?: number;
  dayOfMonth?: number;
  days?: number;
}
export interface Catalogue {
  triggers: TriggerDef[];
  schedule: { frequencies: string[]; weekdays: { value: number; label: string }[]; timeZone: string };
  email: { ready: boolean; from: string | null };
  matches?: { value: ConditionMatch; label: string }[];
  operators: Record<FactType, { op: string; label: string }[]>;
  roles: { role: string; label: string }[];
  members: { userId: string; name: string; email: string; role: string }[];
  limits: { conditions: number; actions: number; webhookAttempts: number; retryDelaysSeconds: number[]; parallelTasks?: number; escalationDays?: number };
  webhooksMustBeHttps: boolean;
}

export type ConditionMatch = 'ALL' | 'ANY';
export type Branch = 'THEN' | 'OTHERWISE';

export interface Condition {
  fact: string;
  op: string;
  value?: string | string[];
}
export type AssignTo = { role: string } | { userId: string };
export type EmailTo = { role: string } | { userId: string } | { contact: true };
export interface TaskEscalation {
  afterDays: number;
  to: { role: string };
}
export interface TaskTemplate {
  title: string;
  description?: string;
  assignTo: AssignTo;
  dueInDays: number | null;
}
export type Action =
  | { type: 'CREATE_TASK'; title: string; description?: string; assignTo: AssignTo; dueInDays: number | null; escalate?: TaskEscalation | null }
  | { type: 'PARALLEL_TASKS'; tasks: TaskTemplate[]; then?: TaskTemplate | null }
  | { type: 'GENERATE_DOCUMENT'; fileName: string; title: string; body: string }
  | { type: 'WEBHOOK'; url: string }
  | { type: 'CALL_API'; method: ApiMethod; url: string; headers: { name: string; value: string }[]; body: string | null }
  | { type: 'SEND_EMAIL'; to: EmailTo; subject: string; body: string };
export type ActionType = Action['type'];
export const API_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
export type ApiMethod = (typeof API_METHODS)[number];

export type RunStatus = 'SKIPPED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'TEST';
export type ActionStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'SKIPPED';

export interface WorkflowSummary {
  id: string;
  name: string;
  description: string | null;
  enabled: boolean;
  version: number;
  trigger: string;
  triggerParams: TriggerParams;
  triggerLabel: string;
  triggerKind: 'event' | 'schedule';
  conditions: number;
  match?: ConditionMatch;
  actions: ActionType[];
  otherwise?: ActionType[];
  lastRun: { status: RunStatus; at: string } | null;
  last30Days: { acted: number; skipped: number; failed: number };
}

export interface Attempt {
  at: string;
  status: number | null;
  ok: boolean;
  durationMs: number;
  error: string | null;
  responseSnippet: string | null;
}
export interface Run {
  id: string;
  workflowId: string;
  version: number;
  trigger: string;
  triggerLabel: string;
  status: RunStatus;
  error: string | null;
  eventId: string | null;
  occurrenceKey: string | null;
  link: { path: string; label: string } | null;
  facts: { key: string; label: string; type: FactType; value: string | null; display: string | null }[];
  conditions: { label: string; passed: boolean; actual: string | null }[];
  /** Which actions ran: THEN (the conditions held), OTHERWISE, or null when none did. */
  branch?: Branch | null;
  actions: {
    position: number;
    type: ActionType;
    status: ActionStatus;
    input: {
      url?: string;
      title?: string;
      description?: string | null;
      assigneeLabel?: string;
      dueDate?: string | null;
      to?: string[];
      recipientLabel?: string;
      subject?: string;
      body?: string;
      problem?: string | null;
      testSentTo?: string;
      /** Parallel tasks: the tasks made at once, and the one made once all are done. */
      tasks?: { title: string; assigneeLabel: string; dueDate: string | null }[];
      then?: { title: string; assigneeLabel: string } | null;
      /** A generated document: its file name, the record it goes on, and why it could not be made. */
      fileName?: string;
      attachTo?: string | null;
      /** An API call: the request as sent, with {{secret}} left as written. */
      method?: string;
      headers?: { name: string; value: string }[];
    };
    taskId: string | null;
    attempts: number;
    history: Attempt[];
    nextAttemptAt: string | null;
    error: string | null;
    finishedAt: string | null;
    canRetry: boolean;
  }[];
  testedBy: string | null;
  createdAt: string;
  finishedAt: string | null;
}

export interface Workflow {
  id: string;
  name: string;
  description: string | null;
  enabled: boolean;
  version: number;
  trigger: string;
  triggerParams: TriggerParams;
  triggerLabel: string;
  triggerKind: 'event' | 'schedule';
  nextOccurrence: string | null;
  activatedAt: string | null;
  conditions: Condition[];
  match?: ConditionMatch;
  actions: Action[];
  otherwise?: Action[];
  signingSecret: string;
  /** The API secret used by API calls, shown by its last four characters only. */
  apiSecret: { hint: string; updatedAt: string } | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  versions: { version: number; trigger: string; triggerLabel: string; note: string | null; createdBy: string | null; createdAt: string }[];
  recentRuns: Run[];
}

export const RUN_STATUS: Record<RunStatus, { label: string; tone: 'neutral' | 'accent' | 'positive' | 'warning' | 'negative' | 'violet' }> = {
  SUCCEEDED: { label: 'Done', tone: 'positive' },
  RUNNING: { label: 'Sending', tone: 'accent' },
  FAILED: { label: 'Failed', tone: 'negative' },
  SKIPPED: { label: 'Conditions not met', tone: 'neutral' },
  TEST: { label: 'Test', tone: 'violet' },
};
export const ACTION_STATUS: Record<ActionStatus, { label: string; tone: 'neutral' | 'accent' | 'positive' | 'warning' | 'negative' | 'violet' }> = {
  SUCCEEDED: { label: 'Done', tone: 'positive' },
  PENDING: { label: 'Waiting to send', tone: 'accent' },
  FAILED: { label: 'Failed', tone: 'negative' },
  SKIPPED: { label: 'Not done (test)', tone: 'neutral' },
};

export function seconds(s: number): string {
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${s / 60} min`;
  return `${s / 3600} h`;
}

export function dateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
}

/** Plain-language summary of one condition, for the overview. */
export function describeCondition(c: Condition, t: TriggerDef | undefined, cat: Catalogue | undefined): string {
  const f = t?.facts.find((x) => x.key === c.fact);
  const op = f && cat ? cat.operators[f.type].find((o) => o.op === c.op)?.label : c.op;
  const v = Array.isArray(c.value) ? c.value.map((x) => f?.options?.find((o) => o.value === x)?.label ?? x).join(', ') : (c.value ?? '');
  return `${f?.label ?? c.fact} ${op ?? c.op}${c.op === 'is_empty' || c.op === 'not_empty' ? '' : ` ${v}`}`;
}

export function assigneeLabel(a: AssignTo, cat: Catalogue | undefined): string {
  if ('role' in a) return cat?.roles.find((r) => r.role === a.role)?.label ?? a.role;
  return cat?.members.find((m) => m.userId === a.userId)?.name ?? 'A former member';
}

export function emailToLabel(to: EmailTo, cat: Catalogue | undefined, contactWord = 'The customer or vendor'): string {
  if ('contact' in to) return contactWord;
  return assigneeLabel(to, cat);
}

/** How a task's due and escalation read in a sentence. */
export function dueWords(d: number | null): string {
  return d === null ? '' : `, due ${d === 0 ? 'the same day' : `in ${d} day${d === 1 ? '' : 's'}`}`;
}

export const ACTION_LABEL: Record<ActionType, string> = { CREATE_TASK: 'Task', PARALLEL_TASKS: 'Tasks side by side', GENERATE_DOCUMENT: 'Document', WEBHOOK: 'Webhook', CALL_API: 'API call', SEND_EMAIL: 'Email' };

export type PathState = 'done' | 'failed' | 'skipped' | 'waiting';
export interface PathStep {
  key: string;
  label: string;
  state: PathState;
  detail: string;
}

/**
 * Workflow execution as a path (DS-032): the trigger, the conditions, then each action in order,
 * each with what happened to it, so a person sees where a run went and where it stopped.
 */
export function runPath(run: Pick<Run, 'triggerLabel' | 'status' | 'conditions' | 'branch' | 'actions'>): PathStep[] {
  const held = run.conditions.every((c) => c.passed);
  const steps: PathStep[] = [{ key: 'trigger', label: run.triggerLabel, state: 'done', detail: 'Started the run' }];
  if (run.conditions.length) {
    const failed = run.conditions.filter((c) => !c.passed).length;
    steps.push({
      key: 'conditions',
      label: run.conditions.length === 1 ? '1 condition' : `${run.conditions.length} conditions`,
      state: held ? 'done' : run.branch === 'OTHERWISE' ? 'done' : 'skipped',
      detail: held ? 'All hold' : run.branch === 'OTHERWISE' ? `${failed} did not hold: the otherwise actions ran` : `${failed} did not hold: nothing more was done`,
    });
  }
  const STATE: Record<ActionStatus, PathState> = { SUCCEEDED: 'done', FAILED: 'failed', PENDING: 'waiting', SKIPPED: 'skipped' };
  const DETAIL: Record<ActionStatus, string> = { SUCCEEDED: 'Done', FAILED: 'Failed', PENDING: 'Waiting to send', SKIPPED: 'Not done (test)' };
  for (const a of run.actions) steps.push({ key: `action-${a.position}`, label: `${a.position + 1}. ${ACTION_LABEL[a.type]}`, state: STATE[a.status], detail: DETAIL[a.status] });
  return steps;
}
