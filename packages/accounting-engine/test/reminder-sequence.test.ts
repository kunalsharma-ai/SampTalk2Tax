import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REMINDER_STAGES,
  promiseOutcome,
  reminderInvoiceLines,
  reminderStepIssues,
  reminderStepReached,
  remindersDue,
  renderReminder,
  replyIssues,
  type ReminderInvoice,
} from '../src/reminder-sequence';

const TODAY = '2026-12-09';
const inv = (id: string, contactId: string, dueDate: string, balance = '100.00', currency = 'INR'): ReminderInvoice => ({ documentId: id, contactId, number: `INV-${id}`, dueDate, balance, currency });

describe('reminder sequences (AR-024)', () => {
  it('starts with a friendly, a firm and a final reminder that pass their own checks', () => {
    expect(DEFAULT_REMINDER_STAGES.map((s) => [s.days, s.tone])).toEqual([
      [3, 'FRIENDLY'],
      [15, 'FIRM'],
      [30, 'FINAL'],
    ]);
    expect(reminderStepIssues(DEFAULT_REMINDER_STAGES)).toEqual([]);
  });

  it('checks stages', () => {
    const s = DEFAULT_REMINDER_STAGES[0]!;
    expect(reminderStepIssues([])).toEqual(['Add at least one stage']);
    expect(reminderStepIssues([s, { ...s, days: 3 }])).toContain('Stage 2: each stage must start later than the one before');
    expect(reminderStepIssues([{ ...s, days: 0 }])).toContain('Stage 1: days overdue must be a whole number from 1 to 365');
    expect(reminderStepIssues([{ ...s, body: 'Please pay.' }])).toContain('Stage 1: the message must list the invoices with {invoices}');
    expect(reminderStepIssues([{ ...s, subject: 'Pay {amount}' }])).toContain('Stage 1: {amount} is not a placeholder Talk2Tax fills in');
    expect(reminderStepIssues(Array.from({ length: 6 }, (_, i) => ({ ...s, days: i + 1 })))).toContain('Use at most 5 stages');
  });

  it('fills only the placeholders it knows', () => {
    const out = renderReminder('Dear {customer}, {currency} {total} from {business}; {days_overdue} days. {other}', {
      customer: 'Acme',
      business: 'Us',
      invoices: '',
      total: '10.00',
      currency: 'INR',
      daysOverdue: 4,
    });
    expect(out).toBe('Dear Acme, INR 10.00 from Us; 4 days. {other}');
  });

  it('works out the stage an invoice has reached', () => {
    expect([1, 3, 14, 15, 29, 30, 400].map((d) => reminderStepReached(DEFAULT_REMINDER_STAGES, d))).toEqual([-1, 0, 0, 1, 1, 2, 2]);
  });

  it('sends each stage once per invoice, one email per customer at the highest stage due', () => {
    const invoices = [inv('a', 'c1', '2026-12-05'), inv('b', 'c1', '2026-11-20', '250.50'), inv('c', 'c2', '2026-12-08'), inv('d', 'c3', '2026-11-01'), inv('e', 'c4', '2026-12-01', '0.00')];
    const due = remindersDue({ stages: DEFAULT_REMINDER_STAGES, invoices, sent: [], promises: [], today: TODAY });
    expect(due.map((d) => [d.contactId, d.stage, d.total, d.daysOverdue])).toEqual([
      ['c3', 2, '100.00', 38],
      ['c1', 1, '350.50', 19],
    ]);
    expect(due[1]!.invoices.map((i) => i.number)).toEqual(['INV-b', 'INV-a']);
    // Once the firm reminder went for b (and a was covered by it), c1 waits for a later stage.
    const after = remindersDue({
      stages: DEFAULT_REMINDER_STAGES,
      invoices,
      sent: [
        { documentId: 'a', stage: 1 },
        { documentId: 'b', stage: 1 },
        { documentId: 'd', stage: 2 },
      ],
      promises: [],
      today: TODAY,
    });
    expect(after).toEqual([]);
    // A new invoice reaching the first stage brings the customer back, listing all overdue invoices.
    const later = remindersDue({
      stages: DEFAULT_REMINDER_STAGES,
      invoices: [...invoices, inv('f', 'c1', '2026-12-06')],
      sent: [
        { documentId: 'a', stage: 1 },
        { documentId: 'b', stage: 1 },
      ],
      promises: [],
      today: TODAY,
    });
    expect(later.find((d) => d.contactId === 'c1')).toMatchObject({ stage: 0, total: '450.50' });
  });

  it('waits while a promise to pay stands, and keeps currencies apart', () => {
    const invoices = [inv('a', 'c1', '2026-11-01'), inv('b', 'c1', '2026-11-01', '50.00', 'USD')];
    expect(remindersDue({ stages: DEFAULT_REMINDER_STAGES, invoices, sent: [], promises: [{ contactId: 'c1', until: '2026-12-09' }], today: TODAY })).toEqual([]);
    const after = remindersDue({ stages: DEFAULT_REMINDER_STAGES, invoices, sent: [], promises: [{ contactId: 'c1', until: '2026-12-08' }], today: TODAY });
    expect(after.map((d) => [d.currency, d.total])).toEqual([
      ['INR', '100.00'],
      ['USD', '50.00'],
    ]);
  });

  it('lists the invoices', () => {
    const [d] = remindersDue({ stages: DEFAULT_REMINDER_STAGES, invoices: [inv('a', 'c1', '2026-12-08', '1200')], sent: [], promises: [], today: '2026-12-11' });
    expect(reminderInvoiceLines(d!.invoices)).toBe('- INV-a, due 2026-12-08 (3 days overdue): INR 1200.00');
  });

  it('checks a recorded reply and judges a promise', () => {
    expect(replyIssues({ kind: 'PROMISED_TO_PAY', promisedFor: '2026-12-20', note: '' }, TODAY)).toEqual([]);
    expect(replyIssues({ kind: 'PROMISED_TO_PAY', promisedFor: null, note: '' }, TODAY)).toEqual(['Enter the date the customer promised to pay by']);
    expect(replyIssues({ kind: 'PROMISED_TO_PAY', promisedFor: '2026-12-01', note: '' }, TODAY)).toEqual(['A promise to pay is for today or later']);
    expect(replyIssues({ kind: 'PROMISED_TO_PAY', promisedFor: '2027-06-01', note: '' }, TODAY)).toEqual(['A promise to pay more than 90 days away is a payment plan: set one up instead']);
    expect(replyIssues({ kind: 'DISPUTED', promisedFor: null, note: '' }, TODAY)).toEqual(['Add a note with what the customer said']);
    expect(replyIssues({ kind: 'ALREADY_PAID', promisedFor: '2026-12-20', note: 'Says paid by NEFT' }, TODAY)).toEqual(['Only a promise to pay has a date']);
    expect(promiseOutcome({ until: '2026-12-10' }, '0.00', TODAY)).toBe('KEPT');
    expect(promiseOutcome({ until: '2026-12-10' }, '5.00', TODAY)).toBe('OPEN');
    expect(promiseOutcome({ until: '2026-12-08' }, '5.00', TODAY)).toBe('BROKEN');
  });
});
