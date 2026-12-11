import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CollectionsService } from '../src/collections/collections.service';
import type { CopilotModel, CopilotRequest, CopilotResponse } from '../src/copilot/copilot.model';
import { bootApp, createOrg, Ctx, registerUser, TestUser } from './helpers';

/**
 * Agent status indicators (DS-016) against the real API and database: what each agent's indicator
 * says when AI is not set up, off, on, switched off per agent, over its budget, working, waiting for a
 * person and after failures. The language model is a scripted stand-in.
 */
type Step = (req: CopilotRequest) => CopilotResponse | Promise<CopilotResponse>;
class ScriptedModel implements CopilotModel {
  readonly provider = 'Test stand-in';
  steps: Step[] = [];
  async send(req: CopilotRequest): Promise<CopilotResponse> {
    const step = this.steps.shift();
    if (!step) throw new Error('The test did not script this step');
    return step(req);
  }
}
let n = 0;
const reply = (content: unknown[]) =>
  ({
    id: `msg_s_${++n}`,
    type: 'message',
    role: 'assistant',
    model: 'claude-opus-5-5',
    content,
    stop_reason: 'tool_use',
    stop_sequence: null,
    usage: { input_tokens: 900, output_tokens: 250, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
  }) as unknown as CopilotResponse;
const reminder = (name: string) =>
  reply([
    {
      type: 'tool_use',
      id: `tu_${n}`,
      name: 'submit_reminder',
      input: { risk: 'LOW', riskReasons: ['Overdue'], subject: `Reminder for ${name}`, body: `Dear ${name},\n\nPlease pay what is overdue.\n\nAccounts team` },
    },
  ]);
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const addDays = (iso: string, d: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + d * 86_400_000).toISOString().slice(0, 10);

interface Status {
  key: string;
  name: string;
  link: string;
  state: string;
  label: string;
  tone: string;
  active: boolean;
  detail: string;
  running: number;
  waiting: number;
  recentFailures: number;
}

let ctx: Ctx;
let bare: Ctx;
const model = new ScriptedModel();
let owner: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;

const status = async (who: TestUser = owner, c: Ctx = ctx) => (await c.http().get(`${org.base}/ai-control/status`).set(who.auth).expect(200)).body.agents as Status[];
const of = (list: Status[], key: string) => list.find((a) => a.key === key)!;
const setAgent = (key: string, body: Record<string, unknown>) => ctx.http().put(`${org.base}/ai-control/agents/${key}`).set(owner.auth).send(body).expect(200);
const settle = () => Promise.all([...ctx.app.get(CollectionsService).inflight.values()]);

beforeAll(async () => {
  ctx = await bootApp({}, { copilotModel: model });
  bare = await bootApp();
  owner = await registerUser(ctx, 'Status Owner');
  viewer = await registerUser(ctx, 'Status Viewer');
  outsider = await registerUser(ctx, 'Status Outsider');
  org = await createOrg(ctx, owner, { name: 'Agent Status Pvt Ltd' });
  await createOrg(ctx, outsider, { name: 'Elsewhere Ltd' });
  await ctx.http().post(`${org.base}/members`).set(owner.auth).send({ email: viewer.email, role: 'VIEWER' }).expect(201);
  for (const [name, email, amount, due] of [
    ['Anchor Foods', 'ap@anchor.test', '40000.00', -30],
    ['Birch Hardware', 'pay@birch.test', '15000.00', -8],
  ] as const) {
    const id = (await ctx.http().post(`${org.base}/contacts`).set(owner.auth).send({ name, isCustomer: true, email }).expect(201)).body.id;
    await ctx
      .http()
      .post(`${org.base}/sales/documents`)
      .set(owner.auth)
      .send({ kind: 'INVOICE', contactId: id, issueDate: addDays(T, due - 15), dueDate: addDays(T, due), post: true, lines: [{ accountId: org.acc['4100'], quantity: '1', unitPrice: amount }] })
      .expect(201);
  }
});
afterAll(async () => {
  await settle();
  await ctx?.app.close();
  await bare?.app.close();
});

describe('agent status', () => {
  it('says AI is not set up where the server has no key, and off until the organisation turns it on', async () => {
    const none = await status(owner, bare);
    expect(none.map((a) => a.state)).toEqual(['NOT_SET_UP', 'NOT_SET_UP', 'NOT_SET_UP', 'NOT_SET_UP', 'NOT_SET_UP']);
    const off = await status();
    expect(off.map((a) => a.key)).toEqual(['COPILOT', 'COLLECTIONS', 'BANKING', 'CLOSE', 'CFO']);
    expect(of(off, 'BANKING')).toMatchObject({ name: 'Bank reconciliation agent', link: '/banking', state: 'OFF', label: 'Off', detail: 'AI is off for this organisation.', active: false });
  });

  it('is for every member to read, without usage or settings, and closed to other organisations', async () => {
    await ctx.http().put(`${org.base}/copilot/settings`).set(owner.auth).send({ enabled: true }).expect(200);
    const seen = await status(viewer);
    expect(seen.every((a) => a.state === 'READY' && a.label === 'Ready' && a.tone === 'positive')).toBe(true);
    expect(Object.keys(seen[0]!).sort()).toEqual(['active', 'detail', 'key', 'label', 'link', 'name', 'recentFailures', 'running', 'state', 'tone', 'waiting']);
    await ctx.http().get(`${org.base}/ai-control/status`).set(outsider.auth).expect(404);
  });

  it('shows an agent switched off on its own', async () => {
    await setAgent('BANKING', { enabled: false, monthlyTokenLimit: null });
    const s = await status();
    expect(of(s, 'BANKING')).toMatchObject({ state: 'OFF', detail: 'This agent is turned off in the AI control center.' });
    expect(of(s, 'COLLECTIONS').state).toBe('READY');
    await setAgent('BANKING', { enabled: true, monthlyTokenLimit: null });
  });

  it('shows an agent at work while it runs, then over budget with a proposal waiting and a failure', async () => {
    await setAgent('COLLECTIONS', { enabled: true, monthlyTokenLimit: 1000 });
    let during: Status | null = null;
    model.steps.push(async () => {
      during = of(await status(viewer), 'COLLECTIONS');
      return reminder('Anchor Foods');
    });
    await ctx.http().post(`${org.base}/collections/runs`).set(owner.auth).expect(201);
    await settle();
    expect(during).toMatchObject({ state: 'WORKING', label: 'Working', active: true });
    expect(during!.running).toBeGreaterThan(0);
    // Anchor's draft used 1,150 tokens, over the budget, so Birch's failed before reaching the model.
    expect(of(await status(), 'COLLECTIONS')).toMatchObject({
      state: 'LIMIT_REACHED',
      label: 'Budget used up',
      waiting: 1,
      recentFailures: 1,
      detail: "The agent has used this month's token budget. 1 proposal waiting for a person; 1 task failed in the last 24 hours.",
    });
    await setAgent('COLLECTIONS', { enabled: true, monthlyTokenLimit: null });
    expect(of(await status(), 'COLLECTIONS')).toMatchObject({ state: 'NEEDS_REVIEW', label: 'Waiting for you', tone: 'warning' });
  });

  it('shows recent failures once nothing waits, and off after the emergency stop', async () => {
    const drafts = (await ctx.http().get(`${org.base}/collections/reminders`).set(owner.auth).expect(200)).body as { id: string; status: string }[];
    await ctx
      .http()
      .post(`${org.base}/collections/reminders/${drafts.find((d) => d.status === 'READY')!.id}/reject`)
      .set(owner.auth)
      .send({ note: 'Called them instead' })
      .expect(200);
    expect(of(await status(), 'COLLECTIONS')).toMatchObject({ state: 'HAD_FAILURES', label: 'Recent failures', detail: 'Ready, but 1 task failed in the last 24 hours.' });
    await ctx.http().post(`${org.base}/ai-control/stop`).set(owner.auth).send({ reason: 'Checking the reminders' }).expect(200);
    expect((await status()).every((a) => a.state === 'OFF')).toBe(true);
  });
});
