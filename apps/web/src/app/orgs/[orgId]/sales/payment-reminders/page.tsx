'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Select, Stat, Table, Td, Textarea, Th, Tr } from '@talk2tax/ui';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ErrorAlert } from '@/components/budgets/error-alert';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { date } from '@/lib/format';
import { useOrg } from '@/lib/org';

type Tone = 'FRIENDLY' | 'FIRM' | 'FINAL';
type ReplyKind = 'PROMISED_TO_PAY' | 'DISPUTED' | 'ALREADY_PAID' | 'OTHER';
interface Stage {
  days: number;
  tone: Tone;
  subject: string;
  body: string;
}
interface DueCustomer {
  contactId: string;
  name: string;
  email: string | null;
  stage: number;
  stageDays: number;
  tone: Tone;
  currency: string;
  total: string;
  daysOverdue: number;
  invoices: { documentId: string; number: string; dueDate: string; balance: string; daysOverdue: number }[];
}
interface Reminder {
  id: string;
  contactId: string;
  customer: string;
  stage: number;
  tone: Tone;
  invoices: string[];
  currency: string;
  total: string;
  to: string | null;
  subject: string;
  body: string;
  status: 'SENT' | 'FAILED' | 'SKIPPED';
  reason: string | null;
  byRunner: boolean;
  createdAt: string;
}
interface Reply {
  id: string;
  contactId: string;
  customer: string;
  kind: ReplyKind;
  promisedFor: string | null;
  promise: 'OPEN' | 'KEPT' | 'BROKEN' | null;
  note: string;
  recordedBy: string | null;
  createdAt: string;
}
interface Overview {
  enabled: boolean;
  stages: Stage[];
  saved: boolean;
  updatedAt: string | null;
  canManage: boolean;
  mailReady: boolean;
  today: string;
  due: { customers: DueCustomer[]; notYetDue: number };
  reminders: Reminder[];
  replies: Reply[];
}

const TONES: Record<Tone, string> = { FRIENDLY: 'Friendly', FIRM: 'Firm', FINAL: 'Final' };
const TONE_BADGE: Record<Tone, 'positive' | 'warning' | 'negative'> = { FRIENDLY: 'positive', FIRM: 'warning', FINAL: 'negative' };
const STATUS: Record<Reminder['status'], { label: string; tone: 'positive' | 'negative' | 'neutral' }> = {
  SENT: { label: 'Sent', tone: 'positive' },
  FAILED: { label: 'Failed', tone: 'negative' },
  SKIPPED: { label: 'Skipped', tone: 'neutral' },
};
const KINDS: Record<ReplyKind, string> = { PROMISED_TO_PAY: 'Promised to pay', DISPUTED: 'Disputes the invoice', ALREADY_PAID: 'Says already paid', OTHER: 'Other reply' };
const PROMISE: Record<'OPEN' | 'KEPT' | 'BROKEN', { label: string; tone: 'accent' | 'positive' | 'negative' }> = {
  OPEN: { label: 'Promise open', tone: 'accent' },
  KEPT: { label: 'Promise kept', tone: 'positive' },
  BROKEN: { label: 'Promise broken', tone: 'negative' },
};
const PLACEHOLDERS = '{customer}, {business}, {invoices}, {total}, {currency}, {days_overdue}';

