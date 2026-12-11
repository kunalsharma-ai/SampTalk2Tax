/**
 * The organisation switcher (DS-013): which organisations match what was typed, and where switching
 * lands. Switching keeps the section the person is in (Sales → Invoices stays there) but drops a
 * record id and anything after it, since a record belongs to one organisation only.
 */

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Path parts that name one record or one period, so they never carry over to another organisation. */
const RECORD = /^(\d{4}(-\d{2}){0,2}|\d{4}-Q[1-4]|FY\d{4}(-Q[1-4])?|new|edit)$/;

export function switchTarget(pathname: string, toOrgId: string): string {
  const parts = pathname.split('?')[0]!.split('/').filter(Boolean);
  if (parts[0] !== 'orgs' || parts.length < 2) return `/orgs/${toOrgId}`;
  const kept: string[] = [];
  for (const p of parts.slice(2)) {
    if (ID.test(p) || RECORD.test(p) || p.startsWith('[')) break;
    kept.push(p);
  }
  return `/orgs/${toOrgId}${kept.length ? `/${kept.join('/')}` : ''}`;
}

export interface SwitchableOrg {
  id: string;
  name: string;
  legalName: string | null;
  countryCode: string;
  functionalCurrency: string;
  isDemo: boolean;
}

/** Organisations whose name, legal name, country or currency holds every word typed; the current one first among equals. */
export function matchOrgs<T extends SwitchableOrg>(orgs: T[], query: string): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = (o: T) => `${o.name} ${o.legalName ?? ''} ${o.countryCode} ${o.functionalCurrency}${o.isDemo ? ' demo demonstration' : ''}`.toLowerCase();
  return orgs.filter((o) => words.every((w) => hay(o).includes(w)));
}

/** Real organisations first, then demonstrations, each by name. */
export function groupOrgs<T extends SwitchableOrg>(orgs: T[]): { label: string; orgs: T[] }[] {
  const by = (a: T, b: T) => a.name.localeCompare(b.name);
  return [
    { label: 'Your organisations', orgs: orgs.filter((o) => !o.isDemo).sort(by) },
    { label: 'Demonstration organisations', orgs: orgs.filter((o) => o.isDemo).sort(by) },
  ].filter((g) => g.orgs.length);
}
