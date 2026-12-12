/** Debt (TRS-018/019/024): types and labels for the debt page. */
export type CovenantKind =
  | "DEBT_TO_EQUITY"
  | "LEVERAGE"
  | "DSCR"
  | "INTEREST_COVER"
  | "CURRENT_RATIO"
  | "MIN_NET_WORTH"
  | "MIN_CASH";
export type CovenantStatus = "MET" | "AT_RISK" | "BREACHED" | "NO_VALUE";
export type Frequency = "QUARTERLY" | "HALF_YEARLY" | "ANNUAL";

export interface CovenantTestResult {
  value: string | null;
  status: CovenantStatus;
  headroom: string | null;
  reason: string;
  comparator: "AT_MOST" | "AT_LEAST";
}

export interface DebtOverview {
  asOf: string;
  currency: string;
  facts: {
    from: string;
    to: string;
    ebitda: string;
    operatingProfit: string;
    interest: string;
    debtService: string;
    totalDebt: string;
    netWorth: string;
    currentAssets: string;
    currentLiabilities: string;
    cash: string;
  };
  covenants: {
    id: string;
    loan: { id: string; reference: string; name: string } | null;
    kind: CovenantKind;
    label: string;
    unit: "RATIO" | "MONEY";
    threshold: string;
    warnPercent: number;
    frequency: Frequency;
    lender: string | null;
    note: string | null;
    active: boolean;
    test: CovenantTestResult;
    nextTest: string | null;
    lastTest: {
      asOf: string;
      value: string | null;
      status: CovenantStatus;
      note: string | null;
    } | null;
    tests: {
      asOf: string;
      value: string | null;
      status: CovenantStatus;
      note: string | null;
      recordedAt: string;
    }[];
  }[];
  summary: { active: number; breached: number; atRisk: number };
  loans: {
    id: string;
    reference: string;
    name: string;
    lender: string | null;
  }[];
  kinds: Record<
    CovenantKind,
    {
      label: string;
      comparator: "AT_MOST" | "AT_LEAST";
      unit: "RATIO" | "MONEY";
      formula: string;
    }
  >;
  can: { manage: boolean };
  note: string;
}

export interface FinancingResult {
  options: {
    name: string;
    principal: string;
    installment: string;
    maxInstallment: string;
    totalInterest: string;
    fees: string;
    totalCost: string;
    effectiveRate: string;
    firstYearService: string;
    dscrAfter: string | null;
    leverageAfter: string | null;
    issues: string[];
  }[];
  cheapest: string | null;
  lowestRate: string | null;
}

export interface RefinanceResult {
  loan: {
    reference: string;
    name: string;
    balance: string;
    annualRate: string;
  };
  current: {
    installment: string;
    months: number;
    interest: string;
    endsOn: string;
  };
  proposed: {
    installment: string;
    months: number;
    interest: string;
    endsOn: string;
  };
  costs: string;
  interestSaved: string;
  netSaving: string;
  monthlyChange: string;
  breakEvenMonth: number | null;
  recommendation: "REFINANCE" | "KEEP";
  reason: string;
}

export const STATUS: Record<
  CovenantStatus,
  { label: string; tone: "positive" | "warning" | "negative" | "neutral" }
> = {
  MET: { label: "Met", tone: "positive" },
  AT_RISK: { label: "At risk", tone: "warning" },
  BREACHED: { label: "Breached", tone: "negative" },
  NO_VALUE: { label: "No value", tone: "neutral" },
};

export const FREQUENCY: Record<Frequency, string> = {
  QUARTERLY: "Quarterly",
  HALF_YEARLY: "Half-yearly",
  ANNUAL: "Annually",
};
