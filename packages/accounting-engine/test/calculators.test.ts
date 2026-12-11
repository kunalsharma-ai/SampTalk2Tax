import { describe, expect, it } from 'vitest';
import { breakEven, CalculatorError, emiCalculator, marginMarkup, taxSplit } from '../src/calculators';

describe('loan schedule', () => {
  it('works out the standard instalment and ends at exactly zero', () => {
    // 10,00,000 at 9% for 60 months: the published EMI is 20,758.36.
    const s = emiCalculator({ principal: '1000000', annualRate: '9', months: 60 });
    expect(s.instalment).toBe('20758.36');
    expect(s.rows).toHaveLength(60);
    expect(s.rows[0]).toEqual({ no: 1, payment: '20758.36', interest: '7500.00', principal: '13258.36', balance: '986741.64' });
    expect(s.rows[59].balance).toBe('0.00');
    const paid = s.rows.reduce((t, r) => t + Math.round(Number(r.payment) * 100), 0); // not money: test check in paise
    expect((paid / 100).toFixed(2)).toBe(s.totalPaid); // not money
    expect(s.totalInterest).toBe((Number(s.totalPaid) - 1000000).toFixed(2)); // not money
  });

  it('splits a loan evenly at zero interest, rounding on the last instalment', () => {
    const s = emiCalculator({ principal: '1000', annualRate: '0', months: 3 });
    expect(s.instalment).toBe('333.33');
    expect(s.rows.map((r) => r.payment)).toEqual(['333.33', '333.33', '333.34']);
    expect(s.totalInterest).toBe('0.00');
  });

  it('refuses impossible loans', () => {
    expect(() => emiCalculator({ principal: '0', annualRate: '9', months: 12 })).toThrow(CalculatorError);
    expect(() => emiCalculator({ principal: '1000', annualRate: '150', months: 12 })).toThrow(/between 0 and 100/);
    expect(() => emiCalculator({ principal: '1000', annualRate: '9', months: 0 })).toThrow(/1 to 600/);
    expect(() => emiCalculator({ principal: '1e5', annualRate: '9', months: 12 })).toThrow(/must be a number/);
  });
});

describe('tax split', () => {
  it('adds tax to an exclusive price and takes it out of an inclusive one', () => {
    expect(taxSplit({ amount: '1000', ratePercent: '18', inclusive: false })).toEqual({ net: '1000.00', tax: '180.00', gross: '1180.00' });
    expect(taxSplit({ amount: '1180', ratePercent: '18', inclusive: true })).toEqual({ net: '1000.00', tax: '180.00', gross: '1180.00' });
    expect(taxSplit({ amount: '100', ratePercent: '20', inclusive: true })).toEqual({ net: '83.33', tax: '16.67', gross: '100.00' });
    expect(taxSplit({ amount: '999', ratePercent: '0', inclusive: true, scale: 0 })).toEqual({ net: '999', tax: '0', gross: '999' });
  });
});

describe('margin and markup', () => {
  it('reads both from a cost and a price', () => {
    expect(marginMarkup({ cost: '80', price: '100' })).toEqual({ price: '100.00', profit: '20.00', marginPercent: '20.00', markupPercent: '25.00' });
  });
  it('finds the price for a margin', () => {
    expect(marginMarkup({ cost: '80', marginPercent: '20' })).toMatchObject({ price: '100.00', markupPercent: '25.00' });
    expect(marginMarkup({ cost: '75', marginPercent: '40' })).toMatchObject({ price: '125.00', profit: '50.00' });
    expect(() => marginMarkup({ cost: '75', marginPercent: '100' })).toThrow(/below 100/);
    expect(() => marginMarkup({ cost: '75' })).toThrow(/price or a margin/);
  });
});

describe('break-even', () => {
  it('rounds units up to whole sales', () => {
    expect(breakEven({ fixedCosts: '50000', pricePerUnit: '250', variableCostPerUnit: '150' })).toEqual({
      contributionPerUnit: '100.00',
      contributionMarginPercent: '40.00',
      units: '500',
      salesValue: '125000.00',
    });
    expect(breakEven({ fixedCosts: '1000', pricePerUnit: '30', variableCostPerUnit: '23' }).units).toBe('143');
  });
  it('says when no volume covers the costs', () => {
    expect(() => breakEven({ fixedCosts: '1000', pricePerUnit: '20', variableCostPerUnit: '20' })).toThrow(/above the variable cost/);
  });
});
