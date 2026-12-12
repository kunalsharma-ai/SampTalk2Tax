import type { CfoHealth, CfoRecommendation } from "@/lib/cfo";

/** The CEO command centre (CMD-001 to CMD-038). */
export type Segment = "KEY" | "OTHER" | "DOMESTIC" | "INTERNATIONAL";
export type Metric =
  | "revenue"
  | "grossProfit"
  | "operatingExpenses"
  | "ebitda"
  | "netProfit";
export const EXPLAINABLE: readonly string[] = [
  "revenue",
  "grossProfit",
  "operatingExpenses",
  "ebitda",
  "netProfit",
];
export const SEGMENT_LABEL: Record<Segment, string> = {
  KEY: "Key accounts (first 80% of revenue)",
  OTHER: "Other customers",
  DOMESTIC: "Domestic customers",
  INTERNATIONAL: "International customers",
};

export interface CommandTile {
  key: string;
  label: string;
  value: string;
  previous: string | null;
  change: string | null;
  changePercent: string | null;
  better: "HIGHER" | "LOWER";
  scope: "SLICE" | "ORG";
  note?: string;
}

export interface CommandCenter {
  organisation: { id: string; name: string; countryCode: string };
  period: { from: string; to: string; previous: { from: string; to: string } };
  filters: {
    departmentId: string | null;
    projectId: string | null;
    tagKey: string | null;
    tagValue: string | null;
    segment: Segment | null;
    currency: string;
  };
  currency: {
    display: string;
    functional: string;
    rate: string | null;
    rateDate: string | null;
  };
  notSplit: string[];
  tiles: CommandTile[];
  runway: {
    months: string | null;
    averageMonthlyChange: string | null;
    basis: string;
  };
  margins: { gross: string | null; net: string | null };
  trend: {
    month: string;
    revenue: string;
    expenses: string;
    netProfit: string;
  }[];
  forecast: {
    months: {
      month: string;
      revenue: string | null;
      netProfit: string | null;
    }[];
    method: string;
    basedOn: number;
  };
  health: CfoHealth & { headline: string };
  recommendations: CfoRecommendation[];
  alerts: {
    critical: number;
    open: number;
    top: {
      id: string;
      title: string;
      severity: string;
      ruleName: string;
      amount: string | null;
    }[];
  };
  departments: SliceRow[];
  projects: SliceRow[];
  businessUnits: {
    tag: { key: string; label: string };
    rows: {
      code: string;
      name: string;
      revenue: string;
      expenses: string;
      profit: string;
    }[];
  } | null;
  customers: {
    top: { id: string; name: string; revenue: string; segments: Segment[] }[];
    count: number;
  };
  vendors: {
    top: { id: string; name: string; amount: string; share: string | null }[];
    total: string | null;
  };
  options: {
    departments: { id: string; code: string; name: string }[];
    projects: { id: string; code: string; name: string }[];
    tags: {
      key: string;
      label: string;
      values: { code: string; name: string }[];
    }[];
    organisations: {
      id: string;
      name: string;
      countryCode: string;
      currency: string;
    }[];
    currencies: string[];
    segments: Segment[];
  };
}

export interface SliceRow {
  id: string;
  code: string;
  name: string;
  revenue: string;
  expenses: string;
  profit: string;
  marginPercent: string | null;
}

export interface Explanation {
  metric: Metric;
  period: { from: string; to: string; previous: { from: string; to: string } };
  currency: string;
  current: string;
  previous: string;
  change: string;
  percent: string | null;
  contributors: {
    accountId: string;
    code: string;
    name: string;
    current: string;
    previous: string;
    change: string;
    share: string | null;
  }[];
  transactions: {
    entryId: string;
    entryNumber: number | null;
    date: string;
    memo: string | null;
    source: string;
    account: { id: string; code: string; name: string };
    amount: string;
  }[];
  investigate: string[];
  actions: string[];
}
