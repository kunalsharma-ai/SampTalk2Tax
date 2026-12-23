export type InvestmentKind =
  | "MUTUAL_FUND"
  | "LISTED_SHARE"
  | "BOND"
  | "TREASURY_BILL"
  | "COMMERCIAL_PAPER"
  | "OTHER";
export const INVESTMENT_KINDS: Record<
  InvestmentKind | "FIXED_DEPOSIT",
  string
> = {
  MUTUAL_FUND: "Mutual fund",
  LISTED_SHARE: "Listed shares",
  BOND: "Bond or debenture",
  TREASURY_BILL: "Treasury bill",
  COMMERCIAL_PAPER: "Commercial paper",
  OTHER: "Other investment",
  FIXED_DEPOSIT: "Fixed deposit",
};

export interface InvestmentPosition {
  units: string;
  cost: string;
  averageCost: string | null;
  price: { date: string; price: string } | null;
  marketValue: string | null;
  unrealised: string | null;
  realised: string;
  income: string;
  invested: string;
}

export interface InvestmentSummary {
  id: string;
  number: string;
  name: string;
  kind: InvestmentKind;
  kindLabel: string;
  issuer: string;
  identifier: string | null;
  maturityDate: string | null;
  couponRate: string | null;
  position: InvestmentPosition;
  income12m: string;
  realised12m: string;
  flags: { kind: string; severity: "INFO" | "WARNING"; detail: string }[];
  held: boolean;
}

export interface InvestmentList {
  asOf: string;
  items: InvestmentSummary[];
  portfolio: {
    cost: string;
    value: string;
    gain: string;
    income12m: string;
    incomeYield: string | null;
    unpriced: number;
    byKind: { key: string; value: string; share: string }[];
    byIssuer: {
      key: string;
      value: string;
      share: string;
      concentrated: boolean;
    }[];
    ladder: { key: string; label: string; value: string; count: number }[];
    noMaturity: string;
  };
  deposits: number;
  realised12m: string;
  can: { manage: boolean };
  note: string;
}

type Ref = { id: string; code: string; name: string };
export interface InvestmentDetail extends InvestmentSummary {
  accounts: {
    investment: Ref | null;
    bank: Ref | null;
    income: Ref | null;
    gain: Ref | null;
  };
  events: {
    id: string;
    kind: "BUY" | "SELL" | "INCOME" | "PRICE";
    date: string;
    units: string | null;
    amount: string | null;
    price: string | null;
    cost: string | null;
    gain: string | null;
    incomeKind: string | null;
    entryId: string | null;
    reversedOn: string | null;
    canReverse: boolean;
  }[];
  can: { manage: boolean };
}

export interface InvestmentAccounts {
  investment: Ref[];
  bank: Ref[];
  income: Ref[];
  gain: Ref[];
}
