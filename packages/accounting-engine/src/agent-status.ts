/**
 * Agent status indicators (DS-016): one plain status for each AI agent, worked out from what stops it
 * (the same checks an agent runs before it calls the AI model), what it is doing now, and what waits
 * for a person. The first that applies wins, so a stopped agent never shows as ready.
 */

export type AgentBlockCode = 'AI_SHUTDOWN' | 'AI_NOT_CONFIGURED' | 'MODEL_NOT_ALLOWED' | 'AI_TASK_LIMIT' | 'AI_OFF' | 'AGENT_OFF' | 'AI_BUDGET_REACHED' | 'AI_CREDITS_USED_UP';

export type AgentState = 'STOPPED' | 'NOT_SET_UP' | 'OFF' | 'LIMIT_REACHED' | 'WORKING' | 'NEEDS_REVIEW' | 'HAD_FAILURES' | 'READY';

export interface AgentStatusInput {
  /** Why the agent may not call the AI model now, if anything stops it. */
  block: AgentBlockCode | null;
  /** Tasks running now. */
  running: number;
  /** Proposals waiting for a person to accept or reject. */
  waiting: number;
  /** Tasks that failed in the last 24 hours. */
  recentFailures: number;
}

export interface AgentStatus {
  state: AgentState;
  label: string;
  tone: 'positive' | 'negative' | 'warning' | 'neutral' | 'accent';
  /** Whether the indicator shows activity (it pulses, unless the person asked for less motion). */
  active: boolean;
  detail: string;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function agentStatus(i: AgentStatusInput): AgentStatus {
  const extra = [i.waiting ? `${plural(i.waiting, 'proposal')} waiting for a person` : null, i.recentFailures ? `${plural(i.recentFailures, 'task')} failed in the last 24 hours` : null]
    .filter(Boolean)
    .join('; ');
  const withExtra = (s: string) => (extra ? `${s} ${extra[0]!.toUpperCase()}${extra.slice(1)}.` : s);
  switch (i.block) {
    case 'AI_SHUTDOWN':
      return { state: 'STOPPED', label: 'Stopped', tone: 'negative', active: false, detail: withExtra('AI is stopped across Talk2Tax by the people who run it.') };
    case 'AI_NOT_CONFIGURED':
      return { state: 'NOT_SET_UP', label: 'Not set up', tone: 'neutral', active: false, detail: 'AI is not set up: an owner or admin adds a Claude API key in Settings → Integrations.' };
    case 'AI_OFF':
      return { state: 'OFF', label: 'Off', tone: 'neutral', active: false, detail: withExtra('AI is off for this organisation.') };
    case 'AGENT_OFF':
      return { state: 'OFF', label: 'Off', tone: 'neutral', active: false, detail: withExtra('This agent is turned off in the AI control center.') };
    case 'MODEL_NOT_ALLOWED':
      return {
        state: 'OFF',
        label: 'Model not allowed',
        tone: 'warning',
        active: false,
        detail: withExtra('The AI model in use is not allowed; an owner or admin chooses another in Settings → Integrations.'),
      };
    case 'AI_TASK_LIMIT':
      return { state: 'LIMIT_REACHED', label: 'Hourly limit reached', tone: 'warning', active: false, detail: withExtra('The agent has started all the tasks it may in the last hour.') };
    case 'AI_BUDGET_REACHED':
      return { state: 'LIMIT_REACHED', label: 'Budget used up', tone: 'warning', active: false, detail: withExtra("The agent has used this month's token budget.") };
    case 'AI_CREDITS_USED_UP':
      return { state: 'LIMIT_REACHED', label: 'AI requests used up', tone: 'warning', active: false, detail: withExtra("The plan's AI requests for this month are used up.") };
    case null:
      break;
  }
  if (i.running > 0) return { state: 'WORKING', label: 'Working', tone: 'accent', active: true, detail: withExtra(`${plural(i.running, 'task')} running now.`) };
  if (i.waiting > 0)
    return {
      state: 'NEEDS_REVIEW',
      label: 'Waiting for you',
      tone: 'warning',
      active: false,
      detail: `${plural(i.waiting, 'proposal')} waiting for a person to accept or reject.${i.recentFailures ? ` ${plural(i.recentFailures, 'task')} failed in the last 24 hours.` : ''}`,
    };
  if (i.recentFailures > 0)
    return { state: 'HAD_FAILURES', label: 'Recent failures', tone: 'negative', active: false, detail: `Ready, but ${plural(i.recentFailures, 'task')} failed in the last 24 hours.` };
  return { state: 'READY', label: 'Ready', tone: 'positive', active: false, detail: 'On and ready; nothing running or waiting.' };
}
