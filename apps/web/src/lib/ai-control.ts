export type AiAgentKey = 'COPILOT' | 'COLLECTIONS' | 'BANKING' | 'CLOSE' | 'CFO';

export interface AiAgentView {
  key: AiAgentKey;
  name: string;
  does: string;
  level: number;
  levelLabel: string;
  approval: string | null;
  link: string;
  enabled: boolean;
  monthlyTokenLimit: number | null;
  /** The agent's own AI tasks per hour (SEC-037); null = the server's default. */
  hourlyTaskLimit: number | null;
  tasksPerHour: { limit: number | null; own: boolean; started: number; reached: boolean };
  usage: { calls: number; inputTokens: number; outputTokens: number; tokens: number; failed: number; percentOfBudget: number | null };
  budgetReached: boolean;
  /** This month's cost at the organisation's prices, by model; tokens of unpriced models are counted apart. */
  cost: { amount: string; currency: string; unpricedTokens: number; models: { model: string; inputTokens: number; outputTokens: number; cost: string | null }[] };
  accuracy: { accepted: number; acceptedWithEdits: number; rejected: number; waiting: number; rate: number | null } | null;
  running: number;
  lastUsedAt: string | null;
  changedBy: string | null;
  changedAt: string | null;
}

export interface AiControlView {
  /** Set while the people who run Talk2Tax have stopped AI for everyone (SEC-038). */
  platformShutdown: { reason: string; since: string } | null;
  /** Which AI models may be used (SEC-034). */
  modelAccess: ModelAccessView;
  month: string;
  accuracyDays: number;
  configured: boolean;
  provider: string;
  model: string;
  enabled: boolean;
  stopped: boolean;
  offReason: string | null;
  changedBy: string | null;
  changedAt: string | null;
  canManage: boolean;
  levels: { level: number; label: string }[];
  totals: { calls: number; tokens: number; failed: number; running: number; waiting: number; cost: string; unpricedTokens: number };
  currency: string;
  prices: AiModelPrice[];
  modelsUsed: string[];
  agents: AiAgentView[];
}

export interface ModelAccessView {
  /** The organisation's own list; empty = every model Talk2Tax allows. */
  organisation: string[];
  platformLimited: boolean;
  inUse: string;
  inUseAllowed: boolean;
  models: { id: string; name: string; platformAllowed: boolean; allowed: boolean }[];
}

export interface AiModelPrice {
  model: string;
  inputPerMillion: string;
  outputPerMillion: string;
  changedBy: string;
  changedAt: string;
}

/** A US dollar amount from the API (4 decimal places): cents, or more places below a cent. */
export const usd = (amount: string) => {
  const [whole, frac = ''] = amount.split('.');
  const cents = frac.padEnd(4, '0');
  const small = whole === '0' && cents.slice(0, 2) === '00' && cents !== '0000';
  return `$${Number(whole).toLocaleString('en-US')}.${small ? cents : cents.slice(0, 2)}`;
};

export const tokens = (n: number) => n.toLocaleString('en-IN');

/** "2026-11" as "November 2026". */
export const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** A copilot tool and whether the organisation allows it (SEC-030). */
export interface CopilotToolView {
  name: string;
  title: string;
  permission: string;
  enabled: boolean;
  youCanUse: boolean;
}

/** One stage of how an agent and people work together (DS-033). */
export interface HandoffStage {
  who: 'agent' | 'person' | 'result';
  label: string;
  count: number | null;
  detail: string;
}

const RESULT: Partial<Record<AiAgentKey, string>> = { COLLECTIONS: 'Sent to customers', BANKING: 'Recorded in the books', CLOSE: 'Posted to the books' };
const PROPOSES: Partial<Record<AiAgentKey, string>> = { COLLECTIONS: 'Drafts reminders', BANKING: 'Suggests bank matches', CLOSE: 'Proposes adjusting entries', COPILOT: 'Answers and proposes', CFO: 'Writes summaries' };

/**
 * Agent collaboration (DS-033): each agent's work as hand-offs, from the agent's proposals to the
 * person who decides and on to what reaches the books or a customer. Counts are the control
 * center's own (the last few days of proposals); agents that keep no proposals show the steps only.
 */
export function handoffs(a: Pick<AiAgentView, 'key' | 'running' | 'accuracy' | 'approval'>): { stages: HandoffStage[]; moving: boolean } {
  const acc = a.accuracy;
  const proposes = PROPOSES[a.key] ?? 'Proposes';
  if (!acc) {
    return {
      moving: a.running > 0,
      stages: [
        { who: 'agent', label: proposes, count: null, detail: a.running ? `${a.running} working now` : 'On request' },
        { who: 'person', label: 'A person reviews', count: null, detail: a.approval ?? 'Nothing happens until a person confirms it' },
      ],
    };
  }
  const total = acc.accepted + acc.rejected + acc.waiting;
  return {
    moving: a.running > 0 || acc.waiting > 0,
    stages: [
      { who: 'agent', label: proposes, count: total, detail: a.running ? `${a.running} working now` : `${total} ${total === 1 ? 'proposal' : 'proposals'}` },
      { who: 'person', label: 'Waiting for a person', count: acc.waiting, detail: `${acc.rejected} rejected` },
      { who: 'result', label: RESULT[a.key] ?? 'Accepted', count: acc.accepted, detail: acc.acceptedWithEdits ? `${acc.acceptedWithEdits} after a person's edits` : 'As proposed' },
    ],
  };
}
