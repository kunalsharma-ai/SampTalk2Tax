import { describe, expect, it } from 'vitest';
import { accountNumberHint, connectionState, consentLeft, normaliseFeedTransactions, providerTransactionsToFeed, syncWindow } from '../src';

describe('bank providers', () => {
  it('reads the provider status into a connection state', () => {
    expect(connectionState('LN')).toBe('LINKED');
    expect(connectionState('cr')).toBe('WAITING_FOR_CONSENT');
    expect(connectionState('RJ')).toBe('REJECTED');
    expect(connectionState('EX')).toBe('EXPIRED');
    expect(connectionState(undefined)).toBe('WAITING_FOR_CONSENT');
  });

  it('counts consent days left and warns in the last 14', () => {
    expect(consentLeft('2026-12-31', '2026-12-01')).toEqual({ days: 30, renewSoon: false });
    expect(consentLeft('2026-12-10', '2026-12-01')).toEqual({ days: 9, renewSoon: true });
    expect(consentLeft(null, '2026-12-01')).toEqual({ days: null, renewSoon: false });
  });

  it('pulls the whole allowed history first, then from 3 days before the last pull', () => {
    expect(syncWindow(null, '2026-12-11', 90)).toEqual({ from: '2026-09-12', to: '2026-12-11' });
    expect(syncWindow('2026-12-09', '2026-12-11', 90)).toEqual({ from: '2026-12-06', to: '2026-12-11' });
    expect(syncWindow('2025-01-01', '2026-12-11', 90).from).toBe('2026-09-12');
  });

  it('turns booked transactions into bank feed lines that pass the feed checks', () => {
    const feed = providerTransactionsToFeed([
      { transactionId: 'T1', bookingDate: '2026-12-01', transactionAmount: { amount: '-45.20', currency: 'GBP' }, creditorName: 'Office Supplies Ltd', remittanceInformationUnstructured: 'INV 991' },
      {
        internalTransactionId: 'abc',
        valueDate: '2026-12-02',
        transactionAmount: { amount: '1200.00', currency: 'gbp' },
        debtorName: 'Customer plc',
        remittanceInformationUnstructuredArray: ['Payment', 'INV-0004'],
        endToEndId: 'E2E-4',
      },
      { bookingDate: '2026-12-03', transactionAmount: { amount: '5.00', currency: 'GBP' } },
    ]);
    expect(feed[0]).toEqual({ id: 'gc:T1', date: '2026-12-01', amount: '-45.20', description: 'Office Supplies Ltd: INV 991', reference: null, currency: 'GBP' });
    expect(feed[1]).toMatchObject({ id: 'gc:abc', description: 'Customer plc: Payment INV-0004', reference: 'E2E-4', currency: 'GBP' });
    const checked = normaliseFeedTransactions(feed, { currency: 'GBP', today: '2026-12-11' });
    expect(checked.lines.map((l) => [l.externalId, l.amount.toFixed(2)])).toEqual([
      ['gc:T1', '-45.20'],
      ['gc:abc', '1200.00'],
    ]);
    expect(checked.rejected[0]!.reasons).toContain('no id');
  });

  it('shows only the last 4 characters of an account number', () => {
    expect(accountNumberHint('GB33 BUKB 2020 1555 5555 55')).toBe('5555');
    expect(accountNumberHint('12')).toBeNull();
  });
});
