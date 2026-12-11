import { describe, expect, it } from 'vitest';
import { runPath } from '../src/lib/workflows';

const base = { triggerLabel: 'Invoice posted', status: 'SUCCEEDED' as const, branch: 'THEN' as const };
const act = (position: number, type: 'CREATE_TASK' | 'WEBHOOK' | 'SEND_EMAIL', status: 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'SKIPPED') =>
  ({ position, type, status, input: {}, attempts: [], error: null }) as never;

describe('workflow run path', () => {
  it('goes from the trigger through the conditions to each action', () => {
    const steps = runPath({
      ...base,
      conditions: [{ label: 'Total is at least 100000', passed: true, actual: '180000.00' }],
      actions: [act(0, 'CREATE_TASK', 'SUCCEEDED'), act(1, 'WEBHOOK', 'PENDING')],
    });
    expect(steps.map((s) => [s.label, s.state, s.detail])).toEqual([
      ['Invoice posted', 'done', 'Started the run'],
      ['1 condition', 'done', 'All hold'],
      ['1. Task', 'done', 'Done'],
      ['2. Webhook', 'waiting', 'Waiting to send'],
    ]);
  });
  it('shows where a run stopped when conditions do not hold, or took the otherwise branch', () => {
    const conds = [
      { label: 'a', passed: true, actual: null },
      { label: 'b', passed: false, actual: null },
    ];
    expect(runPath({ ...base, status: 'SKIPPED', branch: null, conditions: conds, actions: [] }).map((s) => [s.state, s.detail])).toEqual([
      ['done', 'Started the run'],
      ['skipped', '1 did not hold: nothing more was done'],
    ]);
    expect(
      runPath({ ...base, branch: 'OTHERWISE', conditions: conds, actions: [act(0, 'SEND_EMAIL', 'FAILED')] })
        .slice(1)
        .map((s) => [s.label, s.state, s.detail]),
    ).toEqual([
      ['2 conditions', 'done', '1 did not hold: the otherwise actions ran'],
      ['1. Email', 'failed', 'Failed'],
    ]);
  });
});
