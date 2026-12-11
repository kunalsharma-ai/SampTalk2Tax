import { describe, expect, it } from 'vitest';
import { MODULES, OPTIONAL_MODULE_KEYS, moduleChoiceIssues, modulesFor, suggestHiddenModules } from '../src/modules';

describe('modules an organisation uses (NAV-048)', () => {
  it('keeps the books, reports and governance always on', () => {
    expect(MODULES.filter((m) => m.required).map((m) => m.key)).toEqual(['Overview', 'Accounting', 'Reports', 'Governance']);
    expect(OPTIONAL_MODULE_KEYS).toEqual(['Sales', 'Purchases', 'Inventory', 'Banking', 'Expenses', 'Payroll', 'Tax', 'Planning']);
  });

  it('offers payroll only in India', () => {
    expect(modulesFor('IN').map((m) => m.key)).toContain('Payroll');
    expect(modulesFor('GB').map((m) => m.key)).not.toContain('Payroll');
  });

  it('checks a choice', () => {
    expect(moduleChoiceIssues(['Payroll', 'Planning'], 'IN')).toEqual([]);
    expect(moduleChoiceIssues(['Accounting'], 'IN')).toEqual(['Accounting is always on']);
    expect(moduleChoiceIssues(['Payroll'], 'GB')).toEqual(['There is no module called Payroll']);
    expect(moduleChoiceIssues(['Tax', 'Tax'], 'IN')).toEqual(['A module is listed twice']);
    expect(moduleChoiceIssues(['Nonsense'], 'IN')).toEqual(['There is no module called Nonsense']);
  });

  it('suggests what a very small business may not need, with reasons', () => {
    expect(suggestHiddenModules({ industry: 'SOFTWARE', size: 'MICRO' }, 'IN').map((s) => s.key)).toEqual(['Payroll', 'Expenses', 'Planning', 'Inventory']);
    expect(suggestHiddenModules({ industry: 'RETAIL', size: 'MICRO' }, 'GB').map((s) => s.key)).toEqual(['Expenses']);
    expect(suggestHiddenModules({ industry: 'MANUFACTURING', size: 'MEDIUM' }, 'IN')).toEqual([]);
    expect(suggestHiddenModules({ industry: null, size: null }, 'IN')).toEqual([]);
    expect(suggestHiddenModules({ industry: 'SOFTWARE', size: 'MICRO' }, 'IN').every((s) => s.reason.length > 20)).toBe(true);
  });
});
