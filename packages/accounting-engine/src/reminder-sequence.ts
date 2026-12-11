/**
 * Reminder sequences (AR-024): stages of payment reminders sent as invoices get older, each with
 * its own tone and wording, sent once per invoice per stage; and the customer's replies (a promise
 * to pay, a dispute, "already paid") recorded so a reminder waits while a promise stands.
 * Pure functions; the API reads the books and sends the emails.
 */
import { daysBetween } from './documents';
import { D } from './money';

export const REMINDER_TONES = ['FRIENDLY', 'FIRM', 'FINAL'] as const;
export type ReminderTone = (typeof REMINDER_TONES)[number];

export interface ReminderStep {
  /** Days after the due date this stage is reached. */
  days: number;
  tone: ReminderTone;
  subject: string;
  body: string;
}

export const REMINDER_MAX_STAGES = 5;
export const REMINDER_PLACEHOLDERS = ['{customer}', '{business}', '{invoices}', '{total}', '{currency}', '{days_overdue}'] as const;

export const DEFAULT_REMINDER_STAGES: ReminderStep[] = [
  {
    days: 3,
    tone: 'FRIENDLY',
    subject: 'Friendly reminder: {currency} {total} overdue',
    body: 'Dear {customer},\n\nA quick reminder that the following invoices are now past their due date:\n\n{invoices}\n\nTotal still to pay: {currency} {total}.\n\nIf you have already paid, thank you, and please ignore this email. If anything is wrong with an invoice, reply and let us know.\n\nRegards,\nAccounts team, {business}',
  },
  {
    days: 15,
    tone: 'FIRM',
    subject: 'Second reminder: {currency} {total} overdue',
    body: 'Dear {customer},\n\nWe have not yet received payment for these invoices, now up to {days_overdue} days overdue:\n\n{invoices}\n\nTotal still to pay: {currency} {total}.\n\nPlease arrange payment this week, or reply to tell us when it will be paid.\n\nRegards,\nAccounts team, {business}',
  },
  {
    days: 30,
    tone: 'FINAL',
    subject: 'Final reminder: {currency} {total} overdue',
    body: 'Dear {customer},\n\nThese invoices are now up to {days_overdue} days overdue and remain unpaid despite earlier reminders:\n\n{invoices}\n\nTotal still to pay: {currency} {total}.\n\nPlease pay now, or reply today so we can agree a date.\n\nRegards,\nAccounts team, {business}',
  },
];

/** Problems with a sequence; empty when it can be saved. */
export function reminderStepIssues(stages: readonly ReminderStep[]): string[] {
  const issues: string[] = [];
  if (stages.length < 1) issues.push('Add at least one stage');
  if (stages.length > REMINDER_MAX_STAGES) issues.push(`Use at most ${REMINDER_MAX_STAGES} stages`);
  stages.forEach((s, i) => {
    const n = `Stage ${i + 1}`;
    if (!Number.isInteger(s.days) || s.days < 1 || s.days > 365) issues.push(`${n}: days overdue must be a whole number from 1 to 365`);
    if (i > 0 && s.days <= stages[i - 1]!.days) issues.push(`${n}: each stage must start later than the one before`);
    if (!REMINDER_TONES.includes(s.tone)) issues.push(`${n}: choose a tone`);
    if (!s.subject.trim() || s.subject.length > 150) issues.push(`${n}: the subject must be 1 to 150 characters`);
    if (!s.body.trim() || s.body.length > 4000) issues.push(`${n}: the message must be 1 to 4000 characters`);
    if (!s.body.includes('{invoices}')) issues.push(`${n}: the message must list the invoices with {invoices}`);
    for (const token of placeholdersIn(`${s.subject}\n${s.body}`))
      if (!(REMINDER_PLACEHOLDERS as readonly string[]).includes(token)) issues.push(`${n}: ${token} is not a placeholder Talk2Tax fills in`);
  });
  return issues;
}

/** The {words} in a text, read character by character (no regular expression on user text). */
function placeholdersIn(text: string): string[] {
  const out: string[] = [];
  let open = -1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '{') open = i;
    else if (c === '}' && open >= 0) {
      const inner = text.slice(open + 1, i);
      if (inner.length > 0 && inner.length <= 30 && [...inner].every((ch) => (ch >= 'a' && ch <= 'z') || ch === '_')) out.push(`{${inner}}`);
      open = -1;
    } else if (c === '\n') open = -1;
  }
  return out;
}

export interface ReminderValues {
  customer: string;
  business: string;
  invoices: string;
  total: string;
  currency: string;
  daysOverdue: number;
}

/** Fills the placeholders; anything else in the text is left exactly as written. */
export function renderReminder(template: string, v: ReminderValues): string {
  const map: Record<(typeof REMINDER_PLACEHOLDERS)[number], string> = {
    '{customer}': v.customer,
    '{business}': v.business,
    '{invoices}': v.invoices,
    '{total}': v.total,
    '{currency}': v.currency,
    '{days_overdue}': String(v.daysOverdue),
  };
  let out = template;
  for (const [k, val] of Object.entries(map)) out = out.split(k).join(val);
  return out;
}

