import { D } from '@talk2tax/accounting-engine';

/**
 * UK Construction Industry Scheme (TAX-037, a withholding jurisdiction after India's TDS/TCS): a
 * contractor deducts tax from what it pays subcontractors for construction work and pays it to
 * HMRC each tax month, sends a monthly return (CIS300) and gives each subcontractor a statement of
 * what was deducted.
 *
 * Rules used here (GOV.UK "Construction Industry Scheme: guide for contractors and
 * subcontractors", CIS340; written from memory and to be checked by a tax adviser before relying
 * on them):
 * - The rate follows the subcontractor's verification with HMRC: gross payment status 0%,
 *   registered (net) 20%, and 30% when HMRC cannot match them ("unmatched") or they were not
 *   verified.
 * - The deduction is worked out on the payment without VAT and without the cost of materials the
 *   subcontractor bought for the job (also plant hire and fuel, which count as materials here).
 *   Labour, travel and subsistence are all subject to it. Pence are rounded down.
 * - A tax month runs from the 6th of one month to the 5th of the next. The monthly return and the
 *   subcontractor statements are due by the 19th after the tax month ends; the deductions must be
 *   paid to HMRC by the 22nd when paid electronically.
 * - A nil return is due for a month with no payments, unless HMRC has been told the contractor is
 *   inactive.
 *
 * Not modelled: the VAT domestic reverse charge for construction services, deemed contractors,
 * CITB levy, cost of materials checks beyond what the contractor enters, and sending anything to
 * HMRC (the return is entered in HMRC's service and recorded here as filed).
 */

export const CIS_STATUSES = ['GROSS', 'NET', 'UNMATCHED'] as const;
export type CisStatus = (typeof CIS_STATUSES)[number];
export const CIS_RATE: Record<CisStatus, string> = { GROSS: '0', NET: '20', UNMATCHED: '30' };
export const CIS_STATUS_LABEL: Record<CisStatus, string> = { GROSS: 'Gross payment (0%)', NET: 'Registered (20%)', UNMATCHED: 'Unmatched or not verified (30%)' };

const isDigit = (c: string) => c >= '0' && c <= '9';
const isLetter = (c: string) => c >= 'A' && c <= 'Z';

/** A Unique Taxpayer Reference: 10 digits (spaces allowed). Returns the problem, or null. */
export function utrIssue(raw: string): string | null {
  const v = raw.split(' ').join('');
  if (v.length !== 10 || ![...v].every(isDigit)) return 'A UTR is 10 digits';
  return null;
}

/** HMRC's verification reference: V and 10 digits, with 2 letters after for an unmatched subcontractor (V1234567890AB). */
export function verificationIssue(raw: string, status: CisStatus): string | null {
  const v = raw.trim().toUpperCase().split('/').join('');
  if (v.length < 11 || v[0] !== 'V' || ![...v.slice(1, 11)].every(isDigit)) return 'A verification number is V followed by 10 digits';
  const suffix = v.slice(11);
  if (status === 'UNMATCHED') {
    if (suffix.length !== 2 || ![...suffix].every(isLetter)) return 'An unmatched verification number ends in 2 letters';
  } else if (suffix.length) return 'Only an unmatched verification number has letters at the end';
  return null;
}

export function normaliseVerification(raw: string): string {
  return raw.trim().toUpperCase().split('/').join('');
}

export interface CisDeduction {
  gross: string;
  materials: string;
  /** What the deduction is worked out on: gross less materials. */
  subject: string;
  rate: string;
  deduction: string;
  /** What the subcontractor is paid: gross less the deduction (VAT is paid in full on top). */
  net: string;
}

/**
 * The deduction on one bill. `gross` is the bill without VAT; `materials` is the part of it that
 * is the subcontractor's materials (cannot be more than the gross).
 */
export function cisDeduction(input: { gross: string; materials: string; status: CisStatus }): CisDeduction {
  const gross = new D(input.gross);
  const materials = new D(input.materials);
  if (gross.lt(0)) throw new Error('The amount without VAT cannot be negative');
  if (materials.lt(0) || materials.gt(gross)) throw new Error('Materials must be between 0 and the amount without VAT');
  const subject = gross.minus(materials);
  const rate = CIS_RATE[input.status];
  const deduction = subject.times(rate).div(100).toDecimalPlaces(2, D.ROUND_DOWN);
  return { gross: gross.toFixed(2), materials: materials.toFixed(2), subject: subject.toFixed(2), rate, deduction: deduction.toFixed(2), net: gross.minus(deduction).toFixed(2) };
}

