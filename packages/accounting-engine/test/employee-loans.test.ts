import { describe, expect, it } from 'vitest';
import { employeeLoanIssues, employeeLoanOutstanding, employeeLoanSchedule, planLoanRecoveries } from '../src/employee-loans';

describe('employee advances and loans (PAY-013, PAY-014)', () => {
  it('validates a loan', () => {
    expect(employeeLoanIssues({ kind: 'LOAN', principal: '60000', monthlyInstalment: '5000', firstRecoveryMonth: '2026-05', issuedOn: '2026-04-10' })).toEqual([]);
    expect(employeeLoanIssues({ kind: 'ADVANCE', principal: '1000', monthlyInstalment: '2000', firstRecoveryMonth: '2026-03', issuedOn: '2026-04-10' })).toEqual(['The monthly recovery cannot be more than the amount', 'Recovery cannot start before the month it is paid']);
    expect(employeeLoanIssues({ kind: 'LOAN', principal: '0', monthlyInstalment: 'x', firstRecoveryMonth: '2026-13', issuedOn: '' })).toHaveLength(4);
  });

  it('works out what is owed and the instalments left', () => {
    const l = { principal: '12000', recoveries: [{ amount: '5000' }, { amount: '5000', reversed: true }], repayments: [{ amount: '1000' }] };
    expect(employeeLoanOutstanding(l).toFixed(2)).toBe('6000.00');
    expect(employeeLoanSchedule('6000', '2500', '2026-11')).toEqual([
      { period: '2026-11', amount: '2500.00', after: '3500.00' },
      { period: '2026-12', amount: '2500.00', after: '1000.00' },
      { period: '2027-01', amount: '1000.00', after: '0.00' },
    ]);
    expect(employeeLoanSchedule('100', '0', '2026-01')).toEqual([]);
  });

  it('recovers oldest first, within net pay and what is owed', () => {
    const loans = [
      { id: 'b', employeeId: 'e1', outstanding: '10000', monthlyInstalment: '4000', firstRecoveryMonth: '2026-04', issuedOn: '2026-03-20' },
      { id: 'a', employeeId: 'e1', outstanding: '1500', monthlyInstalment: '3000', firstRecoveryMonth: '2026-04', issuedOn: '2026-02-01' },
      { id: 'c', employeeId: 'e2', outstanding: '5000', monthlyInstalment: '1000', firstRecoveryMonth: '2026-06', issuedOn: '2026-04-01' },
      { id: 'd', employeeId: 'e3', outstanding: '0', monthlyInstalment: '1000', firstRecoveryMonth: '2026-01', issuedOn: '2026-01-01' },
    ];
    const r = planLoanRecoveries(loans, '2026-05', new Map([['e1', '4500'], ['e2', '30000'], ['e3', '100']]));
    expect(r.map((x) => [x.loanId, x.amount.toFixed(2), x.short])).toEqual([
      ['a', '1500.00', false],
      ['b', '3000.00', true],
    ]);
    // Nobody in the run: nothing recovered.
    expect(planLoanRecoveries(loans, '2026-05', new Map())).toEqual([]);
    // No net pay left: the instalment is short and nothing is taken.
    expect(planLoanRecoveries([loans[0]!], '2026-05', new Map([['e1', '0']])).map((x) => [x.amount.toFixed(2), x.short])).toEqual([['0.00', true]]);
  });
});
