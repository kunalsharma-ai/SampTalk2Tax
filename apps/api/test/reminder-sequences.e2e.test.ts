import { addDays } from '@talk2tax/accounting-engine';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startSmtpStandIn, type SmtpStandIn } from '../../../test-support/smtp-stand-in.mjs';
import { withLease } from '../src/db/counters';
import { ReminderSequencesService } from '../src/reminder-sequences/reminder-sequences.service';
import { bootApp, createOrg, Ctx, registerUser, TestUser, today } from './helpers';

/**
 * AR-024 reminder sequences against the real API, database and SMTP: friendly, firm and final
 * reminders sent as invoices get older, each stage once per invoice, one email per customer;
 * disputed invoices, customers without email or who opted out are left out; a promise to pay
 * holds reminders until its date and is judged kept or broken; the background runner sends only
 * for organisations that turned the sequence on.
 */
const T = today();
let ctx: Ctx;
let noMail: Ctx;
let smtp: SmtpStandIn;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let S: string;
const c: Record<string, string> = {};
const inv: Record<string, string> = {};

const invoice = async (key: string, who: string, amount: string, dueDate: string) => {
  const d = (
    await ctx
      .http()
      .post(`${org.base}/sales/documents`)
      .set(owner.auth)
      .send({
        kind: 'INVOICE',
        contactId: c[who],
        issueDate: addDays(dueDate, -15) < T ? addDays(dueDate, -15) : T,
        dueDate,
        reference: `PO-${key}`,
        post: true,
        lines: [{ accountId: org.acc['4100'], quantity: '1', unitPrice: amount }],
      })
      .expect(201)
  ).body;
  inv[key] = d.number;
  return d.id as string;
};
const overview = async () => (await ctx.http().get(`${S}/sequence`).set(owner.auth).expect(200)).body;
const send = async () => (await ctx.http().post(`${S}/sequence/send`).set(owner.auth).expect(200)).body;

beforeAll(async () => {
  smtp = await startSmtpStandIn();
  ctx = await bootApp({ SMTP_URL: smtp.url, EMAIL_FROM: 'Talk2Tax <robot@talk2tax.test>' });
  noMail = await bootApp({ SMTP_URL: '', EMAIL_FROM: '' });
  owner = await registerUser(ctx, 'Sequence Owner');
  viewer = await registerUser(ctx, 'Sequence Viewer');
  org = await createOrg(ctx, owner, { name: 'Sequence Test Pvt Ltd' });
  S = `${org.base}/collections`;
  await ctx.http().post(`${org.base}/members`).set(owner.auth).send({ email: viewer.email, role: 'VIEWER' }).expect(201);
  for (const [name, email] of [
    ['Amber Foods', 'ap@amber.test'],
    ['Birch Hotels', 'pay@birch.test'],
    ['Coral Stores', null],
    ['Delta Mills', 'ap@delta.test'],
    ['Elm Retail', 'ap@elm.test'],
  ] as const) {
    c[name] = (
      await ctx
        .http()
        .post(`${org.base}/contacts`)
        .set(owner.auth)
        .send({ name, isCustomer: true, ...(email ? { email } : {}) })
        .expect(201)
    ).body.id;
  }
  await invoice('amber-old', 'Amber Foods', '40000.00', addDays(T, -20));
  await invoice('amber-new', 'Amber Foods', '1500.50', addDays(T, -4));
  await invoice('birch', 'Birch Hotels', '9000.00', addDays(T, -35));
  await invoice('coral', 'Coral Stores', '5000.00', addDays(T, -10));
  await invoice('delta', 'Delta Mills', '7000.00', addDays(T, -1));
  await invoice('elm', 'Elm Retail', '3000.00', addDays(T, -12));
  const disputed = await invoice('birch-disputed', 'Birch Hotels', '2000.00', addDays(T, -50));
  await ctx.http().post(`${org.base}/sales/disputes`).set(owner.auth).send({ documentId: disputed, reason: 'QUALITY', description: 'Wrong items' }).expect(201);
  await ctx.http().post(`${org.base}/contacts/${c['Elm Retail']}/email-consent`).set(owner.auth).send({ status: 'OPTED_OUT', reason: 'Asked us by phone to stop emailing' }).expect(201);
}, 120_000);
afterAll(async () => {
  await ctx?.app.close();
  await noMail?.app.close();
  await smtp?.close();
});

