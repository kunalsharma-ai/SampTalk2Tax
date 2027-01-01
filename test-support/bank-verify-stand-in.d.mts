export interface BankVerifyStandIn {
  url: string;
  keys: { keyId: string; keySecret: string; sourceAccount: string };
  /** Bank accounts the stand-in knows, by account number: status 'active', 'invalid' or 'failed'. */
  accounts: Map<
    string,
    { status: "active" | "invalid" | "failed"; registeredName?: string }
  >;
  validations: Map<string, Record<string, any>>;
  requests: { method: string; path: string; body: string }[];
  close(): Promise<void>;
}
export function startBankVerifyStandIn(
  port?: number,
  opts?: { keyId?: string; keySecret?: string; sourceAccount?: string },
): Promise<BankVerifyStandIn>;
