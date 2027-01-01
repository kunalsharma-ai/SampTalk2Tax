import { describe, expect, it } from 'vitest';
import { ar } from '../src/lib/messages/ar';
import { hi } from '../src/lib/messages/hi';
import { EMPLOYEE_NAV, NAV } from '../src/lib/nav';

describe('Hindi interface text', () => {
  const labels = [...NAV, ...EMPLOYEE_NAV].flatMap((g) => [g.group, ...g.items.map((i) => i.label)]);

  it('covers every navigation group and item', () => {
    expect(labels.filter((l) => !hi[l])).toEqual([]);
  });

  it('never gives two different navigation entries the same words', () => {
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const l of new Set(labels)) {
      const h = hi[l]!;
      if (seen.has(h)) clashes.push(`${seen.get(h)} / ${l} → ${h}`);
      seen.set(h, l);
    }
    expect(clashes).toEqual([]);
  });

  it('covers the headings, labels and buttons the shared components show most', () => {
    // Table headings, field labels and buttons are translated by the shared components, so the
    // words that appear on most screens must be in the catalogue.
    const common = ['Status', 'Amount', 'Date', 'Cancel', 'Save', 'Name', 'Month', 'Reason', 'Total', 'Due', 'Description', 'Customer', 'Vendor', 'Account', 'Balance', 'Reference', 'Edit', 'Debit', 'Credit', 'Close', 'Add', 'Remove', 'Delete', 'Approve', 'Reject', 'Download', 'Search', 'Could not load'];
    expect(common.filter((w) => !hi[w])).toEqual([]);
  });

  it('keeps every {placeholder} of the English text', () => {
    const bad = Object.entries(hi).filter(([en, h]) => (en.match(/\{\w+\}/g) ?? []).some((p) => !h.includes(p)));
    expect(bad).toEqual([]);
  });
});

describe('Arabic interface text (I18N-012)', () => {
  const labels = [...NAV, ...EMPLOYEE_NAV].flatMap((g) => [g.group, ...g.items.map((i) => i.label)]);

  it('covers every navigation group and item, and the words the shared components show most', () => {
    // Names of returns stay as the law writes them, so they need no Arabic entry.
    const asWritten = ['BAS (GST)'];
    expect(labels.filter((l) => !ar[l] && !asWritten.includes(l))).toEqual([]);
    const common = ['Status', 'Amount', 'Date', 'Cancel', 'Save', 'Name', 'Total', 'Due', 'Customer', 'Vendor', 'Account', 'Balance', 'Edit', 'Debit', 'Credit', 'Close', 'Add', 'Delete', 'Approve', 'Reject', 'Search', 'Sign out'];
    expect(common.filter((w) => !ar[w])).toEqual([]);
  });

  it('only translates text the app shows, in Arabic script, keeping placeholders', () => {
    // Every key is also in the Hindi catalogue, which is kept against the app's own text.
    expect(Object.keys(ar).filter((k) => !(k in hi))).toEqual([]);
    expect(Object.entries(ar).filter(([, v]) => !/[\u0600-\u06FF]/.test(v))).toEqual([]);
    expect(Object.entries(ar).filter(([en, v]) => (en.match(/\{\w+\}/g) ?? []).some((p) => !v.includes(p)))).toEqual([]);
  });

  it('never gives two different navigation entries the same words', () => {
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const l of new Set(labels)) {
      const a = ar[l];
      if (!a) continue;
      if (seen.has(a)) clashes.push(`${seen.get(a)} / ${l} → ${a}`);
      seen.set(a, l);
    }
    expect(clashes).toEqual([]);
  });
});
