import { describe, expect, it } from 'vitest';
import { groupOrgs, matchOrgs, switchTarget } from '../src/lib/org-switch';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const R = '33333333-3333-4333-8333-333333333333';

describe('switching organisation', () => {
  it('keeps the section but never a record, a period or a form', () => {
    expect(switchTarget(`/orgs/${A}`, B)).toBe(`/orgs/${B}`);
    expect(switchTarget(`/orgs/${A}/sales/invoices`, B)).toBe(`/orgs/${B}/sales/invoices`);
    expect(switchTarget(`/orgs/${A}/sales/invoices/${R}`, B)).toBe(`/orgs/${B}/sales/invoices`);
    expect(switchTarget(`/orgs/${A}/banking/${R}/ai`, B)).toBe(`/orgs/${B}/banking`);
    expect(switchTarget(`/orgs/${A}/sales/invoices/new`, B)).toBe(`/orgs/${B}/sales/invoices`);
    expect(switchTarget(`/orgs/${A}/reports/executive/FY2027-Q2`, B)).toBe(`/orgs/${B}/reports/executive`);
    expect(switchTarget(`/orgs/${A}/payroll/2026-11`, B)).toBe(`/orgs/${B}/payroll`);
    expect(switchTarget(`/orgs/${A}/reports/pnl?from=2026-01-01`, B)).toBe(`/orgs/${B}/reports/pnl`);
    expect(switchTarget('/account', B)).toBe(`/orgs/${B}`);
  });
  it('finds organisations by any word of their name, country or currency', () => {
    const orgs = [
      { id: A, name: 'Marigold Stores', legalName: 'Marigold Stores Private Limited', countryCode: 'IN', functionalCurrency: 'INR', isDemo: false },
      { id: B, name: 'Brennholz GmbH', legalName: null, countryCode: 'DE', functionalCurrency: 'EUR', isDemo: true },
    ];
    expect(matchOrgs(orgs, '').map((o) => o.id)).toEqual([A, B]);
    expect(matchOrgs(orgs, 'private MARI').map((o) => o.id)).toEqual([A]);
    expect(matchOrgs(orgs, 'eur').map((o) => o.id)).toEqual([B]);
    expect(matchOrgs(orgs, 'demo').map((o) => o.id)).toEqual([B]);
    expect(matchOrgs(orgs, '.*')).toEqual([]);
    expect(groupOrgs(orgs).map((g) => [g.label, g.orgs.length])).toEqual([
      ['Your organisations', 1],
      ['Demonstration organisations', 1],
    ]);
  });
});
