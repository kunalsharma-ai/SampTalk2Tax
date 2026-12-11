import { loanInstallment } from './loans';
import { D, type Dec } from './money';

/**
 * Financial calculators (DS-010): loan instalments with a schedule, tax-inclusive and exclusive
 * prices, margin and markup, and break-even. All decimal; amounts are rounded to the currency's
 * minor units at the end of each step, as a bank or an invoice would round them.
 */
export class CalculatorError extends Error {}

const dec = (v: string, what: string): Dec => {
  if (!/^-?\d{1,15}(\.\d{1,10})?$/.test(v.trim())) throw new CalculatorError(`${what} must be a number`);
  return new D(v.trim());
};
const positive = (v: string, what: string) => {
  const d = dec(v, what);
  if (d.lte(0)) throw new CalculatorError(`${what} must be above zero`);
  return d;
};

export interface CalculatorLoanRow {
  no: number;
  payment: string;
  interest: string;
  principal: string;
  balance: string;
}

/**
 * Equal monthly instalments (EMI) for a loan: P·r·(1+r)^n / ((1+r)^n − 1) with r the monthly
 * rate. Each month's interest is rounded; the last instalment takes the rounding so the loan
 * ends at exactly zero.
 */
export function emiCalculator(input: { principal: string; annualRate: string; months: number; scale?: number }) {
  const p = positive(input.principal, 'The loan amount');
  const rate = dec(input.annualRate, 'The interest rate');
  if (rate.lt(0) || rate.gt(100)) throw new CalculatorError('The interest rate must be between 0 and 100 per cent');
  const n = input.months;
  if (!Number.isInteger(n) || n < 1 || n > 600) throw new CalculatorError('The term must be 1 to 600 months');
  const scale = input.scale ?? 2;
  const r = rate.div(1200);
  // The same instalment the Loans register uses.
  const emi = loanInstallment('EMI', p, rate, n, scale);
  const rows: CalculatorLoanRow[] = [];
  let balance = p;
  let totalInterest = new D(0);
  for (let i = 1; i <= n; i++) {
    const interest = balance.times(r).toDecimalPlaces(scale);
    let principal = emi.minus(interest);
    if (i === n || principal.gt(balance)) principal = balance;
    const payment = principal.plus(interest);
    balance = balance.minus(principal);
    totalInterest = totalInterest.plus(interest);
    rows.push({ no: i, payment: payment.toFixed(scale), interest: interest.toFixed(scale), principal: principal.toFixed(scale), balance: balance.toFixed(scale) });
  }
  return { instalment: emi.toFixed(scale), totalInterest: totalInterest.toFixed(scale), totalPaid: p.plus(totalInterest).toFixed(scale), rows };
}

/** Splits a price at a tax rate: from the price before tax (exclusive) or including it (inclusive). */
export function taxSplit(input: { amount: string; ratePercent: string; inclusive: boolean; scale?: number }) {
  const amount = dec(input.amount, 'The amount');
  const rate = dec(input.ratePercent, 'The tax rate');
  if (rate.lt(0) || rate.gt(100)) throw new CalculatorError('The tax rate must be between 0 and 100 per cent');
  const scale = input.scale ?? 2;
  const net = input.inclusive ? amount.div(rate.div(100).plus(1)).toDecimalPlaces(scale) : amount.toDecimalPlaces(scale);
  const gross = input.inclusive ? amount.toDecimalPlaces(scale) : amount.times(rate.div(100).plus(1)).toDecimalPlaces(scale);
  return { net: net.toFixed(scale), tax: gross.minus(net).toFixed(scale), gross: gross.toFixed(scale) };
}

/**
 * Margin and markup from a cost and a price, or the price that gives a margin. Margin is profit
 * over price; markup is profit over cost.
 */
export function marginMarkup(input: { cost: string; price?: string; marginPercent?: string; scale?: number }) {
  const cost = positive(input.cost, 'The cost');
  const scale = input.scale ?? 2;
  let price: Dec;
  if (input.price !== undefined && input.price !== '') price = positive(input.price, 'The price');
  else if (input.marginPercent !== undefined && input.marginPercent !== '') {
    const m = dec(input.marginPercent, 'The margin');
    if (m.gte(100) || m.lte(-1000)) throw new CalculatorError('The margin must be below 100 per cent');
    price = cost.div(new D(1).minus(m.div(100))).toDecimalPlaces(scale);
  } else throw new CalculatorError('Enter a price or a margin');
  const profit = price.minus(cost);
  return {
    price: price.toFixed(scale),
    profit: profit.toFixed(scale),
    marginPercent: profit.div(price).times(100).toDecimalPlaces(2).toFixed(2),
    markupPercent: profit.div(cost).times(100).toDecimalPlaces(2).toFixed(2),
  };
}

/** Units to sell to cover fixed costs, and the sales value that takes, at a price and variable cost per unit. */
export function breakEven(input: { fixedCosts: string; pricePerUnit: string; variableCostPerUnit: string; scale?: number }) {
  const fixed = dec(input.fixedCosts, 'Fixed costs');
  if (fixed.lt(0)) throw new CalculatorError('Fixed costs cannot be negative');
  const price = positive(input.pricePerUnit, 'The price per unit');
  const variable = dec(input.variableCostPerUnit, 'The variable cost per unit');
  if (variable.lt(0)) throw new CalculatorError('The variable cost per unit cannot be negative');
  const contribution = price.minus(variable);
  if (contribution.lte(0)) throw new CalculatorError('The price must be above the variable cost, or no number of sales covers the fixed costs');
  const units = fixed.div(contribution).ceil();
  const scale = input.scale ?? 2;
  return {
    contributionPerUnit: contribution.toFixed(scale),
    contributionMarginPercent: contribution.div(price).times(100).toDecimalPlaces(2).toFixed(2),
    units: units.toFixed(0),
    salesValue: units.times(price).toFixed(scale),
  };
}
