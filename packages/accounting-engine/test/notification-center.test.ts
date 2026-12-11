import { describe, expect, it } from 'vitest';
import { alertLevel, notificationCenter, taskLevel, type Notice } from '../src/notification-center';

const n = (id: string, at: string, level: Notice['level'] = 'info', kind: Notice['kind'] = 'TASK'): Notice => ({ kind, id, title: id, detail: null, level, at, href: `/x/${id}` });

describe('notification center', () => {
  it('lists newest first, the more serious first at the same moment', () => {
    const c = notificationCenter([n('a', '2026-12-01T10:00:00Z'), n('b', '2026-12-03T10:00:00Z', 'info'), n('c', '2026-12-03T10:00:00Z', 'critical', 'ALERT')], null);
    expect(c.items.map((i) => i.id)).toEqual(['c', 'b', 'a']);
    expect(c.counts).toEqual({ ALERT: 1, APPROVAL: 0, TASK: 2 });
    expect(c.critical).toBe(1);
  });

  it('counts as unread what arrived after the person last looked', () => {
    const list = [n('a', '2026-12-01T10:00:00Z'), n('b', '2026-12-03T10:00:00Z'), n('c', '2026-12-04T10:00:00Z')];
    expect(notificationCenter(list, null).unread).toBe(3);
    const c = notificationCenter(list, '2026-12-03T10:00:00Z');
    expect(c.unread).toBe(1);
    expect(c.items.map((i) => [i.id, i.unread])).toEqual([
      ['c', true],
      ['b', false],
      ['a', false],
    ]);
  });

  it('keeps the newest within the limit but counts every unread one', () => {
    const list = Array.from({ length: 40 }, (_, i) => n(`t${String(i).padStart(2, '0')}`, `2026-12-${String((i % 28) + 1).padStart(2, '0')}T00:00:00Z`));
    const c = notificationCenter(list, null, 10);
    expect(c.items).toHaveLength(10);
    expect(c.unread).toBe(40);
    expect(c.total).toBe(40);
  });

  it('turns severities and due dates into levels', () => {
    expect(['CRITICAL', 'WARNING', 'INFO'].map(alertLevel)).toEqual(['critical', 'warning', 'info']);
    expect(taskLevel('2026-12-10', '2026-12-11')).toBe('critical');
    expect(taskLevel('2026-12-11', '2026-12-11')).toBe('warning');
    expect(taskLevel('2026-12-12', '2026-12-11')).toBe('info');
    expect(taskLevel(null, '2026-12-11')).toBe('info');
  });
});
