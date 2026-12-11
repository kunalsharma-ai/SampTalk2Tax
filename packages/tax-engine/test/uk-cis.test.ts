import { describe, expect, it } from 'vitest';
import { cisDeduction, cisMonth, cisMonthOf, cisReturn, cisTaxYear, utrIssue, verificationIssue } from '../src';

describe('UK Construction Industry Scheme', () => {
  it('deducts at the rate for the verification status, on the amount less materials, pence rounded down', () => {
    expect(cisDeduction({ gross: '1000', materials: '250', status: 'NET' })).toEqual({ gross: '1000.00', materials: '250.00', subject: '750.00', rate: '20', deduction: '150.00', net: '850.00' });
    expect(cisDeduction({ gross: '100.07', materials: '0', status: 'UNMATCHED' }).deduction).toBe('30.02');
    expect(cisDeduction({ gross: '5000', materials: '1000', status: 'GROSS' }).deduction).toBe('0.00');
    expect(() => cisDeduction({ gross: '100', materials: '101', status: 'NET' })).toThrow(/Materials/);
  });

  it('runs tax months from the 6th to the 5th, with the return due on the 19th and payment on the 22nd', () => {
    expect(cisMonthOf('2026-12-05')).toMatchObject({ key: '2026-12', from: '2026-11-06', to: '2026-12-05', returnDue: '2026-12-19', paymentDue: '2026-12-22', label: '6 November to 5 December 2026' });
    expect(cisMonthOf('2026-12-06').key).toBe('2027-01');
    expect(cisMonth('2027-01')).toMatchObject({ from: '2026-12-06', to: '2027-01-05', label: '6 December 2026 to 5 January 2027' });
    expect(cisTaxYear('2026-05')).toBe('2026-27');
    expect(cisTaxYear('2026-04')).toBe('2025-26');
  });

  it('checks UTRs and verification numbers', () => {
    expect(utrIssue('12345 67890')).toBeNull();
    expect(utrIssue('123456789')).toMatch(/10 digits/);
    expect(verificationIssue('V1234567890', 'NET')).toBeNull();
    expect(verificationIssue('V1234567890/AB', 'UNMATCHED')).toBeNull();
    expect(verificationIssue('V1234567890', 'UNMATCHED')).toMatch(/2 letters/);
    expect(verificationIssue('V1234567890AB', 'NET')).toMatch(/Only an unmatched/);
    expect(verificationIssue('X12', 'NET')).toMatch(/V followed/);
  });

  it('adds up the month per subcontractor and lists what is missing', () => {
    const m = cisMonth('2026-12');
    const r = cisReturn(m, [
      { subcontractorId: 'b', name: 'Bricks Ltd', status: 'NET', utrLast4: '7890', verification: 'V1234567890', gross: '1000.00', materials: '250.00', deduction: '150.00' },
      { subcontractorId: 'b', name: 'Bricks Ltd', status: 'NET', utrLast4: '7890', verification: 'V1234567890', gross: '500.00', materials: '0.00', deduction: '100.00' },
      { subcontractorId: 'a', name: 'Amp Electrical', status: 'UNMATCHED', utrLast4: null, verification: null, gross: '200.00', materials: '0.00', deduction: '60.00' },
    ]);
    expect(r.nil).toBe(false);
    expect(r.lines.map((l) => [l.name, l.gross, l.deduction, l.bills])).toEqual([
      ['Amp Electrical', '200.00', '60.00', 1],
      ['Bricks Ltd', '1500.00', '250.00', 2],
    ]);
    expect(r.totals).toEqual({ gross: '1700.00', materials: '250.00', deduction: '310.00' });
    expect(r.issues).toEqual(['Amp Electrical has no UTR on file', 'Amp Electrical has no verification number on file']);
    expect(cisReturn(m, []).nil).toBe(true);
  });
});
