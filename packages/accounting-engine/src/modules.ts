/**
 * Modules an organisation uses (NAV-048): each optional part of the menu can be turned off, so
 * people see only what is relevant to the business. Overview, Accounting, Reports and Governance
 * are always on: the books, their reports and the organisation's own settings cannot be hidden.
 * Turning a module off hides it from the menu and the command palette; nothing is deleted and
 * links to its pages keep working.
 */
import type { Industry, SetupProfile } from './setup';

export interface ModuleInfo {
  /** The menu group this module is. */
  key: string;
  label: string;
  description: string;
  /** Always on. */
  required: boolean;
  /** Only offered in these countries (empty: everywhere). */
  countries: readonly string[];
}

export const MODULES: readonly ModuleInfo[] = [
  { key: 'Overview', label: 'Overview', description: 'Dashboard, copilot, alerts, approvals and your tasks.', required: true, countries: [] },
  { key: 'Sales', label: 'Sales', description: 'Leads, quotations, orders, invoices, receipts, contracts and collections.', required: false, countries: [] },
  { key: 'Purchases', label: 'Purchases', description: 'Vendors, purchase orders, bills, payments and supplier checks.', required: false, countries: [] },
  { key: 'Inventory', label: 'Inventory', description: 'Stock items, receipts, issues, write-offs and counts at weighted average cost, and stock valuation against the ledger.', required: false, countries: [] },
  { key: 'Banking', label: 'Banking', description: 'Bank accounts, statements, feeds and reconciliation.', required: false, countries: [] },
  { key: 'Expenses', label: 'Expenses', description: 'Employee expense claims, trips, company cards and receipts.', required: false, countries: [] },
  { key: 'Payroll', label: 'Payroll', description: 'Employees, salary structures, pay runs, statutory dues and leave.', required: false, countries: ['IN'] },
  { key: 'Accounting', label: 'Accounting', description: 'Chart of accounts, journals, periods, fixed assets and consolidation.', required: true, countries: [] },
  { key: 'Reports', label: 'Reports', description: 'Financial statements, the reporting studio and dashboards.', required: true, countries: [] },
  { key: 'Tax', label: 'Tax', description: 'Tax rates, returns, withholding, compliance calendar and notices.', required: false, countries: [] },
  { key: 'Planning', label: 'Planning', description: 'Budgets, forecasts, the digital twin and the virtual CFO.', required: false, countries: [] },
  { key: 'Governance', label: 'Governance', description: 'Team, roles, audit, controls, integrations and settings.', required: true, countries: [] },
];

export const OPTIONAL_MODULE_KEYS = MODULES.filter((m) => !m.required).map((m) => m.key);

/** The modules offered to an organisation in this country. */
export function modulesFor(countryCode: string): ModuleInfo[] {
  return MODULES.filter((m) => !m.countries.length || m.countries.includes(countryCode));
}

/** Problems with a choice of modules to turn off; empty when it can be saved. */
export function moduleChoiceIssues(hidden: readonly string[], countryCode: string): string[] {
  const issues: string[] = [];
  const offered = new Map(modulesFor(countryCode).map((m) => [m.key, m]));
  if (new Set(hidden).size !== hidden.length) issues.push('A module is listed twice');
  for (const key of hidden) {
    const m = offered.get(key);
    if (!m) issues.push(`There is no module called ${key}`);
    else if (m.required) issues.push(`${m.label} is always on`);
  }
  return issues;
}

/** Industries that usually have no employee expense claims or payroll of their own to run. */
const NO_STAFF_SIZES = new Set(['MICRO']);
const LIGHT_PURCHASING: readonly Industry[] = ['PROFESSIONAL_SERVICES', 'SOFTWARE', 'EDUCATION'];

/**
 * Modules the setup profile suggests turning off, each with the reason. Only a suggestion:
 * nothing changes until a person saves the choice.
 */
export function suggestHiddenModules(profile: Pick<SetupProfile, 'industry' | 'size'>, countryCode: string): { key: string; reason: string }[] {
  const out: { key: string; reason: string }[] = [];
  const offered = new Set(modulesFor(countryCode).map((m) => m.key));
  if (profile.size && NO_STAFF_SIZES.has(profile.size)) {
    if (offered.has('Payroll')) out.push({ key: 'Payroll', reason: 'A business of 1 to 10 people often runs payroll outside its books; turn it on when you pay staff here.' });
    out.push({ key: 'Expenses', reason: 'With 1 to 10 people, expenses are usually entered as bills or journals rather than employee claims.' });
  }
  if (profile.industry && LIGHT_PURCHASING.includes(profile.industry) && profile.size === 'MICRO') {
    out.push({ key: 'Planning', reason: 'A small service business can start with the books and reports, and add budgets and forecasts later.' });
  }
  if (profile.industry && LIGHT_PURCHASING.includes(profile.industry)) {
    out.push({ key: 'Inventory', reason: 'A services or software business usually holds no stock; turn Inventory on if you start selling goods.' });
  }
  return out;
}