describe('reminder sequences (AR-024)', () => {
  it('starts off, with a friendly, a firm and a final stage, and shows who is due which', async () => {
    const o = await overview();
    expect(o.enabled).toBe(false);
    expect(o.saved).toBe(false);
    expect(o.stages.map((s: { days: number; tone: string }) => [s.days, s.tone])).toEqual([
      [3, 'FRIENDLY'],
      [15, 'FIRM'],
      [30, 'FINAL'],
    ]);
    expect(o.due.customers.map((d: { name: string; tone: string; total: string; invoices: { number: string }[] }) => [d.name, d.tone, d.total, d.invoices.map((i) => i.number)])).toEqual([
      ['Birch Hotels', 'FINAL', '9000.00', [inv.birch]],
      ['Amber Foods', 'FIRM', '41500.50', [inv['amber-old'], inv['amber-new']]],
      ['Elm Retail', 'FRIENDLY', '3000.00', [inv.elm]],
      ['Coral Stores', 'FRIENDLY', '5000.00', [inv.coral]],
    ]);
    expect(o.due.notYetDue).toBe(1);
    await ctx.http().get(`${S}/sequence`).set(viewer.auth).expect(403);
  });

  it('checks the stages, and needs email to be turned on', async () => {
    const o = await overview();
    const bad = await ctx
      .http()
      .put(`${S}/sequence`)
      .set(owner.auth)
      .send({ enabled: true, stages: [{ ...o.stages[0], body: 'Please pay.' }] })
      .expect(422);
    expect(bad.body.message).toBe('Stage 1: the message must list the invoices with {invoices}');
    const order = await ctx
      .http()
      .put(`${S}/sequence`)
      .set(owner.auth)
      .send({ enabled: true, stages: [o.stages[1], o.stages[0]] })
      .expect(422);
    expect(order.body.message).toBe('Stage 2: each stage must start later than the one before');
    const other = await createOrg(noMail, owner, { name: 'No Mail Sequence Ltd' });
    const off = await noMail.http().put(`${other.base}/collections/sequence`).set(owner.auth).send({ enabled: true, stages: o.stages }).expect(409);
    expect(off.body.error).toBe('EMAIL_NOT_SET_UP');
  });

  it('sends one reminder per customer at the stage due, and records who was left out and why', async () => {
    const o = await overview();
    const stages = [...o.stages];
    stages[0] = { ...stages[0], subject: 'Reminder from {business}: {currency} {total}' };
    const saved = (await ctx.http().put(`${S}/sequence`).set(owner.auth).send({ enabled: true, stages }).expect(200)).body;
    expect(saved.enabled).toBe(true);
    const r = await send();
    expect(r.result).toEqual({ sent: 2, failed: 0, skipped: 2, busy: false });
    expect(smtp.messages.map((m) => m.to[0]).sort()).toEqual(['ap@amber.test', 'pay@birch.test']);
    const amber = smtp.messages.find((m) => m.to[0] === 'ap@amber.test')!;
    expect(amber.subject).toBe('Second reminder: INR 41500.50 overdue');
    expect(amber.text).toContain(`- ${inv['amber-old']}, due ${addDays(T, -20)} (20 days overdue): INR 40000.00`);
    expect(amber.text).toContain('Accounts team, Sequence Test Pvt Ltd');
    const birch = smtp.messages.find((m) => m.to[0] === 'pay@birch.test')!;
    expect(birch.subject).toBe('Final reminder: INR 9000.00 overdue');
    expect(birch.text).not.toContain(inv['birch-disputed']);
    const byCustomer = Object.fromEntries(r.reminders.map((x: { customer: string; status: string; reason: string | null }) => [x.customer, [x.status, x.reason]]));
    expect(byCustomer).toEqual({
      'Amber Foods': ['SENT', null],
      'Birch Hotels': ['SENT', null],
      'Coral Stores': ['SKIPPED', 'The customer has no email address'],
      'Elm Retail': ['SKIPPED', 'Elm Retail has opted out of email'],
    });
  });

  it('sends each stage only once per invoice, and does not repeat a skip the same day', async () => {
    const before = smtp.messages.length;
    const r = await send();
    expect(r.result).toEqual({ sent: 0, failed: 0, skipped: 0, busy: false });
    expect(smtp.messages.length).toBe(before);
    expect(r.due.customers.map((d: { name: string }) => d.name)).toEqual(['Elm Retail', 'Coral Stores']);
  });

  it('holds reminders while a promise to pay stands, and judges it', async () => {
    const bad = await ctx.http().post(`${S}/replies`).set(owner.auth).send({ contactId: c['Coral Stores'], kind: 'PROMISED_TO_PAY' }).expect(422);
    expect(bad.body.message).toBe('Enter the date the customer promised to pay by');
    const promise = (
      await ctx
        .http()
        .post(`${S}/replies`)
        .set(owner.auth)
        .send({ contactId: c['Coral Stores'], kind: 'PROMISED_TO_PAY', promisedFor: addDays(T, 5), note: 'Will pay after month end' })
        .expect(201)
    ).body;
    expect(promise).toMatchObject({ customer: 'Coral Stores', kind: 'PROMISED_TO_PAY', promise: 'OPEN', recordedBy: 'Sequence Owner' });
    await ctx.http().post(`${S}/replies`).set(owner.auth).send({ contactId: c['Birch Hotels'], kind: 'DISPUTED', note: 'Says the old invoice had the wrong rate' }).expect(201);
    const o = await overview();
    expect(o.due.customers.map((d: { name: string }) => d.name)).toEqual(['Elm Retail']);
    expect(o.replies.map((x: { customer: string; kind: string }) => [x.customer, x.kind])).toEqual([
      ['Birch Hotels', 'DISPUTED'],
      ['Coral Stores', 'PROMISED_TO_PAY'],
    ]);
    // Once the date passes with money owed, the promise is broken and reminders resume.
    const svc = ctx.app.get(ReminderSequencesService);
    const later = await svc.replies(org.orgId, addDays(T, 6));
    expect(later.find((x) => x.customer === 'Coral Stores')!.promise).toBe('BROKEN');
    const replies = await ctx.http().get(`${S}/replies?contactId=${c['Coral Stores']}`).set(owner.auth).expect(200);
    expect(replies.body).toHaveLength(1);
  });

  it('the background runner sends for organisations that turned the sequence on, as invoices reach the next stage', async () => {
    const svc = ctx.app.get(ReminderSequencesService);
    const before = smtp.messages.length;
    // While another sender holds the organisation (a second server), nothing is sent twice.
    const held = await withLease(`reminder-sequence:${org.orgId}`, 60, null, () => svc.run(org.orgId, null, addDays(T, 16)));
    expect(held).toEqual({ sent: 0, failed: 0, skipped: 0, busy: true });
    expect(smtp.messages.length).toBe(before);
    // Sixteen days on, Delta's invoice has reached the second stage and Amber's newest the first is long covered.
    const r = await svc.runAll(addDays(T, 16));
    expect(r.sent).toBeGreaterThanOrEqual(1);
    const fresh = smtp.messages.slice(before).map((m) => [m.to[0], m.subject]);
    expect(fresh).toContainEqual(['ap@delta.test', 'Second reminder: INR 7000.00 overdue']);
    expect(fresh.filter(([to]) => to === 'pay@birch.test')).toEqual([]);
    // Turned off, nothing goes in the background.
    const o = await overview();
    await ctx.http().put(`${S}/sequence`).set(owner.auth).send({ enabled: false, stages: o.stages }).expect(200);
    const n = smtp.messages.length;
    await svc.runAll(addDays(T, 40));
    expect(smtp.messages.length).toBe(n);
    const actions = (await ctx.prisma.auditEvent.findMany({ where: { orgId: org.orgId, action: { startsWith: 'reminder_sequence.' } } })).map((a) => a.action);
    expect(actions).toContain('reminder_sequence.saved');
    expect(actions).toContain('reminder_sequence.reminder_sent');
    expect(actions).toContain('reminder_sequence.reminder_skipped');
  });
});
