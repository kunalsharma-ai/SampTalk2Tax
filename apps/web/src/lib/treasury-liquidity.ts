/** Treasury liquidity (TRS-003/005/006/020/021/025/026): types and labels for the liquidity page. */
export interface TreasuryPolicy {
  reserveMonths: number;
  targetDso: number;
  targetDpo: number;
  targetDio: number;
  staleStatementDays: number;
  depositStep: string;
}

export type LiquidityStatus = "HEALTHY" | "WATCH" | "SHORTAGE";
export type BankFlag =
  | "NO_STATEMENT"
  | "STALE_STATEMENT"
  | "NEVER_RECONCILED"
  | "RECONCILED_LONG_AGO"
  | "UNMATCHED_LINES"
  | "OVERDRAWN"
  | "FEED_PROBLEM";
export type AllocationKind =
  | "COVER_OVERDRAFT"
  | "PLACE_SURPLUS"
  | "SPREAD_BANKS"
  | "IDLE_ACCOUNT"
  | "BUILD_RESERVE";
export type PlanKind =
  | "COLLECT_FASTER"
  | "CHASE_OLD_RECEIVABLES"
  | "LENGTHEN_SUPPLIER_TERMS"
  | "REDUCE_STOCK";

export interface Liquidity {
  asOf: string;
  currency: string;
  horizonDays: number;
  policy: TreasuryPolicy & { saved: boolean };
  position: {
    status: LiquidityStatus;
    cash: string;
    reserve: string;
    headroom: string;
    coverMonths: string | null;
    runwayMonths: string | null;
    reasons: string[];
  };
  reserve: {
    recommended: string;
    components: { label: string; amount: string }[];
  };
  banks: {
    accounts: {
      id: string;
      code: string;
      name: string;
      kind: "BANK" | "CASH";
      currency: string;
      balance: string;
      functionalBalance: string;
      unmatchedLines: number;
      lastStatementDate: string | null;
      lastReconciledDate: string | null;
      statementAgeDays: number | null;
      flags: BankFlag[];
      current: boolean;
      feed: { status: string } | null;
    }[];
    total: string;
    current: string;
    currentShare: string | null;
    flagged: number;
    flagText: Record<BankFlag, string>;
  };
  workingCapital: {
    receivables: string;
    inventory: string;
    payables: string;
    workingCapital: string;
    currentRatio: string | null;
    quickRatio: string | null;
    cashRatio: string | null;
    monthlyCashCosts: string;
    monthlyCashChange: string;
    dso: string | null;
    dpo: string | null;
    dio: string | null;
    cashConversionCycle: string | null;
    months: string[];
  };
  shortage: {
    days: { date: string; base: string; low: string }[];
    belowZero: { base: string | null; low: string | null };
    belowReserve: { base: string | null; low: string | null };
    lowest: { date: string; base: string; low: string } | null;
    shortfall: string;
    daysUntil: number | null;
    extraOutflows: string;
    levers: {
      kind: "CHASE_RECEIVABLE" | "MOVE_PAYMENT";
      id: string;
      number: string;
      contactName: string;
      dueDate: string;
      expected: string;
      amount: string;
      reason: string;
    }[];
    covered: string;
    coversShortfall: boolean;
    installments: {
      loanId: string;
      reference: string;
      name: string;
      dueDate: string;
      date: string;
      total: string;
    }[];
  };
  allocation: {
    suggestions: {
      kind: AllocationKind;
      from: { id: string; name: string } | null;
      to: { id: string; name: string } | null;
      amount: string;
      reason: string;
    }[];
    surplus: string;
    needs30: string;
  };
  plan: {
    actions: {
      kind: PlanKind;
      current: string | null;
      target: string | null;
      cashReleased: string;
      steps: string[];
    }[];
    total: string;
  };
  note: string;
}

export const STATUS_LABEL: Record<
  LiquidityStatus,
  { label: string; tone: "positive" | "warning" | "negative" }
> = {
  HEALTHY: { label: "Healthy", tone: "positive" },
  WATCH: { label: "Watch", tone: "warning" },
  SHORTAGE: { label: "Shortage", tone: "negative" },
};

export const FLAG_LABEL: Record<BankFlag, string> = {
  NO_STATEMENT: "No statement",
  STALE_STATEMENT: "Statement old",
  NEVER_RECONCILED: "Never reconciled",
  RECONCILED_LONG_AGO: "Reconciled long ago",
  UNMATCHED_LINES: "Unmatched lines",
  OVERDRAWN: "Overdrawn",
  FEED_PROBLEM: "Feed not delivering",
};

export const ALLOCATION_LABEL: Record<AllocationKind, string> = {
  COVER_OVERDRAFT: "Cover an overdraft",
  PLACE_SURPLUS: "Place surplus cash",
  SPREAD_BANKS: "Spread across banks",
  IDLE_ACCOUNT: "Idle account",
  BUILD_RESERVE: "Rebuild the reserve",
};

export const PLAN_LABEL: Record<PlanKind, string> = {
  COLLECT_FASTER: "Collect faster",
  CHASE_OLD_RECEIVABLES: "Chase invoices over 60 days late",
  LENGTHEN_SUPPLIER_TERMS: "Longer supplier terms",
  REDUCE_STOCK: "Hold less stock",
};