export interface CisMonth {
  /** The tax month's key: the calendar month it ends in, YYYY-MM (6 Nov to 5 Dec 2026 is 2026-12). */
  key: string;
  from: string;
  to: string;
  label: string;
  /** Return and subcontractor statements due. */
  returnDue: string;
  /** Deductions to be paid to HMRC (electronic payment). */
  paymentDue: string;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** The tax month with this key (YYYY-MM: the month it ends in). */
export function cisMonth(key: string): CisMonth {
  const y = Number(key.slice(0, 4));
  const m = Number(key.slice(5, 7));
  if (!/^\d{4}-\d{2}$/.test(key) || m < 1 || m > 12) throw new Error('A tax month is YYYY-MM');
  const py = m === 1 ? y - 1 : y;
  const pm = m === 1 ? 12 : m - 1;
  return {
    key,
    from: iso(py, pm, 6),
    to: iso(y, m, 5),
    label: `6 ${MONTHS[pm - 1]} ${py === y ? '' : `${py} `}to 5 ${MONTHS[m - 1]} ${y}`.replace('  ', ' '),
    returnDue: iso(y, m, 19),
    paymentDue: iso(y, m, 22),
  };
}

/** The tax month a date (YYYY-MM-DD) falls in. */
export function cisMonthOf(date: string): CisMonth {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const d = Number(date.slice(8, 10));
  if (d <= 5) return cisMonth(`${y}-${pad(m)}`);
  return cisMonth(m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`);
}

/** The UK tax year (6 April to 5 April) a tax month belongs to, as 2026-27. */
export function cisTaxYear(key: string): string {
  const y = Number(key.slice(0, 4));
  const m = Number(key.slice(5, 7));
  const start = m >= 5 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

export interface CisReturnLine {
  subcontractorId: string;
  name: string;
  status: CisStatus;
  utrLast4: string | null;
  verification: string | null;
  gross: string;
  materials: string;
  deduction: string;
  bills: number;
}

export interface CisReturn {
  month: CisMonth;
  nil: boolean;
  lines: CisReturnLine[];
  totals: { gross: string; materials: string; deduction: string };
  /** Problems to fix before filing. */
  issues: string[];
}

/** The monthly return from the deductions recorded in a tax month, one line per subcontractor. */
export function cisReturn(
  month: CisMonth,
  deductions: { subcontractorId: string; name: string; status: CisStatus; utrLast4: string | null; verification: string | null; gross: string; materials: string; deduction: string }[],
): CisReturn {
  const by = new Map<string, CisReturnLine>();
  for (const d of deductions) {
    const l = by.get(d.subcontractorId) ?? {
      subcontractorId: d.subcontractorId,
      name: d.name,
      status: d.status,
      utrLast4: d.utrLast4,
      verification: d.verification,
      gross: '0.00',
      materials: '0.00',
      deduction: '0.00',
      bills: 0,
    };
    l.gross = new D(l.gross).plus(d.gross).toFixed(2);
    l.materials = new D(l.materials).plus(d.materials).toFixed(2);
    l.deduction = new D(l.deduction).plus(d.deduction).toFixed(2);
    l.bills++;
    by.set(d.subcontractorId, l);
  }
  const lines = [...by.values()].sort((a, b) => a.name.localeCompare(b.name));
  const issues: string[] = [];
  for (const l of lines) {
    if (!l.utrLast4) issues.push(`${l.name} has no UTR on file`);
    if (l.status !== 'GROSS' && !l.verification) issues.push(`${l.name} has no verification number on file`);
  }
  const sum = (k: 'gross' | 'materials' | 'deduction') => lines.reduce((s, l) => s.plus(l[k]), new D(0)).toFixed(2);
  return { month, nil: lines.length === 0, lines, totals: { gross: sum('gross'), materials: sum('materials'), deduction: sum('deduction') }, issues };
}
