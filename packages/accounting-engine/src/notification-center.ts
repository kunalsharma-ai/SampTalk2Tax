/**
 * The notification center (DS-019/DS-020): one list of what needs a person's attention, drawn from
 * their open tasks, approvals they can give and the organisation's active alerts. Pure: callers
 * read each source with the person's permissions and pass the rows in.
 */
export const NOTICE_KINDS = ['ALERT', 'APPROVAL', 'TASK'] as const;
export type NoticeKind = (typeof NOTICE_KINDS)[number];
export type NoticeLevel = 'critical' | 'warning' | 'info';

export interface Notice {
  kind: NoticeKind;
  /** The source record's id. */
  id: string;
  title: string;
  detail: string | null;
  level: NoticeLevel;
  /** When it last needed attention (ISO instant): an alert's last sighting, a request's time, a task's creation. */
  at: string;
  /** Path inside the organisation, starting with "/". */
  href: string;
}

const LEVEL_ORDER: Record<NoticeLevel, number> = { critical: 0, warning: 1, info: 2 };

/**
 * Newest first, and within the same moment the more serious first. `unread` counts the notices that
 * arrived after `seenAt` (all of them when the person has never opened the center).
 */
export function notificationCenter(notices: readonly Notice[], seenAt: string | null, limit = 30) {
  const seen = seenAt ? Date.parse(seenAt) : Number.NEGATIVE_INFINITY;
  const sorted = [...notices].sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || a.id.localeCompare(b.id)); // not money
  const items = sorted.slice(0, Math.max(1, limit)).map((n) => ({ ...n, unread: Date.parse(n.at) > seen }));
  const unread = sorted.filter((n) => Date.parse(n.at) > seen).length;
  const counts = Object.fromEntries(NOTICE_KINDS.map((k) => [k, notices.filter((n) => n.kind === k).length])) as Record<NoticeKind, number>;
  return { items, unread, total: notices.length, counts, critical: notices.filter((n) => n.level === 'critical').length };
}

/** An alert's severity as a notice level. */
export function alertLevel(severity: string): NoticeLevel {
  return severity === 'CRITICAL' ? 'critical' : severity === 'WARNING' ? 'warning' : 'info';
}

/** A task is critical when overdue, a warning when due today, otherwise information. */
export function taskLevel(dueDate: string | null, today: string): NoticeLevel {
  if (!dueDate) return 'info';
  return dueDate < today ? 'critical' : dueDate === today ? 'warning' : 'info';
}
