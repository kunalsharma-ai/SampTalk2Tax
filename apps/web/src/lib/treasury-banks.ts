/** Bank relationships (TRS-017) and treasury risk (TRS-027): types and labels. */
export type FacilityKind =
  | "OVERDRAFT"
  | "CASH_CREDIT"
  | "TERM_LOAN"
  | "LETTER_OF_CREDIT"
  | "BANK_GUARANTEE"
  | "CARD"
  | "OTHER";
export type BankFlag =
  | "RENEWAL_OVERDUE"
  | "RENEWAL_DUE"
  | "HIGH_UTILISATION"
  | "CASH_CONCENTRATION"
  | "NO_ACCOUNTS";
export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";

export interface BankPosition {
  cash: string;
  cashShare: string;
  overdrawn: string;
  borrowed: string;
  limit: string;
  drawn: string;
  available: string;
  utilisation: string | null;
  annualFees: string;
  flags: BankFlag[];
  facilities: {
    id: string;
    kind: FacilityKind;
    label: string;
    limit: string;
    drawn: string;
    available: string;
    utilisation: string;
    annualRate: string | null;
    renewalDate: string | null;
    renewal: "OVERDUE" | "DUE" | "LATER" | null;
    drawnFrom: "ACCOUNTS" | "LOANS" | "ENTERED";
  }[];
}

export interface BanksList {
  asOf: string;
  currency: string;
  banks: {
    id: string;
    name: string;
    branch: string | null;
    manager: {
      name: string | null;
      email: string | null;
      phone: string | null;
    };
    notes: string | null;
    active: boolean;
    accounts: { id: string; code: string | null; name: string | null }[];
    loans: { id: string; reference: string | null; name: string | null }[];
    position: BankPosition | null;
  }[];
  totals: {
    cash: string;
    cashNotLinked: string;
    borrowed: string;
    limit: string;
    drawn: string;
    available: string;
    fees: string;
    renewalsDue: number;
  };
  choices: {
    accounts: { id: string; code: string; name: string }[];
    loans: {
      id: string;
      reference: string;
      name: string;
      lender: string | null;
    }[];
    facilityKinds: Record<
      FacilityKind,
      { label: string; drawnFrom: "ACCOUNTS" | "LOANS" | "ENTERED" }
    >;
  };
  can: { manage: boolean };
}

export interface TreasuryRisk {
  asOf: string;
  overall: RiskLevel;
  risks: {
    key: string;
    label: string;
    level: RiskLevel;
    value: string | null;
    detail: string;
  }[];
  note: string;
}

export const FLAG_LABEL: Record<BankFlag, string> = {
  RENEWAL_OVERDUE: "Renewal overdue",
  RENEWAL_DUE: "Renewal due",
  HIGH_UTILISATION: "Facility nearly used",
  CASH_CONCENTRATION: "Most cash here",
  NO_ACCOUNTS: "No accounts linked",
};

export const LEVEL: Record<
  RiskLevel,
  { label: string; tone: "positive" | "warning" | "negative" }
> = {
  LOW: { label: "Low", tone: "positive" },
  MEDIUM: { label: "Medium", tone: "warning" },
  HIGH: { label: "High", tone: "negative" },
};
