import { Injectable } from '@nestjs/common';
import { alertLevel, notificationCenter, taskLevel, type Notice } from '@talk2tax/accounting-engine';
import { hasPermission } from '@talk2tax/security';
import { AlertsService } from '../alerts/alerts.service';
import { ApprovalsService } from '../approvals/approvals.service';
import type { OrgContext } from '../auth/decorators';
import { todayIso } from '../common/dates';
import { DocumentStoreService } from '../common/document-store.service';
import { notificationReads } from '../db/collections/notification-reads';
import { TasksService } from '../tasks/tasks.service';

type Actor = { id: string };
const KIND_NAME: Record<string, string> = { INVOICE: 'Invoice', CREDIT_NOTE: 'Credit note', BILL: 'Bill', VENDOR_CREDIT: 'Vendor credit' };

/**
 * The notification center (DS-019/DS-020): the person's open tasks, approvals they can give now
 * and the organisation's active critical and warning alerts, each read with the person's own
 * permissions, newest first, with what arrived since they last looked counted as unread.
 */
@Injectable()
export class NotificationsService {
  constructor(
    private readonly store: DocumentStoreService,
    private readonly tasks: TasksService,
    private readonly approvals: ApprovalsService,
    private readonly alerts: AlertsService,
  ) {}

  private read(actor: Actor) {
    return this.store.collection(notificationReads).findOne({ userId: actor.id });
  }

  async center(org: OrgContext, actor: Actor) {
    const today = todayIso();
    const notices: Notice[] = [];
    const sources: string[] = [];
    if (hasPermission(org.role, 'tasks.use')) {
      sources.push('TASK');
      const { tasks } = await this.tasks.list(org, actor, { scope: 'mine', status: 'OPEN' });
      for (const t of tasks) {
        notices.push({ kind: 'TASK', id: t.id, title: t.title, detail: t.dueDate ? `Due ${t.dueDate}` : null, level: taskLevel(t.dueDate, today), at: t.createdAt, href: t.link?.path ?? '/tasks' });
      }
    }
    if (hasPermission(org.role, 'approvals.decide')) {
      sources.push('APPROVAL');
      const { items } = await this.approvals.list(org, actor, { status: 'PENDING', limit: 200, offset: 0 });
      for (const a of items.filter((x) => x.canApprove)) {
        const path = a.documentKind === 'INVOICE' || a.documentKind === 'CREDIT_NOTE' ? 'sales/invoices' : 'purchases/bills';
        notices.push({
          kind: 'APPROVAL',
          id: a.id,
          title: `Approve ${KIND_NAME[a.documentKind] ?? 'document'} ${a.documentNumber ?? '(draft)'}${a.contactName ? ` for ${a.contactName}` : ''}`,
          detail: `${a.total} · asked by ${a.requestedBy ?? 'someone'}`,
          level: 'warning',
          at: a.requestedAt,
          href: `/${path}/${a.documentId}`,
        });
      }
    }
    if (hasPermission(org.role, 'reports.read')) {
      sources.push('ALERT');
      const { alerts } = await this.alerts.list(org.id, { status: 'ACTIVE', fresh: false });
      for (const a of alerts.filter((x) => x.severity === 'CRITICAL' || x.severity === 'WARNING')) {
        notices.push({ kind: 'ALERT', id: a.id, title: a.title, detail: a.summary, level: alertLevel(a.severity), at: a.lastSeenAt, href: `/alerts?alert=${a.id}` });
      }
    }
    const seen = await this.read(actor);
    return { ...notificationCenter(notices, seen?.seenAt.toISOString() ?? null), seenAt: seen?.seenAt.toISOString() ?? null, sources };
  }

  /** Marks everything up to now as seen. Never moves the mark backwards. */
  async markSeen(org: OrgContext, actor: Actor) {
    const now = new Date();
    const mark = () => this.store.collection(notificationReads).updateOne({ userId: actor.id }, { $max: { seenAt: now }, $set: { updatedAt: now } }, { upsert: true });
    try {
      await mark();
    } catch {
      // Two tabs created the mark at the same moment: the row exists now, so move it forward.
      await mark();
    }
    return this.center(org, actor);
  }
}
