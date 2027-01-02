'use client';
import { IntegrationsLink } from '@/components/integrations-link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, Card, CardHeader, Field, Input, Select, Textarea } from '@talk2tax/ui';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ErrorAlert } from '@/components/budgets/error-alert';
import { api } from '@/lib/api';
import { FlowCanvas, focusSection } from '@/components/workflows/flow-canvas';
import { nodeId, workflowFlow } from '@/lib/workflow-flow';
import { API_METHODS, type Action, type ApiMethod, type Catalogue, type Condition, type ConditionMatch, type EmailTo, type FactDef, type TaskTemplate, type TriggerDef, type TriggerParams, type Workflow } from '@/lib/workflows';

/** A condition being edited: the value is kept as typed until saving. */
interface Draft {
  name: string;
  description: string;
  trigger: string;
  triggerParams: TriggerParams;
  conditions: Condition[];
  match: ConditionMatch;
  actions: Action[];
  otherwise: Action[];
  note: string;
}

/** Settings a schedule trigger starts with. */
export const defaultParams = (trigger: string): TriggerParams =>
  trigger === 'SCHEDULE' ? { frequency: 'WEEKLY', time: '09:00', weekday: 1 } : trigger === 'INVOICE_OVERDUE' ? { days: 7 } : trigger === 'BILL_DUE_SOON' ? { days: 3 } : {};

const defaultValue = (f: FactDef): Condition['value'] => (f.type === 'enum' ? [] : '');
export const blankCondition = (t: TriggerDef): Condition => {
  const f = t.facts.find((x) => x.type === 'money') ?? t.facts[0];
  return { fact: f.key, op: f.type === 'money' ? 'gte' : f.type === 'enum' ? 'in' : f.type === 'date' ? 'before' : 'contains', value: defaultValue(f) };
};

