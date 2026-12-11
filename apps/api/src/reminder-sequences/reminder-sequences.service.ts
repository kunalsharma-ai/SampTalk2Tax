import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import {
  D,
  DEFAULT_REMINDER_STAGES,
  promiseOutcome,
  reminderInvoiceLines,
  reminderStepIssues,
  reminderStepReached,
  remindersDue,
  renderReminder,
  replyIssues,
  type ReminderDue,
  type ReminderInvoice,
  type ReminderStep,
  type ReplyKind,
} from '@talk2tax/accounting-engine';
import { hasPermission } from '@talk2tax/security';
import { AuditService } from '../audit/audit.service';
import type { OrgContext } from '../auth/decorators';
import { todayIst } from '../cash-flow/cash-flow.service';
import { fromDbDate, toDbDate } from '../common/dates';
import { DocumentStoreService } from '../common/document-store.service';
import { DomainError } from '../common/errors';
import { PrismaService } from '../common/prisma.service';
import { runAsSystem, runInOrg } from '../common/tenant-context';
import { CommunicationPolicyService } from '../communication-policy/communication-policy.service';
import { customerReplies, reminderSequences, sequenceReminders, type CustomerReplyDoc, type SequenceReminderDoc } from '../db/collections/reminder-sequences';
import { withLease } from '../db/counters';
import { disputedIds, withOpen } from '../db/subledger-queries';
import { organizations } from '../db/collections/tenancy';
import { MailerService } from '../workflows/email';

type Actor = { id: string };
const MAX_PER_RUN = 200;

/**
 * Reminder sequences (AR-024): payment reminders sent in stages as invoices get older (friendly,
 * firm, final), each stage once per invoice, one email per customer at the highest stage due. A
 * promise to pay holds reminders until its date; disputed invoices and customers who opted out of
 * email are left out. Sent by the background runner when the sequence is on, or with Send now.
 */
