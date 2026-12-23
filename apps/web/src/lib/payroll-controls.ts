/** Types for payroll controls (PAY-019 to PAY-032). */
export type Severity = "HIGH" | "MEDIUM" | "LOW";
export interface PayrollCheckRow {
  code: string;
  label: string;
  severity: Severity;
  employeeIds: string[];
  employees: string[];
  message: string;
}
export interface RunControls {
  runId: string;
  period: string;
  status: "DRAFT" | "POSTED" | "VOID";
  comparedWith: { id: string; number: string; period: string } | null;
  checks: PayrollCheckRow[];
  approval: {
    required: boolean;
    approved: boolean;
    approvals: {
      approvedBy: string;
      note: string;
      at: string;
      current: boolean;
    }[];
  };
  policy: PayrollPolicy;
}
export type OvertimeRules = {
  multiplier: string;
  hoursPerDay: string;
  daysPerMonth: string;
};
export type PayrollPolicy = {
  requireApproval: boolean;
  netChangeThresholdPercent: string;
  overtime?: OvertimeRules;
};
export type Split = {
  departmentId: string | null;
  projectId: string | null;
  percent: string;
};
export interface Allocations {
  departments: { id: string; code: string; name: string }[];
  projects: { id: string; code: string; name: string }[];
  employees: {
    employeeId: string;
    code: string;
    name: string;
    left: string | null;
    splits: (Split & { department: string | null; project: string | null })[];
    updatedAt: string | null;
  }[];
}
export interface PayrollAnalysis {
  from: string;
  to: string;
  by: "DEPARTMENT" | "PROJECT";
  runs: number;
  periods: string[];
  total: { gross: string; employerCost: string };
  rows: {
    key: string | null;
    name: string;
    code: string | null;
    gross: string;
    employerCost: string;
    sharePercent: string;
    averagePeople: string;
    byPeriod: Record<
      string,
      { gross: string; employerCost: string; people: string }
    >;
  }[];
}
export interface PayrollCompliance {
  asOf: string;
  overdue: number;
  remittances: {
    runId: string;
    runNumber: string;
    period: string;
    liability: "PF" | "ESI" | "TDS";
    amount: string;
    dueDate: string;
    daysLate: number;
    state: "OVERDUE" | "DUE_SOON" | "UPCOMING";
  }[];
  records: PayrollCheckRow[];
}
export const SEVERITY_TONE: Record<
  Severity,
  "negative" | "warning" | "neutral"
