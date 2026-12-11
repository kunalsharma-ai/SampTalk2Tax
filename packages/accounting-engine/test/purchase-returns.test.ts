import { describe, expect, it } from 'vitest';
import { purchaseReturnIssues, purchaseReturnRef, quantityToCredit, returnableQuantity, returnValue } from '../src/purchase-returns';

const line = { id: 'a', lineNo: 1, received: '60', returned: '0', billed: '60' };

describe('purchase returns', () => {
  it('numbers returns', () => expect(purchaseReturnRef(7)).toBe('RTN-0007'));

  it('allows only what is kept', () => {
    expect(returnableQuantity({ received: '60', returned: '15' }).toFixed()).toBe('45');
    expect(purchaseReturnIssues([line], [{ orderLineId: 'a', quantity: '61' }], 'DAMAGED', null)).toEqual(['Line 1: only 60 can be returned (received 60, returned already 0)']);
    expect(purchaseReturnIssues([line], [{ orderLineId: 'a', quantity: '0' }], 'DAMAGED', null)).toEqual(['Line 1: the quantity returned must be more than zero']);
    expect(purchaseReturnIssues([line], [{ orderLineId: 'x', quantity: '1' }], 'OTHER', ' ')).toEqual(['Say why the goods are going back', 'A returned line is not on this purchase order']);
    expect(purchaseReturnIssues([line], [], 'NOPE', null)).toEqual(['Choose why the goods are going back', 'Enter the quantity returned on at least one line']);
    expect(purchaseReturnIssues([line], [{ orderLineId: 'a', quantity: '5' }], 'QUALITY', null)).toEqual([]);
  });

  it('credits only the billed part not already credited', () => {
    // All 60 billed: returning 5 credits 5.
    expect(quantityToCredit(line, '5').toFixed()).toBe('5');
    // 95 received, 60 billed: returning 10 leaves 85 kept, still above billed: nothing to credit.
    expect(quantityToCredit({ received: '100', returned: '5', billed: '60' }, '10').toFixed()).toBe('0');
    // 70 kept, 60 billed: returning 15 leaves 55, so 5 of it was billed.
    expect(quantityToCredit({ received: '70', returned: '0', billed: '60' }, '15').toFixed()).toBe('5');
    // Already 5 over (returned earlier and credited then): returning 3 more credits 3.
    expect(quantityToCredit({ received: '60', returned: '5', billed: '60' }, '3').toFixed()).toBe('3');
  });

  it('values returns at the order price with tax', () => {
    expect(returnValue([{ quantity: '5', orderQuantity: '100', netAmount: '4000', taxAmount: '720' }], 2)).toBe('236.00');
    expect(returnValue([{ quantity: '1', orderQuantity: '3', netAmount: '100', taxAmount: '0' }], 2)).toBe('33.33');
  });
});
