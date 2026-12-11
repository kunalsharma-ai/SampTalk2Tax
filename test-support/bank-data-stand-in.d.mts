export interface StandInAccount {
  details: Record<string, string>;
  booked: Record<string, any>[];
}
export interface BankDataStandIn {
  url: string;
  keys: { secretId: string; secretKey: string };
  institutions: Record<string, any>[];
  agreements: Map<string, Record<string, any>>;
  requisitions: Map<string, Record<string, any>>;
  accounts: Map<string, StandInAccount>;
  requests: { method: string; path: string; body: string }[];
  /** As if the account holder gave consent at the bank. */
  approve(requisitionId: string): Record<string, any> | null;
  daysAgo(n: number): string;
  close(): Promise<void>;
}
export function startBankDataStandIn(port?: number, opts?: { secretId?: string; secretKey?: string }): Promise<BankDataStandIn>;
