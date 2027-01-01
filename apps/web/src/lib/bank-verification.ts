/** INTG-005 bank account verification: the provider settings and the checks of a vendor's account. */
export type BankVerificationSettings = {
  provider: "RAZORPAYX";
  providerName: string;
  configured: boolean;
  enabled: boolean;
  keyId: string | null;
  secretHint: string | null;
  sourceAccountHint: string | null;
  canManage: boolean;
};

export type BankCheck = {
  id: string;
  status: "PENDING" | "ACTIVE" | "INVALID" | "FAILED";
  statusLabel: string;
  accountLast4: string;
  ifsc: string;
  accountName: string;
  registeredName: string | null;
  nameMatch: "MATCH" | "PARTIAL" | "MISMATCH" | null;
  nameMatchLabel: string | null;
  nameScore: number | null;
  error: string | null;
  current: boolean;
  summary: string;
  requestedBy: string;
  createdAt: string;
  completedAt: string | null;
};

export type BankChecks = {
  providerName: string;
  providerReady: boolean;
  canCheck: boolean;
  checks: BankCheck[];
};
