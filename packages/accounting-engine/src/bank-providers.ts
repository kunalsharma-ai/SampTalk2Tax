import { addDays } from './documents';

/**
 * Connecting bank accounts through a banking data provider (UX-013): the organisation's own
 * provider account (keys entered in the app), a consent the account holder gives at their bank
 * through the provider's link, and transactions pulled from the provider into the bank feed,
 * where they arrive unmatched like any imported statement.
 *
 * The first provider is GoCardless Bank Account Data (formerly Nordigen), open banking for the
 * UK and Europe. Its API, as used here (written from its public documentation from memory, to be
 * checked against the live service with real keys):
 *   POST /token/new/ {secret_id, secret_key} -> {access}
 *   GET  /institutions/?country=gb -> [{id, name, bic, transaction_total_days, logo}]
 *   POST /agreements/enduser/ {institution_id, max_historical_days, access_valid_for_days, access_scope}
 *   POST /requisitions/ {redirect, institution_id, reference, agreement} -> {id, link, status}
 *   GET  /requisitions/{id}/ -> {status, accounts: [ids]}
 *   GET  /accounts/{id}/details/ -> {account: {iban, currency, name, ownerName}}
 *   GET  /accounts/{id}/transactions/?date_from&date_to -> {transactions: {booked: [...], pending: [...]}}
 */

export const BANK_PROVIDERS = ['GOCARDLESS'] as const;
export type BankProvider = (typeof BANK_PROVIDERS)[number];
export const BANK_PROVIDER_NAME: Record<BankProvider, string> = { GOCARDLESS: 'GoCardless Bank Account Data' };

/** Where a bank connection stands, from the provider's requisition status. */
export type BankConnectionState = 'WAITING_FOR_CONSENT' | 'LINKED' | 'REJECTED' | 'EXPIRED' | 'SUSPENDED';

const REQUISITION_STATE: Record<string, BankConnectionState> = {
  CR: 'WAITING_FOR_CONSENT',
  GC: 'WAITING_FOR_CONSENT',
  UA: 'WAITING_FOR_CONSENT',
  SA: 'WAITING_FOR_CONSENT',
  GA: 'WAITING_FOR_CONSENT',
  LN: 'LINKED',
  RJ: 'REJECTED',
  EX: 'EXPIRED',
  SU: 'SUSPENDED',
};

export const BANK_CONNECTION_STATE_LABEL: Record<BankConnectionState, string> = {
  WAITING_FOR_CONSENT: 'Waiting for the bank consent',
  LINKED: 'Linked',
  REJECTED: 'Consent refused',
  EXPIRED: 'Consent expired',
  SUSPENDED: 'Suspended by the provider',
};

/** The connection state for a provider status code; an unknown code waits for consent. */
export function connectionState(status: unknown): BankConnectionState {
  return typeof status === 'string' ? (REQUISITION_STATE[status.toUpperCase()] ?? 'WAITING_FOR_CONSENT') : 'WAITING_FOR_CONSENT';
}

/** Days left on a consent (negative once past), and whether to warn: 14 days or fewer. */
export function consentLeft(expiresOn: string | null, today: string): { days: number | null; renewSoon: boolean } {
  if (!expiresOn) return { days: null, renewSoon: false };
  const days = Math.round((Date.parse(`${expiresOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000); // not money: whole days
  return { days, renewSoon: days <= 14 };
}

/**
 * The dates to ask the provider for: from 3 days before the last pull (banks book late), or the
 * whole history the consent allows on the first pull; to today.
 */
export function syncWindow(lastSyncedTo: string | null, today: string, historyDays: number): { from: string; to: string } {
  const earliest = addDays(today, -Math.max(1, Math.min(historyDays, 730)));
  const from = lastSyncedTo ? addDays(lastSyncedTo, -3) : earliest;
  return { from: from < earliest ? earliest : from, to: today };
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');

/**
 * Booked transactions from the provider, in the bank feed's own shape ({id, date, amount,
 * description, reference, currency}), so the feed's checks apply to them as to any delivery.
 * Pending transactions are left out: they can still change.
 */
export function providerTransactionsToFeed(booked: readonly unknown[]): { id: string; date: string; amount: string; description: string; reference: string | null; currency: string | null }[] {
  return booked.map((raw) => {
    const t = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    const money = t.transactionAmount && typeof t.transactionAmount === 'object' ? (t.transactionAmount as Record<string, unknown>) : {};
    const lines = Array.isArray(t.remittanceInformationUnstructuredArray) ? t.remittanceInformationUnstructuredArray.map(str).filter(Boolean).join(' ') : '';
    const counterparty = str(t.creditorName) || str(t.debtorName);
    const remittance = str(t.remittanceInformationUnstructured) || lines || str(t.additionalInformation);
    const description = [counterparty, remittance].filter(Boolean).join(': ') || 'Bank transaction';
    const id = str(t.transactionId) || str(t.internalTransactionId);
    return {
      id: id ? `gc:${id}` : '',
      date: str(t.bookingDate) || str(t.valueDate),
      amount: str(money.amount),
      description: description.slice(0, 500),
      reference: (str(t.endToEndId) || str(t.entryReference) || null)?.slice(0, 100) ?? null,
      currency: str(money.currency) ? str(money.currency).toUpperCase() : null,
    };
  });
}

/** The last 4 characters of an IBAN or account number, for showing which account it is. */
export function accountNumberHint(iban: unknown): string | null {
  const v = str(iban).split(' ').join('');
  return v.length >= 4 ? v.slice(-4) : null;
}
