export interface GroupSummary {
  id: string;
  name: string;
  currency: string;
  members: { orgId: string; name: string | null; currency: string | null }[];
  rules: number;
  updatedAt: string;
}

export interface IntercompanyAccounts {
  receivable: string | null;
  payable: string | null;
  revenue: string | null;
  expense: string | null;
}

export interface IntercompanySide {
  orgId: string;
  name: string | null;
  currency: string;
  amount: string;
  entry: { id: string; entryNumber: number | null } | null;
  reversal: { id: string; entryNumber: number | null } | null;
}

export interface IntercompanyTxn {
  id: string;
  number: number;
  reference: string;
  kind: 'CHARGE' | 'SETTLEMENT';
  date: string;
  description: string;
  from: IntercompanySide;
  to: IntercompanySide;
  accounts: { fromReceivable: string; toPayable: string; fromRevenue: string | null; toExpense: string | null; fromBank: string | null; toBank: string | null };
  reversedOn: string | null;
  createdAt: string;
}

export interface GroupDetail {
  id: string;
  name: string;
  currency: string;
  parentOrgId: string;
  members: { orgId: string; name: string | null; currency: string | null; isParent: boolean; ownershipPercent: string; intercompanyAccounts: IntercompanyAccounts; yourRole: string | null; canReadReports: boolean; addedAt: string }[];
  rates: { id: string; memberOrgId: string; memberName: string | null; periodEnd: string; closing: string; average: string; historical: string; updatedAt: string }[];
  rules: { id: string; name: string; left: { orgId: string; name: string | null; code: string }; right: { orgId: string; name: string | null; code: string }; isActive: boolean }[];
  candidates: { orgId: string; name: string | null; currency: string | null }[];
  updatedAt: string;
}

export type RowKind = 'ACCOUNT' | 'EARNINGS_BROUGHT_FORWARD' | 'TRANSLATION_RESERVE' | 'INTERCOMPANY_DIFFERENCE';
export interface Line { code: string; name: string; kind: RowKind; amount: string }

export interface ConsolidationReport {
  group: { id: string; name: string };
  from: string;
  to: string;
  currency: string;
  entities: { id: string; name: string; currency: string; rates: { closing: string; average: string; historical: string } | null; translationReserve: string; netIncome: string; ownershipPercent: string; netAssets: string; nonControllingNetAssets: string; nonControllingProfit: string }[];
  rows: { kind: RowKind; code: string; name: string; type: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE'; amounts: string[]; elimination: string; adjustment: string; consolidated: string }[];
  adjustments: { id: string; name: string; lines: { code: string; name: string; netDebit: string; broughtForward: boolean }[] }[];
  eliminations: { ruleId: string; name: string; source: 'RULE' | 'LEDGER'; left: { entityId: string; code: string; name: string | null; amount: string }; right: { entityId: string; code: string; name: string | null; amount: string }; difference: string; matched: boolean; problem: string | null }[];
  balanced: boolean;
  incomeStatement: { revenue: Line[]; expenses: Line[]; totalRevenue: string; totalExpenses: string; netIncome: string; attributableToOwners: string; attributableToNonControlling: string };
  balanceSheet: { assets: Line[]; liabilities: Line[]; equity: Line[]; periodEarnings: string; totalAssets: string; totalLiabilities: string; totalEquity: string; nonControllingInterests: string; equityAttributableToOwners: string; balanced: boolean };
}

export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE';
/** A consolidation adjustment (GL-034): an entry in the consolidation only. */
export interface Adjustment {
  id: string;
  number: number;
  reference: string;
  date: string;
  description: string;
  lines: { code: string; name: string; type: AccountType; debit: string; credit: string }[];
  total: string;
  status: 'POSTED' | 'VOID';
  createdAt: string;
  voidedAt: string | null;
  voidReason: string | null;
}

export interface IcLoanAccounts {
  lenderLoan: string;
  lenderBank: string;
  lenderIncome: string;
  borrowerLoan: string;
  borrowerBank: string;
  borrowerExpense: string;
}

export interface IcLoan {
  id: string;
  number: number;
  reference: string;
  description: string;
  lender: { orgId: string; name: string | null };
  borrower: { orgId: string; name: string | null };
  currency: string;
  principal: string;
  ratePercent: string;
  startDate: string;
  maturityDate: string;
  accounts: IcLoanAccounts;
  balance: { advanced: string; interest: string; repaid: string; outstanding: string };
  interestDue: { from: string | null; to: string; days: number; amount: string };
  flags: { kind: 'OVERDUE' | 'INTEREST_NOT_CHARGED' | 'INTEREST_FREE' | 'NOT_DRAWN'; severity: 'INFO' | 'WARNING' | 'CRITICAL'; detail: string }[];
  events: { id: string; kind: 'ADVANCE' | 'INTEREST' | 'REPAYMENT'; date: string; amount: string; lenderEntryId: string; borrowerEntryId: string; reversedOn: string | null }[];
}

export interface IcLoans {
  asOf: string;
  items: IcLoan[];
  hidden: number;
  byCompany: { orgId: string; name: string; currency: string; lent: string; borrowed: string; net: string }[];
}

export interface CashPool {
  asOf: string;
  currency: string;
  policy: { creditRate: string; debitRate: string };
  targets: Record<string, string>;
  rateDates: Record<string, string | null>;
  members: { entityId: string; name: string; currency: string; cash: string; overdrawn: string; target: string; surplus: string; shortfall: string; inGroupCurrency: string | null }[];
  net: string;
  surplus: string;
  shortfall: string;
  unconverted: string[];
  sweeps: { fromEntityId: string; toEntityId: string; currency: string; amount: string }[];
  uncovered: { entityId: string; currency: string; amount: string }[];
  offsetInCompany: string;
  interestSaving: string;
  note: string;
}
