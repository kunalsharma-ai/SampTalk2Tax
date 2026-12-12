/**
 * Employee advances and loans (PAY-013, PAY-014): money paid to an employee and recovered from
 * net pay in monthly instalments, or repaid directly. Recoveries come out of the month's net pay
 * after statutory deductions, oldest loan first, never more than the net pay or what is still
 * owed. Interest-free or concessional loans can be a taxable perquisite for the employee; that is
 * not worked out here and needs review by a tax adviser. All money is decimal.
 */
import { D, type Dec } from './money';

export type EmployeeLoanKind = 'ADVANCE' | 'LOAN';

export interface EmployeeLoanInput {
  kind: EmployeeLoanKind;
  principal: string;
  monthlyInstalment: string;
  /** YYYY-MM: the first month whose pay run recovers it. */
  firstRecoveryMonth: string;
  issuedOn: string;
}

const MONEY = /^\d{1,13}(\.\d{1,2})?$/;

export function employeeLoanIssues(l: EmployeeLoanInput): string[] {
  const issues: string[] = [];
  if (l.kind !== 'ADVANCE' && l.kind !== 'LOAN') issues.push('Choose an advance or a loan');
  if (!MONEY.test(l.principal ?? '') || new D(l.principal).lte(0)) issues.push('The amount must be more than 0');
  if (!MONEY.test(l.monthlyInstalment ?? '') || new D(l.monthlyInstalment).lte(0)) issues.push('The monthly recovery must be more than 0');
  else if (MONEY.test(l.principal ?? '') && new D(l.monthlyInstalment).gt(l.principal)) issues.push('The monthly recovery cannot be more than the amount');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(l.firstRecoveryMonth ?? '')) issues.push('The first recovery month must be like 2027-04');
  else if (/^\d{4}-\d{2}-\d{2}$/.test(l.issuedOn ?? '') && l.firstRecoveryMonth < l.issuedOn.slice(0, 7)) issues.push('Recovery cannot start before the month it is paid');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(l.issuedOn ?? '')) issues.push('Enter the date it is paid');
  return issues;
}

export interface LoanMovements {
  principal: string;
  recoveries: readonly { amount: string; reversed?: boolean }[];
  repayments: readonly { amount: string; reversed?: boolean }[];
}

/** What the employee still owes. */
export function employeeLoanOutstanding(l: LoanMovements): Dec {
  const live = (xs: LoanMovements['recoveries']) => xs.filter((x) => !x.reversed).reduce((a, x) => a.plus(x.amount), new D(0));
  return new D(l.principal).minus(live(l.recoveries)).minus(live(l.repayments));
}

const addMonths = (ym: string, n: number) => {
  const [y, m] = ym.split('-').map(Number) as [number, number];
  const t = y * 12 + (m - 1) + n; // not money
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; // not money
};

/** The instalments still to come, from a month on: equal instalments, the last one smaller. */
export function employeeLoanSchedule(outstanding: string | Dec, instalment: string | Dec, fromMonth: string): { period: string; amount: string; after: string }[] {
  const out: { period: string; amount: string; after: string }[] = [];
  let left = new D(outstanding);
  const inst = new D(instalment);
  if (inst.lte(0)) return out;
  for (let i = 0; left.gt(0) && i < 600; i++) {
    const a = D.min(inst, left);
    left = left.minus(a);
    out.push({ period: addMonths(fromMonth, i), amount: a.toFixed(2), after: left.toFixed(2) });
  }
  return out;
}

export interface RecoveryLoan {
  id: string;
  employeeId: string;
  outstanding: string;
  monthlyInstalment: string;
  firstRecoveryMonth: string;
  issuedOn: string;
}

/**
 * Recoveries in a month's pay run: for each employee, loans due by the month, oldest first, each
 * up to its instalment and what is still owed, until the net pay is used up.
 */
export function planLoanRecoveries(loans: readonly RecoveryLoan[], period: string, netPay: ReadonlyMap<string, string>): { loanId: string; employeeId: string; amount: Dec; short: boolean }[] {
  const left = new Map([...netPay].map(([k, v]) => [k, new D(v)]));
  const out: { loanId: string; employeeId: string; amount: Dec; short: boolean }[] = [];
  const due = loans.filter((l) => l.firstRecoveryMonth <= period && new D(l.outstanding).gt(0) && left.has(l.employeeId)).sort((a, b) => a.issuedOn.localeCompare(b.issuedOn) || a.id.localeCompare(b.id));
  for (const l of due) {
    const want = D.min(l.monthlyInstalment, l.outstanding);
    const net = left.get(l.employeeId)!;
    const amount = D.max(0, D.min(want, net));
    left.set(l.employeeId, net.minus(amount));
    if (amount.gt(0) || want.gt(0)) out.push({ loanId: l.id, employeeId: l.employeeId, amount, short: amount.lt(want) });
  }
  return out.filter((x) => x.amount.gt(0) || x.short);
}
