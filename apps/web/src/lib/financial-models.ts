/** Types and labels for three-statement financial models (FPA-005 to FPA-034). */
export type Scenario = "BASE" | "UPSIDE" | "DOWNSIDE" | "OTHER";
export type Assumptions = {
  startMonth: string;
  months: number;
  monthlyRevenue: string;
  revenueGrowthPercent: string;
  grossMarginPercent: string;
  opex: { name: string; monthly: string; yearlyIncreasePercent: string }[];
  headcount: {
    role: string;
    count: number;
    monthlyCostPerHead: string;
    fromMonth: string;
    toMonth: string | null;
  }[];
  capex: {
    name: string;
    amount: string;
    month: string;
    usefulLifeMonths: number;
  }[];
  existingDepreciation: string;
  receivableDays: number;
  inventoryDays: number;
  payableDays: number;
  taxRatePercent: string;
  interestRatePercent: string;
  debtRepaymentMonthly: string;
};
export type Opening = {
  cash: string;
  receivables: string;
  inventory: string;
  fixedAssets: string;
  otherAssets: string;
  payables: string;
  taxPayable: string;
  debt: string;
  otherLiabilities: string;
};
export type Statement = Record<string, string>;
export interface Period {
  period?: string;
  month?: string;
  months?: number;
  headcount?: number;
  income: Statement;
  balance: Statement;
  cashFlow: Statement;
}
export interface ModelSummary {
  id: string;
  reference: string;
  name: string;
  versions: number;
  scenario: Scenario;
  startMonth: string;
  months: number;
  updatedAt: string;
}
export interface FinancialModel extends Omit<ModelSummary, "months"> {
  version: {
    version: number;
    scenario: Scenario;
    note: string;
    assumptions: Assumptions;
    opening: Opening;
    openingAsOf: string | null;
    createdAt: string;
  };
  history: {
    version: number;
    scenario: Scenario;
    note: string;
    createdAt: string;
    startMonth: string;
  }[];
  openingEquity: string;
  balanced: boolean;
  months: Period[];
  quarters: Period[];
  years: Period[];
  breakEven: {
    firstProfitableMonth: string | null;
    cumulativeBreakEvenMonth: string | null;
    breakEvenMonthlyRevenue: string | null;
  };
}
export interface Suggestion {
  opening: Opening;
  openingAsOf: string;
  assumptions: Assumptions;
  basis: string;
}
export interface Sensitivity {
  version: number;
  stepPercent: number;
  base: { netIncome: string; endingCash: string; lowestCash: string };
  rows: {
    driver: string;
    low: { netIncome: string; endingCash: string };
    high: { netIncome: string; endingCash: string };
    netIncomeSwing: string;
    endingCashSwing: string;
  }[];
}
export interface Comparison {
  a: number;
  b: number;
  rows: { metric: string; a: string; b: string; change: string }[];
}
export type VersionBody = {
  scenario: Scenario;
  note: string;
  assumptions: Assumptions;
  refreshOpening?: boolean;
};
export type CreateBody = {
  name: string;
  scenario: Scenario;
  note: string;
  assumptions: Assumptions;
};

export const SCENARIO_LABEL: Record<Scenario, string> = {
  BASE: "Base",
  UPSIDE: "Upside",
  DOWNSIDE: "Downside",
  OTHER: "Other",
};
export const DRIVER_LABEL: Record<string, string> = {
  monthlyRevenue: "Starting revenue",
  revenueGrowthPercent: "Revenue growth",
  grossMarginPercent: "Gross margin",
  opex: "Operating costs",
  payroll: "Pay per person",
  receivableDays: "Days to collect",
  payableDays: "Days to pay",
};
export const METRIC_LABEL: Record<string, string> = {
  revenue: "Revenue",
  ebitda: "EBITDA",
  netIncome: "Net income",
  endingCash: "Ending cash",
  endingHeadcount: "Ending headcount",
};
export const INCOME_ROWS: [string, string][] = [
  ["revenue", "Revenue"],
  ["costOfSales", "Cost of sales"],
  ["grossProfit", "Gross profit"],
  ["operatingCosts", "Operating costs"],
  ["payroll", "Payroll"],
  ["ebitda", "EBITDA"],
  ["depreciation", "Depreciation"],
  ["interest", "Interest"],
  ["profitBeforeTax", "Profit before tax"],
  ["tax", "Tax"],
  ["netIncome", "Net income"],
];
export const BALANCE_ROWS: [string, string][] = [
  ["cash", "Cash"],
  ["receivables", "Receivables"],
  ["inventory", "Inventory"],
  ["fixedAssets", "Fixed assets"],
  ["otherAssets", "Other assets"],
  ["totalAssets", "Total assets"],
  ["payables", "Payables"],
  ["taxPayable", "Tax payable"],
  ["debt", "Debt"],
  ["otherLiabilities", "Other liabilities"],
  ["equity", "Equity"],
  ["liabilitiesAndEquity", "Liabilities and equity"],
  ["difference", "Difference"],
];
export const CASH_ROWS: [string, string][] = [
  ["netIncome", "Net income"],
  ["depreciation", "Add back depreciation"],
  ["receivables", "Change in receivables"],
  ["inventory", "Change in inventory"],
  ["payables", "Change in payables"],
  ["taxPayable", "Change in tax payable"],
  ["operating", "Cash from operations"],
  ["investing", "Cash from investing"],
  ["financing", "Cash from financing"],
  ["netChange", "Net change in cash"],
  ["closingCash", "Closing cash"],
];
export const TOTAL_ROWS = new Set([
  "grossProfit",
  "ebitda",
  "netIncome",
  "totalAssets",
  "liabilitiesAndEquity",
  "operating",
  "netChange",
  "closingCash",
]);
