import { describe, expect, it } from 'vitest';
import { agentStatus } from '../src/agent-status';

const idle = { block: null, running: 0, waiting: 0, recentFailures: 0 } as const;

describe('agent status', () => {
  it('is ready when nothing stops it and nothing is running or waiting', () => {
    expect(agentStatus(idle)).toMatchObject({ state: 'READY', label: 'Ready', tone: 'positive', active: false });
  });
  it('puts what stops the agent first, even while work runs', () => {
    expect(agentStatus({ ...idle, block: 'AI_SHUTDOWN', running: 2 })).toMatchObject({ state: 'STOPPED', active: false });
    expect(agentStatus({ ...idle, block: 'AI_NOT_CONFIGURED' }).state).toBe('NOT_SET_UP');
    expect(agentStatus({ ...idle, block: 'AGENT_OFF', waiting: 3 })).toMatchObject({ state: 'OFF', detail: 'This agent is turned off in the AI control center. 3 proposals waiting for a person.' });
    expect(agentStatus({ ...idle, block: 'AI_BUDGET_REACHED' })).toMatchObject({ state: 'LIMIT_REACHED', label: 'Budget used up' });
    expect(agentStatus({ ...idle, block: 'AI_TASK_LIMIT' }).label).toBe('Hourly limit reached');
  });
  it('shows work running, then proposals waiting, then recent failures', () => {
    expect(agentStatus({ ...idle, running: 1, waiting: 2 })).toMatchObject({ state: 'WORKING', active: true, detail: '1 task running now. 2 proposals waiting for a person.' });
    expect(agentStatus({ ...idle, waiting: 1, recentFailures: 2 })).toMatchObject({
      state: 'NEEDS_REVIEW',
      label: 'Waiting for you',
      detail: '1 proposal waiting for a person to accept or reject. 2 tasks failed in the last 24 hours.',
    });
    expect(agentStatus({ ...idle, recentFailures: 1 })).toMatchObject({ state: 'HAD_FAILURES', tone: 'negative', detail: 'Ready, but 1 task failed in the last 24 hours.' });
  });
});