export function WorkflowEditor({ orgId, catalogue, workflow }: { orgId: string; catalogue: Catalogue; workflow?: Workflow }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [d, setD] = useState<Draft>(() =>
    workflow
      ? { name: workflow.name, description: workflow.description ?? '', trigger: workflow.trigger, triggerParams: workflow.triggerParams ?? {}, conditions: workflow.conditions, match: workflow.match ?? 'ALL', actions: workflow.actions, otherwise: workflow.otherwise ?? [], note: '' }
      : { name: '', description: '', trigger: catalogue.triggers[0].key, triggerParams: {}, conditions: [], match: 'ALL', actions: [{ type: 'CREATE_TASK', title: '', assignTo: { role: 'ACCOUNTANT' }, dueInDays: 3 }], otherwise: [], note: '' },
  );
  const t = catalogue.triggers.find((x) => x.key === d.trigger)!;
  const set = (patch: Partial<Draft>) => setD((p) => ({ ...p, ...patch }));
  const setCondition = (i: number, c: Condition) => set({ conditions: d.conditions.map((x, j) => (j === i ? c : x)) });
  const setAction = (i: number, a: Action) => set({ actions: d.actions.map((x, j) => (j === i ? a : x)) });
  const setOtherwise = (i: number, a: Action) => set({ otherwise: d.otherwise.map((x, j) => (j === i ? a : x)) });
  const matches = catalogue.matches ?? [{ value: 'ALL' as const, label: 'All of the conditions hold' }, { value: 'ANY' as const, label: 'Any one of the conditions holds' }];

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: d.name,
        description: d.description || null,
        trigger: d.trigger,
        triggerParams: d.triggerParams,
        conditions: d.conditions.map((c) => (c.op === 'is_empty' || c.op === 'not_empty' ? { fact: c.fact, op: c.op } : c)),
        match: d.match,
        actions: d.actions.map(cleanAction),
        // Otherwise actions need a condition to be "otherwise" to; without one they are dropped.
        otherwise: d.conditions.length ? d.otherwise.map(cleanAction) : [],
      };
      return workflow
        ? api<Workflow>(`/v1/orgs/${orgId}/workflows/${workflow.id}`, { method: 'PUT', body: { ...body, baseVersion: workflow.version, note: d.note || null } })
        : api<Workflow>(`/v1/orgs/${orgId}/workflows`, { method: 'POST', body });
    },
    onSuccess: (w) => {
      void qc.invalidateQueries({ queryKey: ['workflows', orgId] });
      qc.setQueryData(['workflow', orgId, w.id], w);
      router.push(`/orgs/${orgId}/automations/${w.id}`);
    },
  });

  const placeholders = t.facts.map((f) => `{{${f.key}}}`).join(' ');
  const flow = useMemo(() => workflowFlow(d, t, catalogue), [d, t, catalogue]);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <FlowCanvas flow={flow} draft={d} limit={catalogue.limits.actions} onChange={(lists) => set(lists)} onSelect={focusSection} />

      <Card>
        <CardHeader title="Name" />
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <Field label="Workflow name">{(p) => <Input {...p} value={d.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} placeholder="Check large invoices" />}</Field>
          <Field label="Description (optional)">{(p) => <Input {...p} value={d.description} maxLength={1000} onChange={(e) => set({ description: e.target.value })} />}</Field>
        </div>
      </Card>

      <Card id="wf-trigger">
        <CardHeader title="1. When" description="What starts this workflow: something recorded in the books, a schedule, or a date an invoice or bill reaches." />
        <div className="flex flex-col gap-4 p-5">
          <Field label="Trigger" hint={t.description}>
            {(p) => (
              <Select
                {...p}
                value={d.trigger}
                onChange={(e) => {
                  // Conditions and placeholders refer to the trigger's facts, so they start again.
                  const next = catalogue.triggers.find((x) => x.key === e.target.value)!;
                  // An email to the customer or vendor needs a trigger that has one.
                  const actions = d.actions.map((a): Action => (a.type === 'SEND_EMAIL' && 'contact' in a.to && !next.emailsContact ? { ...a, to: { role: 'OWNER' } } : a));
                  const otherwise = d.otherwise.map((a): Action => (a.type === 'SEND_EMAIL' && 'contact' in a.to && !next.emailsContact ? { ...a, to: { role: 'OWNER' } } : a));
                  set({ trigger: next.key, triggerParams: defaultParams(next.key), conditions: [], actions, otherwise });
                }}
              >
                <optgroup label="When something is recorded">
                  {catalogue.triggers.filter((x) => x.kind === 'event').map((x) => (
                    <option key={x.key} value={x.key}>
                      {x.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="On a schedule or a date">
                  {catalogue.triggers.filter((x) => x.kind === 'schedule').map((x) => (
                    <option key={x.key} value={x.key}>
                      {x.label}
                    </option>
                  ))}
                </optgroup>
              </Select>
            )}
          </Field>
          <TriggerSettings trigger={d.trigger} params={d.triggerParams} catalogue={catalogue} onChange={(triggerParams) => set({ triggerParams })} />
        </div>
      </Card>

      <Card id="wf-conditions">
        <CardHeader title="2. Only if" description="All of the conditions, or any one of them. With no conditions, the workflow acts every time." />
        <div className="flex flex-col gap-3 p-5">
          {d.conditions.length > 1 ? (
            <div className="max-w-sm">
              <Field label="Acts when">
                {(p) => (
                  <Select {...p} value={d.match} onChange={(e) => set({ match: e.target.value as ConditionMatch })}>
                    {matches.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>
          ) : null}
          {d.conditions.map((c, i) => (
            <ConditionRow key={i} index={i} c={c} t={t} catalogue={catalogue} onChange={(x) => setCondition(i, x)} onRemove={() => set({ conditions: d.conditions.filter((_, j) => j !== i) })} />
          ))}
          <div>
            <Button type="button" variant="secondary" size="sm" disabled={d.conditions.length >= catalogue.limits.conditions} onClick={() => set({ conditions: [...d.conditions, blankCondition(t)] })}>
              Add a condition
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="3. Do" description={`${d.conditions.length ? 'When the conditions hold: up' : 'Up'} to ${catalogue.limits.actions} actions, in order. In tasks and emails, ${placeholders} are replaced by the values when it runs.`} />
        <div className="flex flex-col gap-3 p-5">
          {d.actions.map((a, i) => (
            <div key={i} id={nodeId('THEN', i)}>
              <ActionCard index={i} a={a} t={t} catalogue={catalogue} onChange={(x) => setAction(i, x)} onRemove={() => set({ actions: d.actions.filter((_, j) => j !== i) })} />
            </div>
          ))}
          <AddActionButtons t={t} full={d.actions.length >= catalogue.limits.actions} onAdd={(a) => set({ actions: [...d.actions, a] })} />
        </div>
      </Card>

      {d.conditions.length ? (
        <Card aria-label="Otherwise">
          <CardHeader title="4. Otherwise (optional)" description="Done instead when the conditions do not hold. Leave it empty to do nothing then." />
          <div className="flex flex-col gap-3 p-5">
            {d.otherwise.map((a, i) => (
              <div key={i} id={nodeId('OTHERWISE', i)}>
                <ActionCard index={i} label="Otherwise action" a={a} t={t} catalogue={catalogue} onChange={(x) => setOtherwise(i, x)} onRemove={() => set({ otherwise: d.otherwise.filter((_, j) => j !== i) })} />
              </div>
            ))}
            <AddActionButtons instead t={t} full={d.otherwise.length >= catalogue.limits.actions} onAdd={(a) => set({ otherwise: [...d.otherwise, a] })} />
          </div>
        </Card>
      ) : null}

      {workflow ? (
        <Card>
          <div className="p-5">
            <Field label="What changed (optional)" hint="Saved with the new version, so the run log says why it changed.">
              {(p) => <Input {...p} value={d.note} maxLength={500} onChange={(e) => set({ note: e.target.value })} />}
            </Field>
          </div>
        </Card>
      ) : null}

      <ErrorAlert title="The workflow was not saved" error={save.error} />
      <div className="flex items-center gap-3">
        <Button type="submit" loading={save.isPending}>
          {workflow ? 'Save changes' : 'Create workflow'}
        </Button>
        <Button type="button" variant="ghost" onClick={() => router.push(workflow ? `/orgs/${orgId}/automations/${workflow.id}` : `/orgs/${orgId}/automations`)}>
          Cancel
        </Button>
        {!workflow ? <p className="text-sm text-fg-muted">A new workflow starts off. Test it, then turn it on.</p> : null}
      </div>
    </form>
  );
}

const cleanTask = <T extends TaskTemplate>(t: T): T => ({ ...t, description: t.description || undefined });
const cleanAction = (a: Action): Action =>
  a.type === 'CREATE_TASK' ? { ...cleanTask(a), escalate: a.escalate ?? null } : a.type === 'PARALLEL_TASKS' ? { ...a, tasks: a.tasks.map(cleanTask), then: a.then ? cleanTask(a.then) : null } : a;
const blankTask = (role = 'ACCOUNTANT'): TaskTemplate => ({ title: '', assignTo: { role }, dueInDays: 3 });

/** The add buttons; `instead` names them for the otherwise branch, so the two sets differ. */
function AddActionButtons({ t, full, onAdd, instead = false }: { t: TriggerDef; full: boolean; onAdd: (a: Action) => void; instead?: boolean }) {
  // Worded differently from the main buttons so each has its own name.
  const label = (word: string, article: string) => (instead ? `Add ${word} instead` : `Add ${article} ${word}`);
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="secondary" size="sm" disabled={full} onClick={() => onAdd({ type: 'CREATE_TASK', title: '', assignTo: { role: 'ACCOUNTANT' }, dueInDays: 3 })}>
        {label('task', 'a')}
      </Button>
      <Button type="button" variant="secondary" size="sm" disabled={full} onClick={() => onAdd({ type: 'PARALLEL_TASKS', tasks: [blankTask('OWNER'), blankTask()], then: null })}>
        {label('tasks side by side', 'a set of')}
      </Button>
      {t.attachesDocuments ? (
        <Button type="button" variant="secondary" size="sm" disabled={full} onClick={() => onAdd({ type: 'GENERATE_DOCUMENT', fileName: '', title: '', body: '' })}>
          {label('document', 'a')}
        </Button>
      ) : null}
      <Button type="button" variant="secondary" size="sm" disabled={full} onClick={() => onAdd({ type: 'WEBHOOK', url: '' })}>
        {label('webhook', 'a')}
      </Button>
      <Button type="button" variant="secondary" size="sm" disabled={full} onClick={() => onAdd({ type: 'CALL_API', method: 'POST', url: '', headers: [], body: '' })}>
        {label('API call', 'an')}
      </Button>
      <Button type="button" variant="secondary" size="sm" disabled={full} onClick={() => onAdd({ type: 'SEND_EMAIL', to: t.emailsContact ? { contact: true } : { role: 'OWNER' }, subject: '', body: '' })}>
        {label('email', 'an')}
      </Button>
    </div>
  );
}

export function ConditionRow({ index, c, t, catalogue, onChange, onRemove }: { index: number; c: Condition; t: TriggerDef; catalogue: Catalogue; onChange: (c: Condition) => void; onRemove: () => void }) {
  const f = t.facts.find((x) => x.key === c.fact) ?? t.facts[0];
  const ops = catalogue.operators[f.type];
  const n = `Condition ${index + 1}`;
  return (
    <fieldset className="grid items-start gap-2 rounded-[var(--t2t-radius-md)] border border-line p-3 md:grid-cols-[1fr_1fr_1.4fr_auto]" aria-label={n}>
      <Select aria-label={`${n} fact`} value={f.key} onChange={(e) => {
          const nf = t.facts.find((x) => x.key === e.target.value)!;
          onChange({ fact: nf.key, op: catalogue.operators[nf.type][0].op, value: defaultValue(nf) });
        }}>
        {t.facts.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
      </Select>
      <Select aria-label={`${n} test`} value={c.op} onChange={(e) => onChange({ ...c, op: e.target.value })}>
        {ops.map((o) => <option key={o.op} value={o.op}>{o.label}</option>)}
      </Select>
      {c.op === 'is_empty' || c.op === 'not_empty' ? (
        <span />
      ) : f.type === 'enum' ? (
        <div className="flex flex-wrap gap-3 py-1.5" role="group" aria-label={`${n} values`}>
          {f.options!.map((o) => {
            const list = Array.isArray(c.value) ? c.value : [];
            return (
              <label key={o.value} className="flex items-center gap-1.5 text-sm">
                <input type="checkbox" checked={list.includes(o.value)} onChange={(e) => onChange({ ...c, value: e.target.checked ? [...list, o.value] : list.filter((v) => v !== o.value) })} />
                {o.label}
              </label>
            );
          })}
        </div>
      ) : (
        <Input aria-label={`${n} value`} type={f.type === 'date' ? 'date' : 'text'} inputMode={f.type === 'money' ? 'decimal' : undefined} placeholder={f.type === 'money' ? '100000.00' : ''} value={typeof c.value === 'string' ? c.value : ''} onChange={(e) => onChange({ ...c, value: e.target.value })} />
      )}
      <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
        Remove
      </Button>
    </fieldset>
  );
}

export function TriggerSettings({ trigger, params, catalogue, onChange }: { trigger: string; params: TriggerParams; catalogue: Catalogue; onChange: (p: TriggerParams) => void }) {
  if (trigger === 'SCHEDULE') {
    return (
      <div className="grid gap-3 md:grid-cols-3" role="group" aria-label="Schedule">
        <Field label="Repeats">
          {(p) => (
            <Select
              {...p}
              value={params.frequency ?? 'WEEKLY'}
              onChange={(e) => {
                const frequency = e.target.value as TriggerParams['frequency'];
                onChange({ frequency, time: params.time ?? '09:00', ...(frequency === 'WEEKLY' ? { weekday: params.weekday ?? 1 } : {}), ...(frequency === 'MONTHLY' ? { dayOfMonth: params.dayOfMonth ?? 1 } : {}) });
              }}
            >
              <option value="DAILY">Every day</option>
              <option value="WEEKLY">Every week</option>
              <option value="MONTHLY">Every month</option>
            </Select>
          )}
        </Field>
        {params.frequency === 'WEEKLY' ? (
          <Field label="On">
            {(p) => (
              <Select {...p} value={String(params.weekday ?? 1)} onChange={(e) => onChange({ ...params, weekday: Number(e.target.value) })}>
                {catalogue.schedule.weekdays.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        ) : params.frequency === 'MONTHLY' ? (
          <Field label="Day of the month" hint="1 to 28, so it comes round every month.">
            {(p) => <Input {...p} type="number" min={1} max={28} value={params.dayOfMonth === undefined ? '' : String(params.dayOfMonth)} onChange={(e) => onChange({ ...params, dayOfMonth: e.target.value === '' ? undefined : Number(e.target.value) })} />}
          </Field>
        ) : (
          <span />
        )}
        <Field label="At" hint="In the organisation's time zone (Settings → Account and preferences).">{(p) => <Input {...p} type="time" value={params.time ?? ''} onChange={(e) => onChange({ ...params, time: e.target.value })} />}</Field>
      </div>
    );
  }
  if (trigger === 'INVOICE_OVERDUE' || trigger === 'BILL_DUE_SOON') {
    const overdue = trigger === 'INVOICE_OVERDUE';
    return (
      <div className="max-w-xs">
        <Field
          label={overdue ? 'Days after the due date' : 'Days before the due date'}
          hint={overdue ? 'Acts once per invoice, on the day it is this many days overdue and still not fully paid.' : 'Acts once per bill, on the day it is this many days from due and still not fully paid. 0 means on the due date.'}
        >
          {(p) => <Input {...p} type="number" min={overdue ? 1 : 0} max={overdue ? 365 : 90} value={params.days === undefined ? '' : String(params.days)} onChange={(e) => onChange({ days: e.target.value === '' ? undefined : Number(e.target.value) })} />}
        </Field>
      </div>
    );
  }
  return null;
}

export function ActionCard({ index, label = 'Action', a, t, catalogue, onChange, onRemove }: { index: number; label?: string; a: Action; t: TriggerDef; catalogue: Catalogue; onChange: (a: Action) => void; onRemove: () => void }) {
  const n = `${label} ${index + 1}`;
  return (
    <fieldset className="rounded-[var(--t2t-radius-md)] border border-line p-4" aria-label={n}>
      <div className="mb-3 flex items-center justify-between">
        <legend className="text-sm font-medium">
          {n}: {a.type === 'CREATE_TASK' ? 'Create a task' : a.type === 'PARALLEL_TASKS' ? 'Tasks side by side' : a.type === 'GENERATE_DOCUMENT' ? 'Make a document' : a.type === 'SEND_EMAIL' ? 'Send an email' : a.type === 'CALL_API' ? 'Call an API' : 'Send a webhook'}
        </legend>
        <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
          Remove
        </Button>
      </div>
      {a.type === 'CREATE_TASK' ? (
        <div className="flex flex-col gap-3">
          <TaskFields t={a} catalogue={catalogue} onChange={(x) => onChange({ ...a, ...x })} />
          <EscalateFields a={a} catalogue={catalogue} onChange={onChange} />
        </div>
      ) : a.type === 'GENERATE_DOCUMENT' ? (
        <div className="grid gap-3">
          <p className="text-sm text-fg-muted">A PDF made from this text with the event&apos;s values, attached to the record the event is about (the invoice, bill, payment, journal or expense claim).</p>
          <Field label="File name" hint="Without .pdf. Placeholders such as {{number}} work here too.">{(p) => <Input {...p} value={a.fileName} maxLength={100} onChange={(e) => onChange({ ...a, fileName: e.target.value })} placeholder="Delivery note {{number}}" />}</Field>
          <Field label="Document title">{(p) => <Input {...p} value={a.title} maxLength={200} onChange={(e) => onChange({ ...a, title: e.target.value })} placeholder="Delivery note for {{number}}" />}</Field>
          <Field label="Document text" hint="Plain text. A blank line starts a new paragraph. Amounts and dates are written out in full.">{(p) => <Textarea {...p} rows={6} value={a.body} maxLength={8000} onChange={(e) => onChange({ ...a, body: e.target.value })} />}</Field>
        </div>
      ) : a.type === 'PARALLEL_TASKS' ? (
        <ParallelFields a={a} n={n} catalogue={catalogue} onChange={onChange} />
      ) : a.type === 'SEND_EMAIL' ? (
        <EmailFields a={a} t={t} catalogue={catalogue} onChange={onChange} />
      ) : a.type === 'CALL_API' ? (
        <ApiCallFields a={a} n={n} catalogue={catalogue} onChange={onChange} />
      ) : (
        <Field label="Address" hint={`A POST with JSON, signed with the workflow's secret. Failed deliveries are tried ${catalogue.limits.webhookAttempts} times in all.${catalogue.webhooksMustBeHttps ? ' Must be a public https:// address.' : ''}`}>
          {(p) => <Input {...p} value={a.url} maxLength={500} onChange={(e) => onChange({ ...a, url: e.target.value })} placeholder="https://hooks.example.com/talk2tax" />}
        </Field>
      )}
    </fieldset>
  );
}

/**
 * An API call (WFLOW-011): method, address, up to five headers and a JSON body. Values go into the
 * address URL-encoded and into the body JSON-escaped; {{secret}} in a header is the automation's
 * API secret, set on the automation's page.
 */
function ApiCallFields({ a, n, catalogue, onChange }: { a: Extract<Action, { type: 'CALL_API' }>; n: string; catalogue: Catalogue; onChange: (a: Action) => void }) {
  const hasBody = a.method !== 'GET' && a.method !== 'DELETE';
  const setHeader = (i: number, h: { name: string; value: string }) => onChange({ ...a, headers: a.headers.map((x, j) => (j === i ? h : x)) });
  return (
    <div className="grid gap-3">
      <p className="text-sm text-fg-muted">A request to another system with the event&apos;s values. It is never sent from a test. Failed calls are tried {catalogue.limits.webhookAttempts} times in all with the same t2t-delivery header, so the other system can ignore a repeat.</p>
      <div className="grid gap-3 md:grid-cols-[8rem_1fr]">
        <Field label="Method">
          {(p) => (
            <Select {...p} value={a.method} onChange={(e) => {
                const method = e.target.value as ApiMethod;
                onChange({ ...a, method, body: method === 'GET' || method === 'DELETE' ? null : (a.body ?? '') });
              }}>
              {API_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
            </Select>
          )}
        </Field>
        <Field label="API address" hint={`Placeholders such as {{number}} may go in the path or query, not the host.${catalogue.webhooksMustBeHttps ? ' Must be a public https:// address.' : ''}`}>
          {(p) => <Input {...p} value={a.url} maxLength={500} onChange={(e) => onChange({ ...a, url: e.target.value })} placeholder="https://erp.example.com/api/invoices/{{number}}" />}
        </Field>
      </div>
      <div className="flex flex-col gap-2" role="group" aria-label={`${n} headers`}>
        {a.headers.map((h, i) => (
          <div key={i} className="grid items-end gap-2 md:grid-cols-[12rem_1fr_auto]">
            <Field label={`Header ${i + 1} name`}>{(p) => <Input {...p} value={h.name} maxLength={40} onChange={(e) => setHeader(i, { ...h, name: e.target.value })} placeholder="Authorization" />}</Field>
            <Field label={`Header ${i + 1} value`}>{(p) => <Input {...p} value={h.value} maxLength={500} onChange={(e) => setHeader(i, { ...h, value: e.target.value })} placeholder="Bearer {{secret}}" />}</Field>
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ ...a, headers: a.headers.filter((_, j) => j !== i) })}>Remove header {i + 1}</Button>
          </div>
        ))}
        <div>
          <Button type="button" variant="secondary" size="sm" disabled={a.headers.length >= 5} onClick={() => onChange({ ...a, headers: [...a.headers, { name: '', value: '' }] })}>Add a header</Button>
        </div>
        <p className="text-xs text-fg-muted">Write {'{{secret}}'} in a header value for the automation&apos;s API secret. It is kept encrypted and never shown in runs.</p>
      </div>
      {hasBody ? (
        <Field label="JSON body" hint="Placeholders go inside strings, for example {&quot;total&quot;: &quot;{{total}}&quot;}. Leave empty to send no body.">
          {(p) => <Textarea {...p} rows={5} className="font-mono text-xs" value={a.body ?? ''} maxLength={5000} onChange={(e) => onChange({ ...a, body: e.target.value })} />}
        </Field>
      ) : null}
    </div>
  );
}

/** The fields of one task: title, details, who and when. `prefix` names them apart when a card holds several. */
function TaskFields({ t, prefix = '', catalogue, onChange }: { t: TaskTemplate; prefix?: string; catalogue: Catalogue; onChange: (t: TaskTemplate) => void }) {
  const l = (s: string) => (prefix ? `${prefix} ${s.toLowerCase()}` : s);
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="md:col-span-2">
        <Field label={l('Task title')}>{(p) => <Input {...p} value={t.title} maxLength={200} onChange={(e) => onChange({ ...t, title: e.target.value })} placeholder="Check {{number}} for {{contactName}}" />}</Field>
      </div>
      <div className="md:col-span-2">
        <Field label={l('Details (optional)')}>{(p) => <Textarea {...p} rows={2} value={t.description ?? ''} maxLength={2000} onChange={(e) => onChange({ ...t, description: e.target.value })} />}</Field>
      </div>
      <Field label={l('For')}>
        {(p) => (
          <Select {...p} value={'role' in t.assignTo ? `role:${t.assignTo.role}` : `user:${t.assignTo.userId}`} onChange={(e) => {
              const [kind, v] = e.target.value.split(':');
              onChange({ ...t, assignTo: kind === 'role' ? { role: v } : { userId: v } });
            }}>
            <optgroup label="Everyone with a role">
              {catalogue.roles.map((r) => <option key={r.role} value={`role:${r.role}`}>{r.label}</option>)}
            </optgroup>
            {catalogue.members.length ? (
              <optgroup label="One person">
                {catalogue.members.map((m) => <option key={m.userId} value={`user:${m.userId}`}>{m.name}</option>)}
              </optgroup>
            ) : null}
          </Select>
        )}
      </Field>
      <Field label={l('Due')} hint="Days after the event, by the organisation's calendar. Empty for no due date.">
        {(p) => <Input {...p} type="number" min={0} max={365} value={t.dueInDays === null ? '' : String(t.dueInDays)} onChange={(e) => onChange({ ...t, dueInDays: e.target.value === '' ? null : Number(e.target.value) })} />}
      </Field>
    </div>
  );
}

/** Escalation (WFLOW-008): a task still open this many days after it is due gives a role a task to chase it. */
function EscalateFields({ a, catalogue, onChange }: { a: Extract<Action, { type: 'CREATE_TASK' }>; catalogue: Catalogue; onChange: (a: Action) => void }) {
  const on = !!a.escalate;
  return (
    <div className="flex flex-col gap-2 rounded-[var(--t2t-radius-md)] bg-surface-hover p-3">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={on} onChange={(e) => onChange({ ...a, escalate: e.target.checked ? { afterDays: 2, to: { role: 'OWNER' } } : null })} />
        Escalate if it is still open
      </label>
      {a.escalate ? (
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Days after it is due" hint="Counted from the day it was created when it has no due date. 1 to 90.">
            {(p) => <Input {...p} type="number" min={1} max={90} value={String(a.escalate!.afterDays)} onChange={(e) => onChange({ ...a, escalate: { ...a.escalate!, afterDays: Number(e.target.value) } })} />}
          </Field>
          <Field label="Escalate to">
            {(p) => (
              <Select {...p} value={a.escalate!.to.role} onChange={(e) => onChange({ ...a, escalate: { ...a.escalate!, to: { role: e.target.value } } })}>
                {catalogue.roles.map((r) => <option key={r.role} value={r.role}>{r.label}</option>)}
              </Select>
            )}
          </Field>
        </div>
      ) : null}
    </div>
  );
}

/** Parallel tasks (WFLOW-007): two to five tasks at once; an optional task once every one is done. */
function ParallelFields({ a, n, catalogue, onChange }: { a: Extract<Action, { type: 'PARALLEL_TASKS' }>; n: string; catalogue: Catalogue; onChange: (a: Action) => void }) {
  const max = catalogue.limits.parallelTasks ?? 5;
  const set = (i: number, t: TaskTemplate) => onChange({ ...a, tasks: a.tasks.map((x, j) => (j === i ? t : x)) });
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-fg-muted">Everyone gets their task at the same time. If one is cancelled, the task after is not created.</p>
      {a.tasks.map((t, i) => (
        <div key={i} className="rounded-[var(--t2t-radius-md)] border border-line p-3" role="group" aria-label={`${n} task ${i + 1}`}>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium">Task {i + 1}</span>
            <Button type="button" variant="ghost" size="sm" disabled={a.tasks.length <= 2} onClick={() => onChange({ ...a, tasks: a.tasks.filter((_, j) => j !== i) })}>
              Remove task {i + 1}
            </Button>
          </div>
          <TaskFields t={t} prefix={`Task ${i + 1}`} catalogue={catalogue} onChange={(x) => set(i, x)} />
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" size="sm" disabled={a.tasks.length >= max} onClick={() => onChange({ ...a, tasks: [...a.tasks, blankTask()] })}>
          Add another task
        </Button>
        {a.then ? null : (
          <Button type="button" variant="secondary" size="sm" onClick={() => onChange({ ...a, then: blankTask('OWNER') })}>
            Add a task for when all are done
          </Button>
        )}
      </div>
      {a.then ? (
        <div className="rounded-[var(--t2t-radius-md)] border border-line p-3" role="group" aria-label={`${n} then`}>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium">When all are done</span>
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ ...a, then: null })}>
              Remove the task after
            </Button>
          </div>
          <TaskFields t={a.then} prefix="After" catalogue={catalogue} onChange={(x) => onChange({ ...a, then: x })} />
        </div>
      ) : null}
    </div>
  );
}

function EmailFields({ a, t, catalogue, onChange }: { a: Extract<Action, { type: 'SEND_EMAIL' }>; t: TriggerDef; catalogue: Catalogue; onChange: (a: Action) => void }) {
  const contactWord = t.facts.find((f) => f.key === 'contactName')?.label ?? 'Customer or vendor';
  const value = 'contact' in a.to ? 'contact' : 'role' in a.to ? `role:${a.to.role}` : `user:${a.to.userId}`;
  return (
    <div className="grid gap-3">
      {!catalogue.email.ready ? (
        <p className="rounded border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning" role="note">
          Email is not set up yet, so these emails will fail until an owner or admin adds your mail server in <IntegrationsLink />. You can still save and test the workflow.
        </p>
      ) : null}
      <Field label="To" hint={'contact' in a.to ? `The email address on the ${contactWord.toLowerCase()}'s contact. If it has none, this action fails and says so.` : 'Members get a link to the record at the end of the email.'}>
        {(p) => (
          <Select
            {...p}
            value={value}
            onChange={(e) => {
              const [kind, v] = e.target.value.split(':');
              const to: EmailTo = kind === 'contact' ? { contact: true } : kind === 'role' ? { role: v } : { userId: v };
              onChange({ ...a, to });
            }}
          >
            {t.emailsContact ? <option value="contact">The {contactWord.toLowerCase()} (their contact email)</option> : null}
            <optgroup label="Everyone with a role">
              {catalogue.roles.map((r) => (
                <option key={r.role} value={`role:${r.role}`}>
                  {r.label}
                </option>
              ))}
            </optgroup>
            {catalogue.members.length ? (
              <optgroup label="One person">
                {catalogue.members.map((m) => (
                  <option key={m.userId} value={`user:${m.userId}`}>
                    {m.name}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </Select>
        )}
      </Field>
      <Field label="Subject">{(p) => <Input {...p} value={a.subject} maxLength={200} onChange={(e) => onChange({ ...a, subject: e.target.value })} placeholder="Invoice {{number}} is overdue" />}</Field>
      <Field label="Message" hint={`Plain text. Amounts are written like ₹1,50,000.00 and dates like 2 Nov 2026.${catalogue.email.from ? ` Sent from ${catalogue.email.from}.` : ''}`}>
        {(p) => <Textarea {...p} rows={5} value={a.body} maxLength={5000} onChange={(e) => onChange({ ...a, body: e.target.value })} placeholder={'Dear {{contactName}},\n\n{{balance}} on invoice {{number}} is still to pay.'} />}
      </Field>
    </div>
  );
}