/** Payment reminder sequences (AR-024): staged reminders as invoices get older, and what customers said in reply. */
export default function PaymentRemindersPage() {
  const { org, orgId } = useOrg();
  const qc = useQueryClient();
  const key = ['reminder-sequence', orgId];
  const q = useQuery({ queryKey: key, queryFn: () => api<Overview>(`/v1/orgs/${orgId}/collections/sequence`) });
  const customers = useQuery({ queryKey: ['contacts', orgId, 'customers'], queryFn: () => api<{ id: string; name: string }[]>(`/v1/orgs/${orgId}/contacts?role=customer`) });
  const [stages, setStages] = useState<Stage[]>([]);
  const [enabled, setEnabled] = useState(false);
  const [reply, setReply] = useState<{ contactId: string; kind: ReplyKind; promisedFor: string; note: string }>({ contactId: '', kind: 'PROMISED_TO_PAY', promisedFor: '', note: '' });
  const [sent, setSent] = useState<{ sent: number; failed: number; skipped: number; busy: boolean } | null>(null);
  useEffect(() => {
    if (q.data) {
      setStages(q.data.stages);
      setEnabled(q.data.enabled);
    }
  }, [q.data]);
  const save = useMutation({
    mutationFn: () => api<Overview>(`/v1/orgs/${orgId}/collections/sequence`, { method: 'PUT', body: { enabled, stages } }),
    onSuccess: (d) => qc.setQueryData(key, d),
  });
  const send = useMutation({
    mutationFn: () => api<Overview & { result: { sent: number; failed: number; skipped: number; busy: boolean } }>(`/v1/orgs/${orgId}/collections/sequence/send`, { method: 'POST' }),
    onSuccess: ({ result, ...d }) => {
      setSent(result);
      qc.setQueryData(key, d);
    },
  });
  const record = useMutation({
    mutationFn: () =>
      api<Reply>(`/v1/orgs/${orgId}/collections/replies`, {
        method: 'POST',
        body: { contactId: reply.contactId, kind: reply.kind, promisedFor: reply.kind === 'PROMISED_TO_PAY' ? reply.promisedFor || null : null, note: reply.note },
      }),
    onSuccess: async () => {
      setReply({ contactId: '', kind: 'PROMISED_TO_PAY', promisedFor: '', note: '' });
      await qc.invalidateQueries({ queryKey: key });
    },
  });
  if (!org) return null;
  const d = q.data;
  const edit = (i: number, patch: Partial<Stage>) => setStages(stages.map((s, k) => (k === i ? { ...s, ...patch } : s)));
  const sentCount = d?.reminders.filter((r) => r.status === 'SENT').length ?? 0;
  const openPromises = d?.replies.filter((r) => r.promise === 'OPEN').length ?? 0;
  const broken = d?.replies.filter((r) => r.promise === 'BROKEN').length ?? 0;
  return (
    <>
      <PageHeader
        title="Payment reminders"
        description="Reminders emailed in stages as invoices get older: friendly, then firm, then final. Each customer gets one email at a time listing everything overdue, a promise to pay holds reminders until its date, and disputed invoices and customers who opted out of email are left out."
        actions={
          <Link className="text-sm text-accent hover:underline" href={`/orgs/${orgId}/sales/collections`}>
            Collections
          </Link>
        }
      />
      <ErrorAlert title="Could not load payment reminders" error={q.error} />
      {d ? (
        <>
          {!d.canManage ? null : !d.mailReady ? (
            <p className="mb-4 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm" role="status">
              Email is not set up yet, so reminders cannot be sent. An owner or admin can add a mail server in{' '}
              <Link className="text-accent hover:underline" href={`/orgs/${orgId}/settings/integrations`}>
                Integrations
              </Link>
              .
            </p>
          ) : null}
          <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Sequence" value={d.enabled ? 'On' : 'Off'} tone={d.enabled ? 'positive' : 'neutral'} sub={d.enabled ? 'Sent every hour in the background' : 'Only sent with Send now'} />
            <Stat
              label="Customers due a reminder"
              value={d.due.customers.length}
              tone={d.due.customers.length ? 'warning' : 'positive'}
              sub={`${d.due.notYetDue} overdue invoice${d.due.notYetDue === 1 ? '' : 's'} not at the first stage yet`}
            />
            <Stat label="Reminders sent (latest 50)" value={sentCount} />
            <Stat label="Promises to pay" value={openPromises} tone={broken ? 'negative' : 'accent'} sub={`${broken} broken`} />
          </div>
          <Card>
            <CardHeader
              title="Due a reminder today"
              description="Customers with an invoice that has reached a stage it has not had yet. The email goes at the highest stage reached and lists every overdue invoice not in dispute."
              actions={
                d.canManage ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      setSent(null);
                      send.mutate();
                    }}
                    loading={send.isPending}
                    disabled={!d.mailReady || !d.due.customers.length}
                  >
                    Send now
                  </Button>
                ) : null
              }
            />
            <div className="px-5 pt-4 empty:hidden">
              <ErrorAlert title="Reminders not sent" error={send.error} />
            </div>
            {sent ? (
              <p className="px-5 pt-4 text-sm" role="status">
                {sent.busy ? 'Reminders are being sent by another run right now; nothing more was sent.' : `Sent ${sent.sent}, failed ${sent.failed}, skipped ${sent.skipped}.`}
              </p>
            ) : null}
            {!d.due.customers.length ? (
              <EmptyState title="No reminders due">No customer has an overdue invoice that has reached a new stage today.</EmptyState>
            ) : (
              <Table aria-label="Customers due a reminder">
                <thead>
                  <Tr>
                    <Th>Customer</Th>
                    <Th>Stage</Th>
                    <Th numeric>Overdue</Th>
                    <Th numeric>Days overdue</Th>
                    <Th>Invoices</Th>
                    <Th>Email</Th>
                  </Tr>
                </thead>
                <tbody>
                  {d.due.customers.map((c) => (
                    <Tr key={c.contactId}>
                      <Td>
                        <Link className="text-accent hover:underline" href={`/orgs/${orgId}/sales/customers/${c.contactId}`}>
                          {c.name}
                        </Link>
                      </Td>
                      <Td>
                        <Badge tone={TONE_BADGE[c.tone]}>
                          {c.stage + 1}. {TONES[c.tone]}
                        </Badge>
                        <div className="text-xs text-fg-muted">From {c.stageDays} days overdue</div>
                      </Td>
                      <Td numeric>
                        <Money value={c.total} currency={c.currency} />
                      </Td>
                      <Td numeric>{c.daysOverdue}</Td>
                      <Td className="text-xs">{c.invoices.map((i) => `${i.number} (${i.daysOverdue} days)`).join(', ')}</Td>
                      <Td>{c.email ?? <span className="text-fg-muted">No email: will be skipped</span>}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
          <Card className="mt-6">
            <CardHeader title="Reminder stages" description={`Up to 5 stages, each a number of days overdue with its own tone and email. You can use ${PLACEHOLDERS} in the subject and the email.`} />
            {d.canManage ? (
              <form
                className="flex flex-col gap-4 p-5"
                onSubmit={(e) => {
                  e.preventDefault();
                  save.mutate();
                }}
              >
                <label className="inline-flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Send reminders automatically every hour
                </label>
                {stages.map((s, i) => (
                  <fieldset key={i} className="rounded-md border border-line p-3">
                    <legend className="px-1 text-sm font-medium">Stage {i + 1}</legend>
                    <div className="grid gap-3 sm:grid-cols-[10rem_10rem_1fr]">
                      <Field label={`Stage ${i + 1} days overdue`}>
                        {(p) => <Input {...p} type="number" min={1} max={365} value={s.days} onChange={(e) => edit(i, { days: Number(e.target.value) })} required />}
                      </Field>
                      <Field label={`Stage ${i + 1} tone`}>
                        {(p) => (
                          <Select {...p} value={s.tone} onChange={(e) => edit(i, { tone: e.target.value as Tone })}>
                            {(Object.keys(TONES) as Tone[]).map((t) => (
                              <option key={t} value={t}>
                                {TONES[t]}
                              </option>
                            ))}
                          </Select>
                        )}
                      </Field>
                      <Field label={`Stage ${i + 1} subject`}>{(p) => <Input {...p} value={s.subject} maxLength={150} onChange={(e) => edit(i, { subject: e.target.value })} required />}</Field>
                    </div>
                    <div className="mt-3">
                      <Field label={`Stage ${i + 1} email`}>{(p) => <Textarea {...p} rows={6} value={s.body} maxLength={4000} onChange={(e) => edit(i, { body: e.target.value })} required />}</Field>
                    </div>
                    {stages.length > 1 ? (
                      <Button type="button" size="sm" variant="ghost" className="mt-2" onClick={() => setStages(stages.filter((_, k) => k !== i))}>
                        Remove stage {i + 1}
                      </Button>
                    ) : null}
                  </fieldset>
                ))}
                <ErrorAlert title="Sequence not saved" error={save.error} />
                {save.isSuccess && !save.isPending ? (
                  <p className="text-sm" role="status">
                    Sequence saved.
                  </p>
                ) : null}
                <div className="flex gap-2">
                  <Button type="submit" loading={save.isPending}>
                    Save sequence
                  </Button>
                  {stages.length < 5 ? (
                    <Button type="button" variant="ghost" onClick={() => setStages([...stages, { days: (stages[stages.length - 1]?.days ?? 0) + 15, tone: 'FINAL', subject: '', body: '' }])}>
                      Add stage
                    </Button>
                  ) : null}
                </div>
              </form>
            ) : (
              <ol className="space-y-1 p-5 text-sm">
                {d.stages.map((s, i) => (
                  <li key={i}>
                    {i + 1}. {TONES[s.tone]} from {s.days} days overdue: {s.subject}
                  </li>
                ))}
              </ol>
            )}
          </Card>
          <Card className="mt-6">
            <CardHeader
              title="Customer replies"
              description="What customers said back. A promise to pay holds their reminders until the promised date; after it, the promise is kept if nothing overdue is left, otherwise broken."
            />
            {d.canManage ? (
              <form
                className="grid gap-3 border-b border-line p-5 sm:grid-cols-2 xl:grid-cols-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  record.mutate();
                }}
              >
                <Field label="Customer replying">
                  {(p) => (
                    <Select {...p} value={reply.contactId} onChange={(e) => setReply({ ...reply, contactId: e.target.value })} required>
                      <option value="">Choose a customer</option>
                      {(customers.data ?? []).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field label="What kind of reply">
                  {(p) => (
                    <Select {...p} value={reply.kind} onChange={(e) => setReply({ ...reply, kind: e.target.value as ReplyKind })}>
                      {(Object.keys(KINDS) as ReplyKind[]).map((k) => (
                        <option key={k} value={k}>
                          {KINDS[k]}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                {reply.kind === 'PROMISED_TO_PAY' ? (
                  <Field label="Promised to pay by">
                    {(p) => <Input {...p} type="date" min={d.today} value={reply.promisedFor} onChange={(e) => setReply({ ...reply, promisedFor: e.target.value })} required />}
                  </Field>
                ) : null}
                <Field label="What they said">
                  {(p) => <Input {...p} value={reply.note} maxLength={1000} onChange={(e) => setReply({ ...reply, note: e.target.value })} placeholder="Who replied and how" />}
                </Field>
                <div className="sm:col-span-2 xl:col-span-4">
                  <ErrorAlert title="Reply not recorded" error={record.error} />
                </div>
                <div className="sm:col-span-2 xl:col-span-4">
                  <Button type="submit" loading={record.isPending} disabled={!reply.contactId}>
                    Record reply
                  </Button>
                </div>
              </form>
            ) : null}
            {!d.replies.length ? (
              <EmptyState title="No replies recorded">Record what a customer says when they answer a reminder.</EmptyState>
            ) : (
              <Table aria-label="Customer replies">
                <thead>
                  <Tr>
                    <Th>Recorded</Th>
                    <Th>Customer</Th>
                    <Th>Reply</Th>
                    <Th>Promise</Th>
                    <Th>Note</Th>
                  </Tr>
                </thead>
                <tbody>
                  {d.replies.map((r) => (
                    <Tr key={r.id}>
                      <Td>
                        {date(r.createdAt.slice(0, 10))}
                        {r.recordedBy ? <div className="text-xs text-fg-muted">{r.recordedBy}</div> : null}
                      </Td>
                      <Td>
                        <Link className="text-accent hover:underline" href={`/orgs/${orgId}/sales/customers/${r.contactId}`}>
                          {r.customer}
                        </Link>
                      </Td>
                      <Td>{KINDS[r.kind]}</Td>
                      <Td>
                        {r.promise ? (
                          <>
                            <Badge tone={PROMISE[r.promise].tone}>{PROMISE[r.promise].label}</Badge>
                            <div className="text-xs text-fg-muted">By {date(r.promisedFor!)}</div>
                          </>
                        ) : (
                          <span className="text-fg-muted">None</span>
                        )}
                      </Td>
                      <Td className="text-xs">{r.note || <span className="text-fg-muted">None</span>}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
          <Card className="mt-6">
            <CardHeader
              title="Reminders sent"
              description="The latest 50 reminders: sent, failed (the mail server refused it; it is tried again on the next run) or skipped (no email address, or the customer opted out). Open one to read the email."
            />
            {!d.reminders.length ? (
              <EmptyState title="No reminders yet">Reminders appear here once sent, by the background run or with Send now.</EmptyState>
            ) : (
              <Table aria-label="Reminders sent">
                <thead>
                  <Tr>
                    <Th>When</Th>
                    <Th>Customer</Th>
                    <Th>Stage</Th>
                    <Th numeric>Overdue</Th>
                    <Th>Status</Th>
                    <Th>Email</Th>
                  </Tr>
                </thead>
                <tbody>
                  {d.reminders.map((r) => (
                    <Tr key={r.id}>
                      <Td>
                        {date(r.createdAt.slice(0, 10))}
                        <div className="text-xs text-fg-muted">{r.byRunner ? 'Background run' : 'Send now'}</div>
                      </Td>
                      <Td>
                        <Link className="text-accent hover:underline" href={`/orgs/${orgId}/sales/customers/${r.contactId}`}>
                          {r.customer}
                        </Link>
                        <div className="text-xs text-fg-muted">{r.invoices.join(', ')}</div>
                      </Td>
                      <Td>
                        <Badge tone={TONE_BADGE[r.tone]}>
                          {r.stage + 1}. {TONES[r.tone]}
                        </Badge>
                      </Td>
                      <Td numeric>
                        <Money value={r.total} currency={r.currency} />
                      </Td>
                      <Td>
                        <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
                        {r.reason ? <div className="text-xs text-fg-muted">{r.reason}</div> : null}
                      </Td>
                      <Td>
                        <details>
                          <summary className="cursor-pointer text-sm">{r.subject}</summary>
                          <div className="mt-1 text-xs text-fg-muted">To {r.to ?? 'nobody'}</div>
                          <pre className="mt-1 whitespace-pre-wrap font-sans text-xs">{r.body}</pre>
                        </details>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </>
      ) : !q.error ? (
        <p className="text-sm text-fg-muted">Loading payment reminders…</p>
      ) : null}
    </>
  );
}