@Injectable()
export class ReminderSequencesService {
  private readonly log = new Logger('ReminderSequences');

  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
    private readonly communication: CommunicationPolicyService,
  ) {}

  private settingsDoc(orgId: string) {
    return runInOrg(orgId, () => this.store.collection(reminderSequences).findOne({}));
  }

  private stagesOf(doc: { stages: ReminderStep[] | { days: number; tone: string; subject: string; body: string }[] } | null): ReminderStep[] {
    return (doc?.stages as ReminderStep[] | undefined) ?? DEFAULT_REMINDER_STAGES;
  }

  async overview(org: OrgContext) {
    const today = todayIst();
    const [doc, mail, due, recent, replies] = await Promise.all([
      this.settingsDoc(org.id),
      this.mailer.status(org.id),
      this.due(org.id, today),
      this.reminders(org.id, 50),
      this.replies(org.id, today),
    ]);
    return {
      enabled: doc?.enabled ?? false,
      stages: this.stagesOf(doc),
      saved: !!doc,
      updatedAt: doc?.updatedAt.toISOString() ?? null,
      canManage: hasPermission(org.role, 'collections.manage'),
      mailReady: mail.ready,
      today,
      due,
      reminders: recent,
      replies,
    };
  }

  async save(org: OrgContext, actor: Actor, input: { enabled: boolean; stages: ReminderStep[] }) {
    const issues = reminderStepIssues(input.stages);
    if (issues.length) throw new DomainError('VALIDATION_FAILED', issues[0]!, HttpStatus.UNPROCESSABLE_ENTITY, { issues });
    if (input.enabled && !(await this.mailer.status(org.id)).ready) {
      throw new DomainError('EMAIL_NOT_SET_UP', 'Email is not set up yet, so reminders cannot be sent: an owner or admin can add a mail server in Settings → Integrations.', HttpStatus.CONFLICT);
    }
    const before = await this.settingsDoc(org.id);
    const now = new Date();
    const stages = input.stages.map((s) => ({ days: s.days, tone: s.tone, subject: s.subject.trim(), body: s.body.trim() }));
    await runInOrg(org.id, () =>
      this.store.collection(reminderSequences).updateOne({}, { $set: { enabled: input.enabled, stages, updatedById: actor.id, updatedAt: now }, $setOnInsert: { createdAt: now } }, { upsert: true }),
    );
    await this.prisma.$transaction((tx) =>
      this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: 'reminder_sequence.saved',
        entityType: 'organization',
        entityId: org.id,
        data: { enabled: input.enabled, wasEnabled: before?.enabled ?? false, stages: stages.map((s) => ({ days: s.days, tone: s.tone })) },
      }),
    );
    return this.overview(org);
  }

  /** Open overdue invoices (not disputed), what each sequence stage has already covered, and the promises standing. */
  private async due(orgId: string, today: string) {
    const doc = await this.settingsDoc(orgId);
    const stages = this.stagesOf(doc);
    const docs = await this.prisma.document.findMany({
      where: { orgId, kind: 'INVOICE', status: 'POSTED', dueDate: { lt: toDbDate(today) } },
      select: { id: true, number: true, contactId: true, dueDate: true, total: true, currency: true },
    });
    const disputed = await disputedIds(
      this.prisma,
      orgId,
      docs.map((d) => d.id),
    );
    const open = (
      await withOpen(
        this.prisma,
        orgId,
        docs.filter((d) => !disputed.has(d.id)),
      )
    ).filter((d) => d.open.gt(0));
    const invoices: ReminderInvoice[] = open.map((d) => ({
      documentId: d.id,
      contactId: d.contactId,
      number: d.number ?? d.id.slice(0, 8),
      dueDate: fromDbDate(d.dueDate),
      balance: new D(d.open.toString()).toFixed(2),
      currency: d.currency as string,
    }));
    const ids = invoices.map((i) => i.documentId);
    const sentRows = ids.length ? await runInOrg(orgId, () => this.store.collection(sequenceReminders).find({ status: 'SENT', documentIds: { $in: ids } })) : [];
    const sent = sentRows.flatMap((r) => r.documentIds.map((documentId) => ({ documentId, stage: r.stage })));
    const promises = (await runInOrg(orgId, () => this.store.collection(customerReplies).find({ kind: 'PROMISED_TO_PAY', promisedFor: { $gte: today } }))).map((r) => ({
      contactId: r.contactId,
      until: r.promisedFor!,
    }));
    const list = remindersDue({ stages, invoices, sent, promises, today });
    const contacts = list.length ? await this.prisma.contact.findMany({ where: { orgId, id: { in: [...new Set(list.map((d) => d.contactId))] } }, select: { id: true, name: true, email: true } }) : [];
    const byId = new Map(contacts.map((c) => [c.id, c]));
    // How many overdue invoices have not yet reached the first stage (for the page).
    const waiting = invoices.filter((i) => reminderStepReached(stages, Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${i.dueDate}T00:00:00Z`)) / 86_400_000)) < 0).length; // not money: whole days
    return {
      customers: list.map((d) => ({ ...this.describeDue(d, stages), name: byId.get(d.contactId)?.name ?? 'Unknown customer', email: byId.get(d.contactId)?.email ?? null })),
      notYetDue: waiting,
    };
  }

  private describeDue(d: ReminderDue, stages: ReminderStep[]) {
    const s = stages[d.stage]!;
    return {
      contactId: d.contactId,
      stage: d.stage,
      stageDays: s.days,
      tone: s.tone,
      currency: d.currency,
      total: d.total,
      daysOverdue: d.daysOverdue,
      invoices: d.invoices.map((i) => ({ documentId: i.documentId, number: i.number, dueDate: i.dueDate, balance: i.balance, daysOverdue: i.daysOverdue })),
    };
  }

  private async reminders(orgId: string, limit: number) {
    const rows = await runInOrg(orgId, () => this.store.collection(sequenceReminders).find({}, { sort: { createdAt: -1 }, limit }));
    const names = await this.contactNames(
      orgId,
      rows.map((r) => r.contactId),
    );
    return rows.map((r) => this.viewReminder(r, names));
  }

  private viewReminder(r: SequenceReminderDoc, names: Map<string, string>) {
    return {
      id: r.id,
      contactId: r.contactId,
      customer: names.get(r.contactId) ?? 'Unknown customer',
      stage: r.stage,
      stageDays: r.stageDays,
      tone: r.tone,
      invoices: r.invoiceNumbers,
      currency: r.currency,
      total: r.total,
      to: r.toEmail,
      subject: r.subject,
      body: r.body,
      status: r.status,
      reason: r.reason,
      byRunner: r.sentById === null,
      createdAt: r.createdAt.toISOString(),
    };
  }

  private async contactNames(orgId: string, ids: string[]) {
    const unique = [...new Set(ids)];
    const rows = unique.length ? await this.prisma.contact.findMany({ where: { orgId, id: { in: unique } }, select: { id: true, name: true } }) : [];
    return new Map(rows.map((c) => [c.id, c.name]));
  }

  // ------------------------------------------------------------------ sending

  /** Sends every reminder due today for one organisation. `actor` null: the background runner. */
  async run(orgId: string, actor: Actor | null, today = todayIst()) {
    // One sender per organisation at a time (a second server, or Send now during a run), so no customer is emailed twice.
    const busy = { sent: 0, failed: 0, skipped: 0, busy: true };
    return withLease(`reminder-sequence:${orgId}`, 600, busy, async () => ({ ...(await this.sendDue(orgId, actor, today)), busy: false }));
  }

  private async sendDue(orgId: string, actor: Actor | null, today: string) {
    const doc = await this.settingsDoc(orgId);
    if (actor === null && !doc?.enabled) return { sent: 0, failed: 0, skipped: 0 };
    if (!(await this.mailer.status(orgId)).ready) {
      if (actor)
        throw new DomainError('EMAIL_NOT_SET_UP', 'Email is not set up yet, so reminders cannot be sent: an owner or admin can add a mail server in Settings → Integrations.', HttpStatus.CONFLICT);
      return { sent: 0, failed: 0, skipped: 0 };
    }
    const stages = this.stagesOf(doc);
    const o = await this.store.collection(organizations).findById(orgId);
    const business = o?.name ?? 'Accounts';
    const { customers } = await this.due(orgId, today);
    const counts = { sent: 0, failed: 0, skipped: 0 };
    for (const c of customers.slice(0, MAX_PER_RUN)) {
      const step = stages[c.stage]!;
      const values = {
        customer: c.name,
        business,
        invoices: reminderInvoiceLines(c.invoices.map((i) => ({ ...i, contactId: c.contactId, currency: c.currency }))),
        total: c.total,
        currency: c.currency,
        daysOverdue: c.daysOverdue,
      };
      const subject = renderReminder(step.subject, values).slice(0, 400);
      const body = renderReminder(step.body, values);
      let status: SequenceReminderDoc['status'] = 'SENT';
      let reason: string | null = null;
      if (!c.email) {
        status = 'SKIPPED';
        reason = 'The customer has no email address';
      } else {
        const d = await this.communication.check(orgId, [c.email], { source: 'AUTOMATION', toContact: true }, actor?.id ?? null);
        if (!d.allowed) {
          status = 'SKIPPED';
          reason = d.reason;
        }
      }
      // A skipped customer is recorded once a day at most, so the history is not flooded.
      if (status === 'SKIPPED') {
        const since = new Date(Date.parse(`${today}T00:00:00+05:30`));
        const already = await runInOrg(orgId, () => this.store.collection(sequenceReminders).findOne({ contactId: c.contactId, stage: c.stage, status: 'SKIPPED', createdAt: { $gte: since } }));
        if (already) continue;
      }
      const id = crypto.randomUUID();
      if (status === 'SENT') {
        const res = await this.mailer.send(orgId, {
          to: [c.email!],
          subject,
          text: body,
          messageId: `<${id}@talk2tax.reminders>`,
          headers: { 'X-T2T-Reminder-Sequence': id },
          context: { source: 'AUTOMATION', toContact: true },
        });
        if (!res.ok) {
          status = 'FAILED';
          reason = (res.error ?? 'The mail server refused the message').slice(0, 500);
        }
      }
      const row = await runInOrg(orgId, () =>
        this.store.collection(sequenceReminders).insertOne({
          id,
          contactId: c.contactId,
          stage: c.stage,
          stageDays: step.days,
          tone: step.tone,
          documentIds: c.invoices.map((i) => i.documentId),
          invoiceNumbers: c.invoices.map((i) => i.number),
          currency: c.currency,
          total: c.total,
          toEmail: c.email,
          subject,
          body,
          status,
          reason,
          sentById: actor?.id ?? null,
          createdAt: new Date(),
        }),
      );
      await this.prisma.$transaction((tx) =>
        this.audit.append(tx, {
          orgId,
          actorId: actor?.id ?? null,
          action: status === 'SENT' ? 'reminder_sequence.reminder_sent' : status === 'FAILED' ? 'reminder_sequence.reminder_failed' : 'reminder_sequence.reminder_skipped',
          entityType: 'sequence_reminder',
          entityId: row.id,
          data: { contactId: c.contactId, stage: c.stage + 1, tone: step.tone, invoices: c.invoices.map((i) => i.number), total: c.total, currency: c.currency, reason },
        }),
      );
      counts[status === 'SENT' ? 'sent' : status === 'FAILED' ? 'failed' : 'skipped']++;
    }
    return counts;
  }

  async sendNow(org: OrgContext, actor: Actor) {
    const result = await this.run(org.id, actor);
    return { result, ...(await this.overview(org)) };
  }

  /** The background runner: every organisation with its sequence on. */
  async runAll(today = todayIst()) {
    const on = await runAsSystem(() => this.store.collection(reminderSequences).find({ enabled: true }, { limit: 5000 }));
    const total = { organisations: on.length, sent: 0, failed: 0, skipped: 0 };
    for (const s of on) {
      try {
        const r = await runAsSystem(() => this.run(s.orgId, null, today));
        total.sent += r.sent;
        total.failed += r.failed;
        total.skipped += r.skipped;
      } catch (e) {
        this.log.error(`Reminder sequence for ${s.orgId} stopped: ${(e as Error).message}`);
      }
    }
    return total;
  }

  // ------------------------------------------------------------------ replies

  async replies(orgId: string, today = todayIst(), contactId?: string) {
    const rows = await runInOrg(orgId, () => this.store.collection(customerReplies).find(contactId ? { contactId } : {}, { sort: { createdAt: -1 }, limit: 100 }));
    const names = await this.contactNames(
      orgId,
      rows.map((r) => r.contactId),
    );
    const owed = await this.owedBy(orgId, [...new Set(rows.filter((r) => r.kind === 'PROMISED_TO_PAY').map((r) => r.contactId))]);
    const people = await this.people(rows.map((r) => r.recordedById));
    return rows.map((r) => this.viewReply(r, names, owed, people, today));
  }

  private viewReply(r: CustomerReplyDoc, names: Map<string, string>, owed: Map<string, string>, people: Map<string, string>, today: string) {
    return {
      id: r.id,
      contactId: r.contactId,
      customer: names.get(r.contactId) ?? 'Unknown customer',
      kind: r.kind,
      promisedFor: r.promisedFor,
      promise: r.kind === 'PROMISED_TO_PAY' && r.promisedFor ? promiseOutcome({ until: r.promisedFor }, owed.get(r.contactId) ?? '0.00', today) : null,
      note: r.note,
      recordedBy: people.get(r.recordedById) ?? null,
      createdAt: r.createdAt.toISOString(),
    };
  }

  /** What each customer still owes on overdue invoices today, in any currency added up (only zero or not matters here). */
  private async owedBy(orgId: string, contactIds: string[]) {
    if (!contactIds.length) return new Map<string, string>();
    const today = todayIst();
    const docs = await this.prisma.document.findMany({
      where: { orgId, kind: 'INVOICE', status: 'POSTED', contactId: { in: contactIds }, dueDate: { lt: toDbDate(today) } },
      select: { id: true, contactId: true, total: true },
    });
    const out = new Map<string, string>();
    for (const d of await withOpen(this.prisma, orgId, docs)) out.set(d.contactId, new D(out.get(d.contactId) ?? '0').plus(d.open.toString()).toFixed(2));
    return out;
  }

  private async people(ids: string[]) {
    const unique = [...new Set(ids)];
    const rows = unique.length ? await this.prisma.user.findMany({ where: { id: { in: unique } }, select: { id: true, name: true } }) : [];
    return new Map(rows.map((u) => [u.id, u.name]));
  }

  async recordReply(org: OrgContext, actor: Actor, input: { contactId: string; kind: ReplyKind; promisedFor: string | null; note: string }) {
    const today = todayIst();
    const issues = replyIssues({ kind: input.kind, promisedFor: input.promisedFor, note: input.note }, today);
    if (issues.length) throw new DomainError('VALIDATION_FAILED', issues[0]!, HttpStatus.UNPROCESSABLE_ENTITY, { issues });
    const contact = await this.prisma.contact.findFirst({ where: { orgId: org.id, id: input.contactId, isCustomer: true }, select: { id: true, name: true } });
    if (!contact) throw new DomainError('NOT_FOUND', 'Customer not found', HttpStatus.NOT_FOUND);
    const row = await runInOrg(org.id, () =>
      this.store
        .collection(customerReplies)
        .insertOne({ contactId: contact.id, kind: input.kind, promisedFor: input.promisedFor, note: input.note.trim(), recordedById: actor.id, createdAt: new Date() }),
    );
    await this.prisma.$transaction((tx) =>
      this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: 'customer_reply.recorded',
        entityType: 'contact',
        entityId: contact.id,
        data: { kind: input.kind, promisedFor: input.promisedFor },
      }),
    );
    return (await this.replies(org.id, today, contact.id)).find((r) => r.id === row.id)!;
  }
}
