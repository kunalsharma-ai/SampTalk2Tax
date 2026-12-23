export interface CurrencyPosition {
  currency: string;
  foreign: string;
  assets: string;
  liabilities: string;
  carried: string;
  rate: string | null;
  rateDate: string | null;
  atRate: string | null;
  unrealised: string | null;
  accounts: number;
}

export interface RateMovement {
  currency: string;
  latest: { date: string; rate: string } | null;
  change30: string | null;
  change90: string | null;
  high90: string | null;
  low90: string | null;
  ageDays: number | null;
}

export interface FxRiskFinding {
  kind:
    | "OVER_LIMIT"
    | "RATE_MOVED"
    | "UNREALISED_LOSS"
    | "STALE_RATE"
    | "NO_RATE";
  currency: string;
  severity: "WARNING" | "CRITICAL";
  title: string;
  detail: string;
  amount: string | null;
}

export interface FxRisk {
  asOf: string;
  currency: string;
  params: { movePercent: string; maxOpen: string; lossAmount: string };
  positions: CurrencyPosition[];
  moves: RateMovement[];
  sensitivity: {
    rows: { currency: string; effects: { shock: string; change: string }[] }[];
    totals: { shock: string; change: string }[];
  };
  findings: FxRiskFinding[];
  totals: { net: string; unrealised: string; open: number };
  note: string;
}