> = { HIGH: "negative", MEDIUM: "warning", LOW: "neutral" };
export const SEVERITY_LABEL: Record<Severity, string> = {
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

export type PayInputKind = "COMMISSION" | "OVERTIME" | "INCENTIVE" | "ARREARS";
export const PAY_INPUT_LABEL: Record<PayInputKind, string> = {
  COMMISSION: "Commission",
  OVERTIME: "Overtime",
  INCENTIVE: "Incentive",
  ARREARS: "Arrears",
};
export interface PayInputs {
  period: string;
  run: { id: string; number: string; status: "DRAFT" | "POSTED" } | null;
  total: string;
  employees: { id: string; code: string; name: string }[];
  inputs: {
    id: string;
    employeeId: string;
    employee: { code: string; name: string } | null;
    kind: PayInputKind;
    label: string;
    description: string;
    hours: string | null;
    rate: string | null;
    base: string | null;
    amount: string;
    countsAsWages: boolean;
    source: "MANUAL" | "ATTENDANCE";
  }[];
  attendance: {
    employeeId: string;
    employee: { code: string; name: string } | null;
    daysPresent: string;
    unpaidAbsenceDays: string;
    overtimeHours: string;
    fileName: string | null;
  }[];
}
export interface OvertimeForecast {
  basedOn: string[];
  totalHours: string;
  totalCost: string;
  rows: {
    employeeId: string;
    employee: { code: string; name: string } | null;
    months: number;
    averageHours: string;
    predictedHours: string;
    predictedCost: string;
    trend: "RISING" | "FALLING" | "STEADY";
  }[];
}

/** Salary advances and employee loans (PAY-013, PAY-014). */
export type EmployeeLoanKind = "ADVANCE" | "LOAN";
export interface EmployeeLoan {
  id: string;
  reference: string;
  employeeId: string;
  employee: { code: string; name: string } | null;
  kind: EmployeeLoanKind;
  principal: string;
  monthlyInstalment: string;
  firstRecoveryMonth: string;
  issuedOn: string;
  note: string;
  status: "ACTIVE" | "CLOSED" | "VOID";
  outstanding: string;
  recovered: string;
  repaid: string;
  recoveries: { payRunId: string; period: string; amount: string; reversed: boolean }[];
  repayments: { date: string; amount: string; reference: string; journalEntryId: string; reversed: boolean }[];
  schedule: { period: string; amount: string; after: string }[];
  issueJournalEntryId: string;
}
export interface EmployeeLoans {
  loans: EmployeeLoan[];
  outstanding: string;
  active: number;
  employees: { id: string; code: string; name: string }[];
}

/** Employee benefits accounting (PAY-015). */
export type BenefitKind = "GRATUITY" | "INSURANCE" | "MONTHLY";
export interface EmployeeBenefits {
  period: string;
  plans: {
    id: string;
    reference: string;
    name: string;
    kind: BenefitKind;
    kindLabel: string;
    amount: string | null;
    startMonth: string | null;
    coverMonths: number | null;
    ceiling: string | null;
    employees: string[] | null;
    paidOn: string | null;
    paymentJournalEntryId: string | null;
    status: "ACTIVE" | "ENDED";
    endMonth: string | null;
    thisMonth: string | null;
  }[];
  preview: { total: string; byKind: Record<BenefitKind, string>; lines: { planId: string; kind: BenefitKind; employee: string | null; amount: string }[] } | null;
  posting: { id: string; total: string; journalEntryId: string } | null;
  gratuity: { employeeId: string; employee: string; joined: string; wages: string; provision: string; providedSoFar: string; payableIfLeft: string; eligible: boolean; years: number }[];
  postings: { id: string; period: string; status: "POSTED" | "VOID"; total: string; journalEntryId: string; voidJournalEntryId: string | null }[];
}

/** Workforce planning (PAY-028, PAY-030, PAY-034). */
export type WorkforceChange =
  | { kind: "HIRE"; label: string; departmentId: string | null; monthlyGross: string; month: string; count: number }
  | { kind: "LEAVER"; employeeId: string; month: string }
  | { kind: "INCREMENT"; percent: string; month: string; departmentId?: string | null };
export interface WorkforceForecastView {
  from: string;
  months: number;
  averageEmployerRate: string;
  employees: { id: string; name: string; department: string | null; monthlyGross: string; employerRate: string }[];
  departments: { id: string; name: string }[];
  forecast: {
    months: { period: string; headcount: number; gross: string; employerCost: string; total: string; byDepartment: { departmentId: string | null; department: string; total: string }[] }[];
    gross: string;
    employerCost: string;
    total: string;
  };
}
export interface WorkforceSuggestions {
  basedOn: string[];
  monthlySaving: string;
  suggestions: { code: string; severity: "HIGH" | "MEDIUM" | "LOW"; title: string; detail: string; employeeId: string | null; departmentId: string | null; monthlySaving: string | null }[];
}
export interface WorkforceScenarioRun {
  id: string | null;
  name: string;
  from: string;
  to: string;
  months: number;
  budget: string | null;
  changes: (WorkforceChange & { describe: string })[];
  comparison: {
    months: { period: string; baseline: string; scenario: string; difference: string; budget: string | null; overBudget: string | null }[];
    baseline: string;
    scenario: string;
    difference: string;
    budget: string | null;
    budgetVariance: string | null;
    fitsBudget: boolean | null;
    headcountChange: number;
  };
  byDepartment: { departmentId: string | null; department: string; total: string }[];
}

/** Payroll calendars (PAY-004). */
export type PayDayRule = { kind: "LAST_WORKING_DAY" } | { kind: "DAY_OF_MONTH" | "DAY_OF_NEXT_MONTH"; day: number };
export interface PayCalendarSettings {
  payDay: PayDayRule;
  inputsCutoffDays: number;
  approvalDays: number;
  weekend: number[];
}
export interface PayCalendar {
  settings: PayCalendarSettings;
  today: string;
  months: {
    period: string;
    inputsCutoff: string;
    approveBy: string;
    payDate: string;
    latestLawful: string;
    late: boolean;
    run: { id: string; number: string; status: "DRAFT" | "POSTED"; payDate: string; approved: boolean } | null;
    salariesPaidOn: string | null;
    next: "CREATE_RUN" | "CREATE_RUN_LATE" | "POST" | "POST_LATE" | "PAY" | "PAY_LATE" | "DONE";
    statutory: { liability: "PF" | "ESI" | "TDS" | "PT"; dueDate: string; paidOn: string | null }[];
  }[];
}
