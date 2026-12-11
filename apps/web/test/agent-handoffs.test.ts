import { describe, expect, it } from 'vitest';
import { handoffs } from '../src/lib/ai-control';

describe('agent collaboration', () => {
  it('follows proposals from the agent to the person to the books', () => {
    const h = handoffs({
      key: 'BANKING',
      running: 0,
      approval: 'A person accepts or dismisses each suggestion.',
      accuracy: { accepted: 5, acceptedWithEdits: 0, rejected: 2, waiting: 3, rate: 71.4 },
    });
    expect(h.moving).toBe(true);
    expect(h.stages.map((s) => [s.who, s.label, s.count, s.detail])).toEqual([
      ['agent', 'Suggests bank matches', 10, '10 proposals'],
      ['person', 'Waiting for a person', 3, '2 rejected'],
      ['result', 'Recorded in the books', 5, 'As proposed'],
    ]);
  });
  it('shows the steps without counts for agents that keep no proposals, and stands still when nothing is in hand', () => {
    const h = handoffs({ key: 'COPILOT', running: 0, approval: null, accuracy: null });
    expect(h).toEqual({
      moving: false,
      stages: [
        { who: 'agent', label: 'Answers and proposes', count: null, detail: 'On request' },
        { who: 'person', label: 'A person reviews', count: null, detail: 'Nothing happens until a person confirms it' },
      ],
    });
    expect(handoffs({ key: 'COLLECTIONS', running: 1, approval: null, accuracy: { accepted: 1, acceptedWithEdits: 1, rejected: 0, waiting: 0, rate: 100 } }).stages[0]!.detail).toBe('1 working now');
    expect(handoffs({ key: 'CLOSE', running: 0, approval: null, accuracy: { accepted: 0, acceptedWithEdits: 0, rejected: 0, waiting: 0, rate: null } }).moving).toBe(false);
  });
});
