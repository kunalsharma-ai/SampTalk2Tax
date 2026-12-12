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
export type PayrollPolicy = {
  requireApproval: boolean;
  netChangeThresholdPercent: string;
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