export interface ReminderInvoice {
  documentId: string;
  contactId: string;
  number: string;
  dueDate: string;
  /** Still to pay, in the invoice's currency. */
  balance: string;
  currency: string;
}

export interface ReminderSent {
  documentId: string;
  /** Index of the stage sent (0 = first). */
  stage: number;
}

export interface ReminderPromise {
  contactId: string;
  /** The customer said they would pay by this date; reminders wait until the day after. */
  until: string;
}

export interface ReminderDue {
  contactId: string;
  stage: number;
  currency: string;
  /** Every overdue invoice of the customer in that currency, oldest first. */
  invoices: (ReminderInvoice & { daysOverdue: number })[];
  total: string;
  daysOverdue: number;
}

/** The stage an invoice this many days overdue has reached, or -1 before the first. */
export function reminderStepReached(stages: readonly ReminderStep[], daysOverdue: number): number {
  let reached = -1;
  stages.forEach((s, i) => {
    if (daysOverdue >= s.days) reached = i;
  });
  return reached;
}

/**
 * Who gets a reminder today, and at which stage: an invoice is due a stage once it is that many
 * days overdue and no reminder at that stage (or a later one) has gone for it. One email per
 * customer and currency, at the highest stage due, listing every overdue invoice. A customer with
 * a promise to pay that has not passed is left alone.
 */
export function remindersDue(input: {
  stages: readonly ReminderStep[];
  invoices: readonly ReminderInvoice[];
  sent: readonly ReminderSent[];
  promises: readonly ReminderPromise[];
  today: string;
}): ReminderDue[] {
  const { stages, today } = input;
  const sentMax = new Map<string, number>();
  for (const s of input.sent) sentMax.set(s.documentId, Math.max(sentMax.get(s.documentId) ?? -1, s.stage));
  const promised = new Set(input.promises.filter((p) => p.until >= today).map((p) => p.contactId));
  const groups = new Map<string, (ReminderInvoice & { daysOverdue: number })[]>();
  for (const inv of input.invoices) {
    const days = daysBetween(inv.dueDate, today);
    if (days < 1 || !new D(inv.balance).gt(0) || promised.has(inv.contactId)) continue;
    const key = `${inv.contactId}|${inv.currency}`;
    groups.set(key, [...(groups.get(key) ?? []), { ...inv, daysOverdue: days }]);
  }
  const out: ReminderDue[] = [];
  for (const list of groups.values()) {
    let stage = -1;
    for (const inv of list) {
      const reached = reminderStepReached(stages, inv.daysOverdue);
      if (reached > (sentMax.get(inv.documentId) ?? -1)) stage = Math.max(stage, reached);
    }
    if (stage < 0) continue;
    const invoices = [...list].sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.number.localeCompare(b.number));
    out.push({
      contactId: invoices[0]!.contactId,
      stage,
      currency: invoices[0]!.currency,
      invoices,
      total: invoices.reduce((s, i) => s.plus(i.balance), new D(0)).toFixed(2),
      daysOverdue: Math.max(...invoices.map((i) => i.daysOverdue)),
    });
  }
  return out.sort((a, b) => b.stage - a.stage || b.daysOverdue - a.daysOverdue || a.contactId.localeCompare(b.contactId));
}

/** The invoice lines a reminder lists. */
export function reminderInvoiceLines(invoices: readonly (ReminderInvoice & { daysOverdue: number })[]): string {
  return invoices.map((i) => `- ${i.number}, due ${i.dueDate} (${i.daysOverdue} day${i.daysOverdue === 1 ? '' : 's'} overdue): ${i.currency} ${new D(i.balance).toFixed(2)}`).join('\n');
}

export const REPLY_KINDS = ['PROMISED_TO_PAY', 'DISPUTED', 'ALREADY_PAID', 'OTHER'] as const;
export type ReplyKind = (typeof REPLY_KINDS)[number];

/** Problems with a recorded reply; empty when it can be saved. */
export function replyIssues(r: { kind: ReplyKind; promisedFor: string | null; note: string }, today: string): string[] {
  const issues: string[] = [];
  if (!REPLY_KINDS.includes(r.kind)) issues.push('Choose what the customer said');
  if (r.kind === 'PROMISED_TO_PAY') {
    if (!r.promisedFor) issues.push('Enter the date the customer promised to pay by');
    else if (r.promisedFor < today) issues.push('A promise to pay is for today or later');
    else if (daysBetween(today, r.promisedFor) > 90) issues.push('A promise to pay more than 90 days away is a payment plan: set one up instead');
  } else if (r.promisedFor) issues.push('Only a promise to pay has a date');
  if (r.note.length > 1000) issues.push('Keep the note under 1000 characters');
  if (r.kind !== 'PROMISED_TO_PAY' && !r.note.trim()) issues.push('Add a note with what the customer said');
  return issues;
}

/** Whether a promise was kept: paid in full by the date, broken once the date passed with money still owed. */
export function promiseOutcome(p: { until: string }, stillOwed: string, today: string): 'OPEN' | 'KEPT' | 'BROKEN' {
  if (!new D(stillOwed).gt(0)) return 'KEPT';
  return today > p.until ? 'BROKEN' : 'OPEN';
}
