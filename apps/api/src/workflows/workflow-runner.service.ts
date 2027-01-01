import { orgZone } from '../common/dates';
import { Inject, Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import {
  chooseBranch,
  Condition,
  ConditionMatch,
  CreateTaskAction,
  dueDateWindow,
  Facts,
  formatAmountText,
  formatDateText,
  istDate,
  latestOccurrence,
  nextDeliveryAttempt,
  nextWebhookAttempt,
  ParallelTasksAction,
  renderTemplate,
  SendEmailAction,
  TriggerParams,
  triggerDef,
  WorkflowAction,
  WorkflowDefinition,
  documentFileName,
  type GenerateDocumentAction,
  type CallApiAction,
  renderApiBody,
  renderApiUrl,
  WorkflowTrigger,
} from '@talk2tax/accounting-engine';
import { Prisma } from '@talk2tax/database';
import { DomainError } from '../common/errors';
import { PrismaService, Tx } from '../common/prisma.service';
import { tenantStorage } from '../common/tenant-context';
import { AppConfig, CONFIG } from '../config';
import { HeartbeatsService } from '../operations/heartbeats.service';
import { addDays, type Assignee, ROLE_LABELS, TasksService, todayIst } from '../tasks/tasks.service';
import { EMAIL_NOT_SET_UP, MailerService } from './email';
import { CommunicationPolicyService } from '../communication-policy/communication-policy.service';
import { checkWebhookUrl, sendHttp, sendWebhook, signPayload, WebhookAddressError, WebhookResult } from './webhook';
import { workflowApiSecrets } from '../db/collections/workflow-api-secrets';
import { runInOrg } from '../common/tenant-context';
import { secretBoxFor } from '../integrations/secret-box';
import { AttachmentEntity } from '@talk2tax/database';
import { AttachmentsService } from '../attachments/attachments.service';
import { documentPdf } from './document-pdf';
import { dueDocuments, EventFacts, loadDueDocumentFacts, loadEventFacts, loadScheduleFacts, WATCHED_ACTIONS } from './workflow-facts';

/** A stored version as a definition; versions saved before branches existed are ALL with no otherwise actions. */
export function versionDef(v: { trigger: string; conditions: unknown; match?: string | null; actions: unknown; otherwise?: unknown }): WorkflowDefinition {
  return { trigger: v.trigger as WorkflowTrigger, conditions: v.conditions as Condition[], match: (v.match ?? 'ALL') as ConditionMatch, actions: v.actions as WorkflowAction[], otherwise: (v.otherwise ?? []) as WorkflowAction[] };
}
import { lockRow } from '../db/locks';
import { DocumentStoreService } from '../common/document-store.service';
import { taskEscalations } from '../db/collections/task-flows';
import { withLease } from '../db/counters';
import { claimRecords } from '../db/mirror-writes';

/** Events read for one organisation in one transaction. */
const EVENT_BATCH = 200;
/** Webhooks sent in one pass. */
const DELIVERY_BATCH = 20;
/** How long a claimed delivery is reserved for the worker sending it. */
const CLAIM_SECONDS = 120;
/** Attempts kept in an action's log. */
const HISTORY_KEPT = 10;
/** Invoices or bills one date-trigger workflow acts on in one pass. */
const DUE_BATCH = 200;
/** Most addresses one email goes to. */
const MAX_RECIPIENTS = 50;

export interface EmailPreview {
  to: string[];
  /** Who the email is for, in words: "Accountants", a member's name, or the customer. */
  recipientLabel: string;
  subject: string;
  body: string;
  /** Why it cannot be sent (no address), or null. */
  problem: string | null;
  /** Addressed to the customer or vendor rather than to members (AR-043). */
  toContact?: boolean;
}

/** Where a live run came from: an audit event, or an occurrence of a schedule trigger. */
type RunSource = { eventId: bigint } | { occurrenceKey: string };

/** Where a generated document is attached, by the kind of record the event is about. */
const ATTACH_ON: Partial<Record<string, AttachmentEntity>> = { DOCUMENT: 'DOCUMENT', PAYMENT: 'PAYMENT', JOURNAL: 'JOURNAL_ENTRY', EXPENSE_CLAIM: 'EXPENSE_CLAIM' };

/** What an API call (WFLOW-011) sends. `{{secret}}` stays as written: the secret is put in only when sending. */
export interface ApiCallPreview {
  method: string;
  url: string;
  headers: { name: string; value: string }[];
  body: string | null;
  usesSecret: boolean;
  problem: string | null;
}
const SECRET_PLACEHOLDER = /\{\{\s*secret\s*\}\}/g;

export interface DocumentPreview {
  fileName: string;
  title: string;
  body: string;
  footer: string;
  /** The record it is attached to, in words; null when the event has none. */
  attachTo: string | null;
  problem: string | null;
}

export interface TaskPreview {
  title: string;
  description: string | null;
  assignTo: { role: string } | { userId: string };
  assigneeLabel: string;
  dueDate: string | null;
}

export interface Attempt {
  at: string;
  status: number | null;
  ok: boolean;
  durationMs: number;
  error: string | null;
  responseSnippet: string | null;
}

type WorkflowWithVersion = Prisma.WorkflowGetPayload<{ include: { versions: true } }>;

/**
 * Runs workflows. Business events are read from the audit trail, which is written in the
 * same transaction as the change it records, so an event is seen exactly when its change
 * is committed (a transactional outbox). Each organisation has a cursor: the last audit
 * event looked at. The cursor row is locked while a batch is handled, so two API processes
 * never handle the same events, and each live run is unique per workflow and event.
 *
 * Tasks are created in the same transaction as the run. Webhooks are queued as pending
 * actions and sent afterwards, with retries on a fixed schedule.
 */
@Injectable()
export class WorkflowRunnerService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger('Workflows');
  private timer: NodeJS.Timeout | null = null;
  private inFlight: Promise<{ runs: number; deliveries: number }> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly tasks: TasksService,
    private readonly mailer: MailerService,
    @Inject(CONFIG) private readonly config: AppConfig,
    private readonly heartbeats: HeartbeatsService,
    private readonly communication: CommunicationPolicyService,
    private readonly store: DocumentStoreService,
    private readonly attachments: AttachmentsService,
  ) {}

  onApplicationBootstrap() {
    const every = this.config.WORKFLOW_RUNNER_INTERVAL_SECONDS;
    this.heartbeats.register('Workflow runner', every);
    if (every > 0) {
      this.timer = setInterval(() => void this.heartbeats.track('Workflow runner', () => this.tick()), every * 1000);
      this.timer.unref();
      this.logger.log(`Workflow runner looks for events, schedules and due deliveries every ${every} s; email goes through each organisation's own mail server (Settings → Integrations)${this.config.SMTP_URL || this.config.SMTP_HOST ? ', or the server\'s own mail server' : ''}`);
    }
  }
  async onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    await this.inFlight?.catch(() => undefined);
  }

  /**
   * One pass: handle new events, then schedules that have come round, then send due webhooks
   * and emails. Overlapping calls share one pass. `now` is for tests: schedules are judged
   * against it (deliveries always use the database clock).
   */
  tick(opts: { now?: Date } = {}): Promise<{ runs: number; deliveries: number }> {
    if (!this.inFlight) {
      this.inFlight = (async () => {
        const runs = (await this.processEvents()) + (await this.processSchedules(opts.now ?? new Date()));
        await this.processEscalations(opts.now ?? new Date());
        const deliveries = await this.deliverDue();
        return { runs, deliveries };
      })().finally(() => (this.inFlight = null));
    }
    return this.inFlight;
  }

  // ------------------------------------------------------------------ escalations (WFLOW-008)

  /** Escalate workflow tasks still open on their escalation day (India time). */
  async processEscalations(now: Date): Promise<number> {
    const today = todayIst(now);
    const rows = await tenantStorage.run({ bypass: true }, async () => this.store.collection(taskEscalations).find({ status: 'WATCHING', escalateOn: { $lte: today } }, { projection: { orgId: 1 } }));
    let n = 0;
    for (const orgId of [...new Set(rows.map((r) => r.orgId))]) {
      try {
        n += await tenantStorage.run({ orgId }, () => this.tasks.escalateDueInOrg(orgId, today));
      } catch (e) {
        this.logger.error(`Escalations for organisation ${orgId} failed: ${(e as Error).message}`);
      }
    }
    return n;
  }

  // ------------------------------------------------------------------ events

  async processEvents(): Promise<number> {
    // A Prisma query runs when awaited, so it is awaited inside the context it needs.
    const orgs = await this.orgsWithEnabled('event');
    let runs = 0;
    for (const orgId of orgs) {
      try {
        for (;;) {
          const r = await tenantStorage.run({ orgId }, () => this.processOrgBatch(orgId));
          runs += r.runs;
          if (!r.more) break;
        }
      } catch (e) {
        this.logger.error(`Workflows for organisation ${orgId} failed: ${(e as Error).message}`);
      }
    }
    return runs;
  }

  private async processOrgBatch(orgId: string): Promise<{ runs: number; more: boolean }> {
    // One process at a time works through an organisation's events.
    return withLease(`workflow-events:${orgId}`, 120, { runs: 0, more: false }, () =>
      this.prisma.$transaction(
        async (tx) => {
          const cur = (await tx.workflowCursor.findFirst({ where: { orgId } })) ?? (await tx.workflowCursor.create({ data: { orgId, lastEventId: 0n } }));
          return this.eventBatch(tx, orgId, cur.lastEventId);
        },
        { timeout: 60_000 },
      ),
    );
  }

  /** The next batch of an organisation's events after `last`: runs started, and the cursor moved on. */
  private async eventBatch(tx: Tx, orgId: string, last: bigint): Promise<{ runs: number; more: boolean }> {
    {
      {
        const workflows = (await this.enabledWorkflows(tx, orgId)).filter((w) => triggerDef(w.versions[0].trigger).kind === 'event');
        if (!workflows.length) return { runs: 0, more: false };
        // Nothing before the earliest "turned on" point can start a run, so skip straight past it.
        const earliest = workflows.reduce((m, w) => (w.activeFromEventId! < m ? w.activeFromEventId! : m), workflows[0].activeFromEventId!);
        const from = last > earliest ? last : earliest;
        // Audit ids are committed in order within an organisation (appends hold a per-organisation
        // lock until commit), so every event up to the highest visible id is already visible.
        const hi = (await tx.auditEvent.aggregate({ where: { orgId }, _max: { id: true } }))._max.id ?? from;
        const events = await tx.auditEvent.findMany({
          where: { orgId, id: { gt: from, lte: hi }, action: { in: WATCHED_ACTIONS } },
          orderBy: { id: 'asc' },
          take: EVENT_BATCH,
          select: { id: true, action: true, entityType: true, entityId: true, createdAt: true },
        });
        let runs = 0;
        for (const e of events) {
          const listening = workflows.filter((w) => w.activeFromEventId! < e.id && this.listensTo(w, e.action));
          if (!listening.length) continue;
          const facts = await loadEventFacts(tx, orgId, e);
          if (!facts) continue;
          for (const w of listening) {
            if (w.versions[0].trigger !== facts.trigger) continue;
            await this.startRun(tx, orgId, w, { eventId: e.id }, facts, e.createdAt);
            runs++;
          }
        }
        const more = events.length === EVENT_BATCH;
        const next = more ? events[events.length - 1].id : hi > from ? hi : from;
        await tx.workflowCursor.update({ where: { orgId }, data: { lastEventId: next } });
        return { runs, more };
      }
    }
  }

  /** Organisations with at least one workflow on whose trigger is of this kind. */
  private async orgsWithEnabled(kind: 'event' | 'schedule'): Promise<string[]> {
    // A Prisma query runs when awaited, so it is awaited inside the context it needs.
    const rows = await tenantStorage.run({ bypass: true }, async () =>
      await this.prisma.workflow.findMany({ where: { enabled: true }, select: { orgId: true, currentVersion: true, versions: { orderBy: { version: 'desc' }, take: 1, select: { trigger: true } } } }),
    );
    return [...new Set(rows.filter((r) => r.versions[0] && triggerDef(r.versions[0].trigger).kind === kind).map((r) => r.orgId))];
  }

  // ------------------------------------------------------------------ schedules

  /**
   * Schedule triggers. SCHEDULE acts once on each time its schedule comes round; the date
   * triggers act once per invoice or bill on the day it reaches the set number of days. Only
   * times and dates from when the workflow was turned on count, so turning one on never
   * sends a backlog. A per-organisation advisory lock keeps two API processes apart, and a
   * unique index on (workflow, occurrence) makes each act at most once.
   */
  async processSchedules(now: Date): Promise<number> {
    let runs = 0;
    for (const orgId of await this.orgsWithEnabled('schedule')) {
      try {
        runs += await tenantStorage.run({ orgId }, () => this.scheduleOrg(orgId, now));
      } catch (e) {
        this.logger.error(`Scheduled workflows for organisation ${orgId} failed: ${(e as Error).message}`);
      }
    }
    return runs;
  }

  private async scheduleOrg(orgId: string, now: Date): Promise<number> {
    // One process at a time.
    return withLease(`workflow-schedule:${orgId}`, 120, 0, () => this.scheduleRuns(orgId, now));
  }

  private async scheduleRuns(orgId: string, now: Date): Promise<number> {
    return this.prisma.$transaction(
      async (tx) => {
        const workflows = (await this.enabledWorkflows(tx, orgId)).filter((w) => triggerDef(w.versions[0].trigger).kind === 'schedule' && w.activatedAt);
        const today = istDate(now, orgZone());
        let runs = 0;
        for (const w of workflows) {
          const v = w.versions[0];
          const params = v.triggerParams as TriggerParams;
          if (v.trigger === 'SCHEDULE') {
            const occ = latestOccurrence(params, now, orgZone());
            if (occ.at < w.activatedAt!) continue;
            const key = `at:${occ.at.toISOString()}`;
            if (await tx.workflowRun.findFirst({ where: { workflowId: w.id, occurrenceKey: key, status: { not: 'TEST' } }, select: { id: true } })) continue;
            await this.startRun(tx, orgId, w, { occurrenceKey: key }, await loadScheduleFacts(tx, orgId, occ.date), occ.at);
            runs++;
            continue;
          }
          const trigger = v.trigger as 'INVOICE_OVERDUE' | 'BILL_DUE_SOON';
          const days = params.days ?? 0;
          const win = dueDateWindow(trigger, days, istDate(w.activatedAt!, orgZone()), today);
          const suffix = `:${days}`;
          const ids = await dueDocuments(tx, orgId, { kind: trigger === 'INVOICE_OVERDUE' ? 'INVOICE' : 'BILL', from: win.from, to: win.to, asOf: today, workflowId: w.id, keyPrefix: 'doc:', keySuffix: suffix, limit: DUE_BATCH });
          for (const id of ids) {
            const facts = await loadDueDocumentFacts(tx, orgId, trigger, id, today);
            if (!facts) continue;
            await this.startRun(tx, orgId, w, { occurrenceKey: `doc:${id}${suffix}` }, facts, now);
            runs++;
          }
        }
        return runs;
      },
      { timeout: 60_000 },
    );
  }

  private async enabledWorkflows(tx: Tx, orgId: string): Promise<WorkflowWithVersion[]> {
    const list = await tx.workflow.findMany({ where: { orgId, enabled: true }, include: { versions: { orderBy: { version: 'desc' }, take: 1 } } });
    return list.filter((w) => w.versions.length && w.versions[0].version === w.currentVersion && w.activeFromEventId !== null);
  }
  private listensTo(w: WorkflowWithVersion, action: string) {
    return triggerDef(w.versions[0].trigger).auditActions.includes(action);
  }

  /** What a task action would create for these facts. */
  async previewTask(tx: Tx, orgId: string, a: CreateTaskAction, facts: Facts, eventDate: Date): Promise<TaskPreview> {
    const title = renderTemplate(a.title, facts).slice(0, 200);
    const description = a.description ? renderTemplate(a.description, facts).slice(0, 2000) : null;
    let assigneeLabel: string;
    if ('role' in a.assignTo) assigneeLabel = ROLE_LABELS[a.assignTo.role] ?? a.assignTo.role;
    else assigneeLabel = (await this.tasks.assignableMember(tx, orgId, a.assignTo.userId))?.user.name ?? 'Someone no longer in the organisation';
    return { title, description, assignTo: a.assignTo, assigneeLabel, dueDate: a.dueInDays === null ? null : addDays(todayIst(eventDate), a.dueInDays) };
  }

  /** The tasks a parallel action would create, and the one after. */
  async previewParallel(tx: Tx, orgId: string, a: ParallelTasksAction, facts: Facts, eventDate: Date): Promise<{ tasks: TaskPreview[]; then: TaskPreview | null }> {
    const tasks: TaskPreview[] = [];
    for (const t of a.tasks) tasks.push(await this.previewTask(tx, orgId, { type: 'CREATE_TASK', ...t }, facts, eventDate));
    const then = a.then ? await this.previewTask(tx, orgId, { type: 'CREATE_TASK', ...a.then }, facts, eventDate) : null;
    // The next task's due date counts from when it is created, not from the event.
    return { tasks, then: then ? { ...then, dueDate: null } : null };
  }

  /** What a document action would make for these facts, with amounts and dates written for people. */
  async previewDocument(tx: Tx, orgId: string, workflowName: string, a: GenerateDocumentAction, ev: EventFacts, at: Date): Promise<DocumentPreview> {
    const org = await tx.organization.findUniqueOrThrow({ where: { id: orgId }, select: { name: true, functionalCurrency: true } });
    const types = new Map(triggerDef(ev.trigger).facts.map((f) => [f.key, f.type]));
    const format = (key: string, value: string) => (types.get(key) === 'money' ? formatAmountText(value, org.functionalCurrency) : types.get(key) === 'date' ? formatDateText(value) : value);
    const attachTo = ev.link && ATTACH_ON[ev.link.type] ? ev.link.label : null;
    return {
      fileName: documentFileName(renderTemplate(a.fileName, ev.facts)),
      title: renderTemplate(a.title, ev.facts, format).replace(/[\r\n]+/g, ' ').slice(0, 200),
      body: renderTemplate(a.body, ev.facts, format).slice(0, 8000),
      footer: `Made by the automation "${workflowName}" in Talk2Tax for ${org.name} on ${formatDateText(todayIst(at))}.`,
      attachTo,
      problem: attachTo ? null : 'This event has no record a document can be attached to',
    };
  }

  /** The request an API call would send for these facts: raw values, URL-encoded in the address, JSON-escaped in the body. */
  async previewApiCall(orgId: string, workflowId: string, a: CallApiAction, ev: EventFacts): Promise<ApiCallPreview> {
    const url = renderApiUrl(a.url, ev.facts);
    const headers = a.headers.map((h) => ({ name: h.name, value: renderTemplate(h.value.replace(SECRET_PLACEHOLDER, '\u0000secret\u0000'), ev.facts).replace(/[\r\n]+/g, ' ').replaceAll('\u0000secret\u0000', '{{secret}}') }));
    const usesSecret = a.headers.some((h) => /\{\{\s*secret\s*\}\}/.test(h.value));
    let problem: string | null = null;
    try {
      checkWebhookUrl(url, this.config.WEBHOOK_ALLOW_PRIVATE_NETWORKS);
    } catch (e) {
      if (!(e instanceof WebhookAddressError)) throw e;
      problem = e.message;
    }
    if (!problem && usesSecret && !(await runInOrg(orgId, () => this.store.collection(workflowApiSecrets).findOne({ workflowId }, { projection: { hint: 1 } })))) problem = 'Set the API secret of this automation first';
    return { method: a.method, url, headers, body: a.body === null ? null : renderApiBody(a.body, ev.facts), usesSecret, problem };
  }

  /**
   * What an email action would send for these facts: the addresses, and the subject and body
   * with amounts and dates written for people. Emails to members end with a link to the
   * record; emails to a customer or vendor do not.
   */
  async previewEmail(tx: Tx, orgId: string, workflowName: string, a: SendEmailAction, ev: EventFacts): Promise<EmailPreview> {
    const org = await tx.organization.findUniqueOrThrow({ where: { id: orgId }, select: { name: true, functionalCurrency: true } });
    const types = new Map(triggerDef(ev.trigger).facts.map((f) => [f.key, f.type]));
    const format = (key: string, value: string) => (types.get(key) === 'money' ? formatAmountText(value, org.functionalCurrency) : types.get(key) === 'date' ? formatDateText(value) : value);
    const subject = renderTemplate(a.subject, ev.facts, format).replace(/[\r\n]+/g, ' ').slice(0, 200);
    let body = renderTemplate(a.body, ev.facts, format).slice(0, 5000);
    let to: string[] = [];
    let recipientLabel: string;
    let problem: string | null = null;
    if ('contact' in a.to) {
      recipientLabel = ev.facts.contactName ?? 'The customer or vendor';
      const email = (ev.facts.contactEmail ?? '').trim();
      if (email) to = [email];
      else problem = `${recipientLabel} has no email address`;
      body += `\n\n--\nSent by ${org.name}.`;
      // AR-043: consent and the organisation's policy decide before the email is queued.
      if (email) {
        const d = await this.communication.decide(orgId, to, { source: 'AUTOMATION', toContact: true });
        if (!d.allowed) problem = `Not sent: ${d.reason}`;
      }
    } else {
      if ('role' in a.to) {
        recipientLabel = ROLE_LABELS[a.to.role] ?? a.to.role;
        const members = await tx.membership.findMany({ where: { orgId, role: a.to.role as never }, select: { user: { select: { email: true } } }, orderBy: { createdAt: 'asc' } });
        to = members.map((m) => m.user.email);
        if (!to.length) problem = `No one in the organisation is in ${recipientLabel.toLowerCase()}`;
      } else {
        const m = await tx.membership.findFirst({ where: { orgId, userId: a.to.userId }, select: { user: { select: { name: true, email: true } } } });
        recipientLabel = m?.user.name ?? 'Someone no longer in the organisation';
        if (m) to = [m.user.email];
        else problem = 'That person is no longer in the organisation';
      }
      const link = ev.link ? (await this.tasks.linkPaths(tx, [ev.link]))(ev.link) : null;
      const base = this.config.APP_URL.replace(/\/+$/, '');
      body += `\n\n--\nSent by the automation "${workflowName}" in Talk2Tax for ${org.name}.${link ? `\n${link.label}: ${base}/orgs/${orgId}${link.path}` : ''}`;
    }
    to = [...new Set(to.map((x) => x.toLowerCase()))];
    if (to.length > MAX_RECIPIENTS) {
      problem = `${to.length} addresses is more than ${MAX_RECIPIENTS}`;
      to = to.slice(0, MAX_RECIPIENTS);
    }
    return { to, recipientLabel, subject, body, problem, ...('contact' in a.to ? { toContact: true } : {}) };
  }

  /** Records a live run: conditions, then each action of the branch they lead to. Tasks are created here; webhooks and emails are queued. */
  private async startRun(tx: Tx, orgId: string, w: WorkflowWithVersion, source: RunSource, ev: EventFacts, eventDate: Date) {
    const v = w.versions[0];
    const result = chooseBranch(versionDef(v), ev.facts);
    const actions = result.actions;
    const now = new Date();
    const run = await tx.workflowRun.create({
      data: {
        orgId,
        workflowId: w.id,
        version: v.version,
        trigger: v.trigger,
        ...('eventId' in source ? { eventId: source.eventId } : { occurrenceKey: source.occurrenceKey }),
        entityType: ev.entityType,
        entityId: ev.entityId,
        facts: (ev.link ? { ...ev.facts, _link: ev.link } : ev.facts) as Prisma.InputJsonValue,
        conditions: result.results as unknown as Prisma.InputJsonValue,
        branch: result.branch,
        status: result.branch ? 'RUNNING' : 'SKIPPED',
        finishedAt: result.branch ? null : now,
      },
    });
    if (!result.branch) return;
    for (const [position, a] of actions.entries()) {
      if (a.type === 'CREATE_TASK') {
        const preview = await this.previewTask(tx, orgId, a, ev.facts, eventDate);
        try {
          const task = await this.tasks.createInTx(tx, orgId, { title: preview.title, description: preview.description, assignTo: a.assignTo, dueDate: preview.dueDate, link: ev.link, workflowRunId: run.id, createdById: null });
          // Escalation (WFLOW-008): watched until closed; the runner escalates it on the day.
          if (a.escalate) await this.tasks.watchForEscalationInTx(tx, task.id, run.id, preview.dueDate, todayIst(eventDate), a.escalate);
          await tx.workflowActionRun.create({ data: { orgId, runId: run.id, position, type: a.type, status: 'SUCCEEDED', input: { ...preview, ...(a.escalate ? { escalate: a.escalate } : {}) } as unknown as Prisma.InputJsonValue, result: { taskId: task.id }, attempts: 1, finishedAt: now } });
        } catch (e) {
          if (!(e instanceof DomainError)) throw e;
          await tx.workflowActionRun.create({ data: { orgId, runId: run.id, position, type: a.type, status: 'FAILED', input: preview as unknown as Prisma.InputJsonValue, attempts: 1, error: e.message, finishedAt: now } });
        }
      } else if (a.type === 'PARALLEL_TASKS') {
        // Parallel tasks (WFLOW-007): all at once; the next one is created when every one is done.
        const previews = await this.previewParallel(tx, orgId, a, ev.facts, eventDate);
        try {
          const g = await this.tasks.createGroupInTx(
            tx,
            orgId,
            run.id,
            previews.tasks.map((p) => ({ title: p.title, description: p.description, assignTo: p.assignTo as Assignee, dueDate: p.dueDate, createdById: null })),
            previews.then ? { title: previews.then.title, description: previews.then.description, assignTo: previews.then.assignTo, dueInDays: a.then!.dueInDays } : null,
            ev.link,
          );
          await tx.workflowActionRun.create({ data: { orgId, runId: run.id, position, type: a.type, status: 'SUCCEEDED', input: previews as unknown as Prisma.InputJsonValue, result: g, attempts: 1, finishedAt: now } });
        } catch (e) {
          if (!(e instanceof DomainError)) throw e;
          await tx.workflowActionRun.create({ data: { orgId, runId: run.id, position, type: a.type, status: 'FAILED', input: previews as unknown as Prisma.InputJsonValue, attempts: 1, error: e.message, finishedAt: now } });
        }
      } else if (a.type === 'SEND_EMAIL') {
        const preview = await this.previewEmail(tx, orgId, w.name, a, ev);
        const problem = preview.problem ?? ((await this.mailer.status(orgId)).ready ? null : EMAIL_NOT_SET_UP);
        await tx.workflowActionRun.create({
          data: problem
            ? { orgId, runId: run.id, position, type: a.type, status: 'FAILED', input: preview as unknown as Prisma.InputJsonValue, attempts: 0, error: problem, finishedAt: now }
            : { orgId, runId: run.id, position, type: a.type, status: 'PENDING', input: preview as unknown as Prisma.InputJsonValue, nextAttemptAt: now },
        });
      } else if (a.type === 'GENERATE_DOCUMENT') {
        // Document generation (WFLOW-010): made and attached in the run's transaction.
        const preview = await this.previewDocument(tx, orgId, w.name, a, ev, eventDate);
        const input = preview as unknown as Prisma.InputJsonValue;
        try {
          if (preview.problem || !ev.link) throw new DomainError('NO_RECORD', preview.problem ?? 'No record to attach to');
          const content = await documentPdf({ title: preview.title, body: preview.body, footer: preview.footer, createdAt: now });
          const file = await this.attachments.attachGeneratedInTx(tx, orgId, { entityType: ATTACH_ON[ev.link.type]!, entityId: ev.link.id, fileName: preview.fileName, content, byUserId: v.createdById, source: { workflowId: w.id, runId: run.id } });
          await tx.workflowActionRun.create({ data: { orgId, runId: run.id, position, type: a.type, status: 'SUCCEEDED', input, result: { attachmentId: file.id, sizeBytes: file.sizeBytes }, attempts: 1, finishedAt: now } });
        } catch (e) {
          if (!(e instanceof DomainError)) throw e;
          await tx.workflowActionRun.create({ data: { orgId, runId: run.id, position, type: a.type, status: 'FAILED', input, attempts: 1, error: e.message, finishedAt: now } });
        }
      } else if (a.type === 'CALL_API') {
        // API call (WFLOW-011): sent by the delivery queue with retries, like a webhook.
        const preview = await this.previewApiCall(orgId, w.id, a, ev);
        await tx.workflowActionRun.create({
          data: preview.problem
            ? { orgId, runId: run.id, position, type: a.type, status: 'FAILED', input: preview as unknown as Prisma.InputJsonValue, attempts: 0, error: preview.problem, finishedAt: now }
            : { orgId, runId: run.id, position, type: a.type, status: 'PENDING', input: preview as unknown as Prisma.InputJsonValue, nextAttemptAt: now },
        });
      } else if (a.type === 'WEBHOOK') {
        await tx.workflowActionRun.create({ data: { orgId, runId: run.id, position, type: a.type, status: 'PENDING', input: { url: a.url }, nextAttemptAt: now } });
      }
    }
    await this.finishRunIfDone(tx, run.id);
  }

  /** A run is finished when none of its actions is still pending: failed if any failed. */
  async finishRunIfDone(tx: Tx, runId: string) {
    const actions = await tx.workflowActionRun.findMany({ where: { runId }, orderBy: { position: 'asc' }, select: { position: true, status: true, error: true } });
    if (actions.some((a) => a.status === 'PENDING')) return;
    const failed = actions.find((a) => a.status === 'FAILED');
    await tx.workflowRun.updateMany({
      where: { id: runId, status: 'RUNNING' },
      data: { status: failed ? 'FAILED' : 'SUCCEEDED', error: failed ? `Action ${failed.position + 1}: ${failed.error ?? 'failed'}`.slice(0, 1000) : null, finishedAt: new Date() },
    });
  }

  // ------------------------------------------------------------------ webhooks

  /** The JSON a webhook receives. The same bytes are sent on every attempt of one delivery. */
  webhookBody(p: { deliveryId: string; orgId: string; trigger: string; occurredAt: Date; test: boolean; workflow: { id: string; name: string; version: number }; entityType: string | null; entityId: string | null; facts: Record<string, unknown> }) {
    const { _link, ...facts } = p.facts;
    void _link;
    return JSON.stringify({
      id: p.deliveryId,
      event: p.trigger,
      test: p.test,
      occurredAt: p.occurredAt.toISOString(),
      organizationId: p.orgId,
      workflow: p.workflow,
      entity: p.entityType && p.entityId ? { type: p.entityType, id: p.entityId } : null,
      data: facts,
    });
  }

  async send(secret: string, url: string, deliveryId: string, trigger: string, attempt: number, body: string): Promise<WebhookResult> {
    return sendWebhook(
      url,
      body,
      { 't2t-signature': signPayload(secret, body), 't2t-event': trigger, 't2t-delivery': deliveryId, 't2t-attempt': String(attempt) },
      { allowPrivateNetworks: this.config.WEBHOOK_ALLOW_PRIVATE_NETWORKS, timeoutMs: this.config.WEBHOOK_TIMEOUT_SECONDS * 1000 },
    );
  }

  /** Claims webhooks and emails that are due and sends them. Returns how many were attempted. */
  async deliverDue(): Promise<number> {
    const now = new Date();
    const claimed = await claimRecords(this.prisma, 'WorkflowActionRun', { status: 'PENDING', type: { $in: ['WEBHOOK', 'SEND_EMAIL', 'CALL_API'] }, nextAttemptAt: { $lte: now }, $or: [{ lockedUntil: null }, { lockedUntil: { $lt: now } }] }, 'nextAttemptAt', DELIVERY_BATCH, { lockedUntil: new Date(now.getTime() + CLAIM_SECONDS * 1000) });
    for (const c of claimed) {
      try {
        await tenantStorage.run({ orgId: c.org_id }, () => this.deliverOne(c.org_id, c.id));
      } catch (e) {
        this.logger.error(`Delivery ${c.id} failed to record: ${(e as Error).message}`);
      }
    }
    return claimed.length;
  }

  private async deliverOne(orgId: string, actionRunId: string) {
    const a = await this.prisma.workflowActionRun.findFirst({ where: { id: actionRunId, orgId }, include: { run: { include: { workflow: { select: { id: true, name: true, signingSecret: true } } } } } });
    if (!a || a.status !== 'PENDING') return;
    const attempt = a.attempts + 1;
    if (a.type === 'SEND_EMAIL') {
      const e = a.input as unknown as EmailPreview;
      const res = await this.mailer.send(orgId, { to: e.to, subject: e.subject, text: e.body, messageId: `<${a.id}@talk2tax.workflow>`, headers: { 'X-T2T-Workflow': a.run.workflow.id, 'X-T2T-Attempt': String(attempt) }, context: { source: 'AUTOMATION', toContact: !!e.toContact } });
      const now = new Date();
      await this.recordAttempt(a.id, a.runId, attempt, { status: res.status, ok: res.ok, durationMs: res.durationMs, error: res.error, responseSnippet: res.responseSnippet }, res.ok ? null : nextDeliveryAttempt(attempt, res.retryable, now), now);
      return;
    }
    if (a.type === 'CALL_API') {
      const res = await this.callApi(orgId, a.run.workflow.id, a.id, attempt, a.input as unknown as ApiCallPreview);
      const now = new Date();
      await this.recordAttempt(a.id, a.runId, attempt, { status: res.status, ok: res.ok, durationMs: res.durationMs, error: res.error, responseSnippet: res.responseSnippet }, res.ok || res.final ? null : nextWebhookAttempt(attempt, res.status, now), now);
      return;
    }
    const body = this.webhookBody({
      deliveryId: a.id,
      orgId,
      trigger: a.run.trigger,
      occurredAt: a.run.createdAt,
      test: false,
      workflow: { id: a.run.workflow.id, name: a.run.workflow.name, version: a.run.version },
      entityType: a.run.entityType,
      entityId: a.run.entityId,
      facts: a.run.facts as Record<string, unknown>,
    });
    const res = await this.send(a.run.workflow.signingSecret, (a.input as { url: string }).url, a.id, a.run.trigger, attempt, body);
    const now = new Date();
    await this.recordAttempt(a.id, a.runId, attempt, { status: res.status, ok: res.ok, durationMs: res.durationMs, error: res.error, responseSnippet: res.responseSnippet }, res.ok ? null : nextWebhookAttempt(attempt, res.status, now), now);
  }

  /**
   * Sends one API call. The secret is read and opened here, put into the headers that ask for it,
   * and never written anywhere. `t2t-delivery` is the same on every attempt, so the receiver can
   * ignore a repeat.
   */
  async callApi(orgId: string, workflowId: string, deliveryId: string, attempt: number, p: ApiCallPreview): Promise<WebhookResult & { final?: boolean }> {
    let secret: string | null = null;
    if (p.usesSecret) {
      const row = await runInOrg(orgId, () => this.store.collection(workflowApiSecrets).findOne({ workflowId }));
      secret = row ? secretBoxFor(this.config).open(row.secretCipher, row.secretKeyId) : null;
      if (secret === null) return { ok: false, status: null, durationMs: 0, responseSnippet: null, error: row ? 'The API secret could not be opened; set it again' : 'Set the API secret of this automation first', final: true };
    }
    const headers: Record<string, string> = {};
    for (const h of p.headers) headers[h.name.toLowerCase()] = secret === null ? h.value : h.value.replace(SECRET_PLACEHOLDER, () => secret!);
    Object.assign(headers, { 't2t-delivery': deliveryId, 't2t-attempt': String(attempt), 't2t-workflow': workflowId });
    return sendHttp(p.url, { method: p.method, body: p.body, headers, userAgent: 'Talk2Tax-Automations/1' }, { allowPrivateNetworks: this.config.WEBHOOK_ALLOW_PRIVATE_NETWORKS, timeoutMs: this.config.WEBHOOK_TIMEOUT_SECONDS * 1000 });
  }

  /** Records one delivery attempt: done, waiting for the next try, or failed for good. */
  private async recordAttempt(id: string, runId: string, attempt: number, res: Omit<Attempt, 'at'>, next: Date | null, now: Date) {
    await this.prisma.$transaction(async (tx) => {
      await lockRow(tx, 'workflow_action_runs', id);
      const fresh = await tx.workflowActionRun.findUniqueOrThrow({ where: { id } });
      if (fresh.status !== 'PENDING') return;
      const history = [...(((fresh.result as { attempts?: Attempt[] }).attempts ?? []) as Attempt[]), { at: now.toISOString(), ...res }].slice(-HISTORY_KEPT);
      await tx.workflowActionRun.update({
        where: { id },
        data: {
          attempts: attempt,
          result: { attempts: history } as unknown as Prisma.InputJsonValue,
          lockedUntil: null,
          ...(res.ok
            ? { status: 'SUCCEEDED', error: null, nextAttemptAt: null, finishedAt: now }
            : next
              ? { error: res.error, nextAttemptAt: next }
              : { status: 'FAILED', error: res.error ?? 'Delivery failed', nextAttemptAt: null, finishedAt: now }),
        },
      });
      await this.finishRunIfDone(tx, runId);
    });
  }
}
