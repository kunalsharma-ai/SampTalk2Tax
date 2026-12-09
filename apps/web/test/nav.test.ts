import { describe, expect, it } from 'vitest';
import { navFor } from '../src/lib/nav';

const hrefs = (org: Parameters<typeof navFor>[0]) => navFor(org).flatMap((g) => g.items.map((i) => i.href));

describe('navigation by country', () => {
  it('shows the India tax and payroll pages only in India', () => {
    const india = hrefs({ role: 'OWNER', countryCode: 'IN' });
    expect(india).toEqual(expect.arrayContaining(['/tax/gst-returns', '/tax/e-invoices', '/tax/tds-tcs', '/payroll/runs', '/settings/country-module']));
    const uk = hrefs({ role: 'OWNER', countryCode: 'GB' });
    for (const h of ['/tax/gst-returns', '/tax/e-invoices', '/tax/e-way-bills', '/tax/tds-tcs', '/tax/compliance', '/settings/gst', '/payroll/runs']) expect(uk).not.toContain(h);
    expect(uk).toEqual(expect.arrayContaining(['/settings/tax-rates', '/settings/country-module', '/sales/invoices', '/tax/vat-return']));
    expect(india).not.toContain('/tax/vat-return');
    const singapore = navFor({ role: 'OWNER', countryCode: 'SG' }).flatMap((g) => g.items);
    expect(singapore.filter((i) => i.href === '/tax/vat-return').map((i) => i.label)).toEqual(['GST return']);
    expect(singapore.map((i) => i.href)).not.toContain('/tax/gst-returns');
    for (const h of ['/tax/gst-payments', '/tax/gst-reconciliation', '/tax/reverse-charge']) expect(uk).not.toContain(h);
    expect(navFor({ role: 'OWNER', countryCode: 'GB' }).map((g) => g.group)).not.toContain('Payroll');
  });

  it('keeps role rules', () => {
    expect(hrefs({ role: 'EMPLOYEE', countryCode: 'IN' })).toEqual(['/expenses', '/expenses/report', '/expenses/trips', '/expenses/cards', '/guide', '/support']);
    expect(hrefs({ role: 'VIEWER', countryCode: 'IN' })).not.toContain('/automations');
  });
});

describe('feature flags in the menu', () => {
  const flagged = (flags?: Record<string, boolean>) => navFor({ role: 'OWNER', countryCode: 'IN' }, flags).flatMap((g) => g.items.map((i) => i.href));
  it('show a flagged module once its flag is known to be on', () => {
    expect(flagged()).not.toContain('/benchmarking');
    expect(flagged({ benchmarking: true, 'forecast-lab': true, 'disaster-simulation': true, opportunities: true })).toContain('/benchmarking');
  });
  it('hide it while the flag is off, leaving the rest of the group', () => {
    const items = flagged({ benchmarking: false, 'forecast-lab': true, 'disaster-simulation': true, opportunities: true });
    expect(items).not.toContain('/benchmarking');
    expect(items).toContain('/planning/forecast-lab');
    expect(items).toContain('/planning/budgets');
  });
});

describe('modules the organisation turned off (NAV-048)', () => {
  const groups = (hidden?: string[]) => navFor({ role: 'OWNER', countryCode: 'IN' }, undefined, hidden).map((g) => g.group);
  it('leave the menu, and nothing else does', () => {
    expect(groups()).toContain('Payroll');
    const without = groups(['Payroll', 'Planning']);
    expect(without).not.toContain('Payroll');
    expect(without).not.toContain('Planning');
    expect(without).toEqual(groups().filter((g) => g !== 'Payroll' && g !== 'Planning'));
  });
  it('always lists the Modules page itself', () => {
    expect(navFor({ role: 'VIEWER', countryCode: 'GB' }).flatMap((g) => g.items.map((i) => i.href))).toContain('/settings/modules');
  });
});
