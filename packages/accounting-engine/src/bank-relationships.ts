/**
 * Bank relationships (TRS-017) and treasury risk monitoring (TRS-027): each bank the business works
 * with, the cash held there, its facilities and how much of them is used, renewals coming up and
 * the fees it charges; then the treasury risks in one place, each rated low, medium or high.
 *
 * Overdraft and cash-credit use comes from the linked bank accounts' balances, and term loans from
 * the linked loans, so the figures follow the books. No floating point.
 */
import { D, Dec, dec, sum } from "./money";

export type FacilityKind =
  | "OVERDRAFT"
  | "CASH_CREDIT"
  | "TERM_LOAN"
  | "LETTER_OF_CREDIT"
  | "BANK_GUARANTEE"
  | "CARD"
  | "OTHER";

export const FACILITY_KINDS: Record<
  FacilityKind,
  { label: string; drawnFrom: "ACCOUNTS" | "LOANS" | "ENTERED" }
> = {
  OVERDRAFT: { label: "Overdraft", drawnFrom: "ACCOUNTS" },
  CASH_CREDIT: { label: "Cash credit", drawnFrom: "ACCOUNTS" },
  TERM_LOAN: { label: "Term loan", drawnFrom: "LOANS" },
  LETTER_OF_CREDIT: { label: "Letter of credit", drawnFrom: "ENTERED" },
  BANK_GUARANTEE: { label: "Bank guarantee", drawnFrom: "ENTERED" },
  CARD: { label: "Corporate card", drawnFrom: "ENTERED" },
  OTHER: { label: "Other", drawnFrom: "ENTERED" },
};

export const FACILITY_KIND_KEYS = Object.keys(FACILITY_KINDS) as FacilityKind[];

export interface Facility {
  id: string;
  kind: FacilityKind;
  limit: string;
  /** Used only where the books cannot say (letters of credit, guarantees, cards, other). */
  drawn: string;
  annualRate: string | null;
  renewalDate: string | null;
}

const AMOUNT = /^\d{1,15}(\.\d{1,2})?$/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function facilityIssues(f: Omit<Facility, "id">): string[] {
  const out: string[] = [];
  if (!FACILITY_KIND_KEYS.includes(f.kind))
    out.push("Choose the kind of facility.");
  if (!AMOUNT.test(f.limit) || new D(f.limit).isZero())
    out.push("The limit must be an amount above zero.");
  if (!AMOUNT.test(f.drawn)) out.push("The amount used must be an amount.");
  else if (AMOUNT.test(f.limit) && new D(f.drawn).greaterThan(f.limit))
    out.push("The amount used cannot be more than the limit.");
  if (f.annualRate !== null && !/^\d{1,2}(\.\d{1,4})?$/.test(f.annualRate))
    out.push("The rate is a percentage below 100.");
  if (f.renewalDate !== null && !ISO.test(f.renewalDate))
    out.push("The renewal date must be a date.");
  return out;
}

export interface BankRelationshipInput {
  id: string;
  name: string;
  facilities: readonly Facility[];
  accountIds: readonly string[];
  loanIds: readonly string[];
  annualFees: string;
}

export type BankRelationshipFlag =
  | "RENEWAL_OVERDUE"
  | "RENEWAL_DUE"
  | "HIGH_UTILISATION"
  | "CASH_CONCENTRATION"
  | "NO_ACCOUNTS";

const daysBetween = (from: string, to: string) =>
  Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  ); // not money

/**
 * Each bank's position: cash in its accounts, borrowings on its loans, facilities with what is used
 * and available, renewals within `renewalDays`, fees, and flags.
 */
export function bankRelationships(input: {
  banks: readonly BankRelationshipInput[];
  /** Book balance of every bank and cash account, functional currency. */
  balances: ReadonlyMap<string, string | Dec>;
  loans: ReadonlyMap<string, string | Dec>;
  today: string;
  renewalDays?: number;
  scale?: number;
}) {
  const scale = input.scale ?? 2;
  const renewalDays = input.renewalDays ?? 60;
  const allCash = sum(
    [...input.balances.values()].map((v) => D.max(dec(v), 0)),
  );
  const f = (x: Dec) => x.toFixed(scale);
  const rows = input.banks.map((b) => {
    const bal = b.accountIds.map((id) => dec(input.balances.get(id) ?? "0"));
    const cash = sum(bal.map((v) => D.max(v, 0)));
    const overdrawn = sum(bal.map((v) => D.max(v.negated(), 0)));
    const borrowed = sum(
      b.loanIds.map((id) => dec(input.loans.get(id) ?? "0")),
    );
    // Overdrafts and cash credit share what the linked accounts are overdrawn by, in order.
    let left = overdrawn;
    let loansLeft = borrowed;
    const facilities = b.facilities.map((x) => {
      const limit = new D(x.limit);
      let drawn: Dec;
      const from = FACILITY_KINDS[x.kind].drawnFrom;
      if (from === "ACCOUNTS") {
        drawn = D.min(left, limit);
        left = left.minus(drawn);
      } else if (from === "LOANS") {
        drawn = D.min(loansLeft, limit);
        loansLeft = loansLeft.minus(drawn);
      } else drawn = new D(x.drawn);
      const utilisation = limit.greaterThan(0)
        ? drawn.dividedBy(limit).times(100)
        : new D(0);
      const days = x.renewalDate
        ? daysBetween(input.today, x.renewalDate)
        : null;
      return {
        ...x,
        label: FACILITY_KINDS[x.kind].label,
        drawnFrom: from,
        drawn: f(drawn),
        available: f(D.max(limit.minus(drawn), 0)),
        utilisation: utilisation.toDecimalPlaces(1, D.ROUND_HALF_UP).toFixed(1),
        renewal:
          days === null
            ? null
            : days < 0
              ? ("OVERDUE" as const)
              : days <= renewalDays
                ? ("DUE" as const)
                : ("LATER" as const),
        daysToRenewal: days,
      };
    });
    const limit = sum(facilities.map((x) => new D(x.limit)));
    const drawn = sum(facilities.map((x) => new D(x.drawn)));
    const share = allCash.greaterThan(0)
      ? cash.dividedBy(allCash).times(100)
      : new D(0);
    const flags: BankRelationshipFlag[] = [];
    if (facilities.some((x) => x.renewal === "OVERDUE"))
      flags.push("RENEWAL_OVERDUE");
    else if (facilities.some((x) => x.renewal === "DUE"))
      flags.push("RENEWAL_DUE");
    if (facilities.some((x) => new D(x.utilisation).greaterThan(85)))
      flags.push("HIGH_UTILISATION");
    if (input.banks.length > 1 && share.greaterThan(60))
      flags.push("CASH_CONCENTRATION");
    if (!b.accountIds.length) flags.push("NO_ACCOUNTS");
    return {
      id: b.id,
      name: b.name,
      cash: f(cash),
      cashShare: share.toDecimalPlaces(1, D.ROUND_HALF_UP).toFixed(1),
      overdrawn: f(overdrawn),
      borrowed: f(borrowed),
      facilities,
      limit: f(limit),
      drawn: f(drawn),
      available: f(D.max(limit.minus(drawn), 0)),
      utilisation: limit.greaterThan(0)
        ? drawn
            .dividedBy(limit)
            .times(100)
            .toDecimalPlaces(1, D.ROUND_HALF_UP)
            .toFixed(1)
        : null,
      annualFees: f(new D(b.annualFees)),
      flags,
    };
  });
  const limit = sum(rows.map((r) => new D(r.limit)));
  const drawn = sum(rows.map((r) => new D(r.drawn)));
  return {
    banks: rows,
    totals: {
      cash: f(sum(rows.map((r) => new D(r.cash)))),
      cashNotLinked: f(
        D.max(allCash.minus(sum(rows.map((r) => new D(r.cash)))), 0),
      ),
      borrowed: f(sum(rows.map((r) => new D(r.borrowed)))),
      limit: f(limit),
      drawn: f(drawn),
      available: f(D.max(limit.minus(drawn), 0)),
      fees: f(sum(rows.map((r) => new D(r.annualFees)))),
      renewalsDue: rows.reduce(
        (n, r) =>
          n +
          r.facilities.filter(
            (x) => x.renewal === "DUE" || x.renewal === "OVERDUE",
          ).length,
        0,
      ), // not money
    },
  };
}

// ------------------------------------------------------------------ treasury risk

export type TreasuryRiskLevel = "LOW" | "MEDIUM" | "HIGH";
export type TreasuryRiskKey =
  | "BANK_CONCENTRATION"
  | "FACILITY_HEADROOM"
  | "FACILITY_RENEWALS"
  | "COVENANTS"
  | "REFINANCING"
  | "FX_POSITION";

export interface TreasuryRisk {
  key: TreasuryRiskKey;
  label: string;
  level: TreasuryRiskLevel;
  value: string | null;
  detail: string;
}

const rank: Record<TreasuryRiskLevel, number> = { LOW: 0, MEDIUM: 1, HIGH: 2 };

/** Treasury risk monitoring (TRS-027): one rating per risk, and the worst overall. */
export function treasuryRisks(input: {
  /** Largest share of cash at one bank, % (null when there is no cash or one bank). */
  largestBankShare: { name: string; share: string } | null;
  facilities: { limit: string; drawn: string; overdue: number; due: number };
  covenants: { breached: number; atRisk: number; active: number };
  debt: { total: string; dueWithinYear: string; cash: string };
  /** Net foreign-currency monetary position per currency, functional currency (assets − liabilities). */
  fx: readonly { currency: string; net: string }[];
  netWorth: string;
  scale?: number;
}): { risks: TreasuryRisk[]; overall: TreasuryRiskLevel } {
  const scale = input.scale ?? 2;
  const risks: TreasuryRisk[] = [];
  const pct = (x: Dec) => x.toDecimalPlaces(1, D.ROUND_HALF_UP).toFixed(1);

  const s = input.largestBankShare;
  const share = s ? new D(s.share) : null;
  risks.push({
    key: "BANK_CONCENTRATION",
    label: "Cash concentration",
    level: !share
      ? "LOW"
      : share.greaterThan(80)
        ? "HIGH"
        : share.greaterThan(60)
          ? "MEDIUM"
          : "LOW",
    value: share ? `${pct(share)}%` : null,
    detail: s
      ? `${s.name} holds ${pct(new D(s.share))}% of cash in linked accounts.`
      : "Cash is not linked to more than one bank.",
  });

  const limit = new D(input.facilities.limit);
  const used = limit.greaterThan(0)
    ? new D(input.facilities.drawn).dividedBy(limit).times(100)
    : null;
  risks.push({
    key: "FACILITY_HEADROOM",
    label: "Facility headroom",
    level: !used
      ? "LOW"
      : used.greaterThan(85)
        ? "HIGH"
        : used.greaterThan(70)
          ? "MEDIUM"
          : "LOW",
    value: used ? `${pct(used)}% used` : null,
    detail: used
      ? used.greaterThan(85)
        ? "Little room left to draw on: ask for a higher limit before it is needed."
        : "Room left on the facilities recorded."
      : "No facilities recorded.",
  });

  risks.push({
    key: "FACILITY_RENEWALS",
    label: "Facility renewals",
    level: input.facilities.overdue
      ? "HIGH"
      : input.facilities.due
        ? "MEDIUM"
        : "LOW",
    value: String(input.facilities.overdue + input.facilities.due), // not money
    detail: input.facilities.overdue
      ? `${input.facilities.overdue} facility renewal${input.facilities.overdue === 1 ? " is" : "s are"} past the date.`
      : input.facilities.due
        ? `${input.facilities.due} due for renewal in the next 60 days.`
        : "No renewals due in the next 60 days.",
  });

  const c = input.covenants;
  risks.push({
    key: "COVENANTS",
    label: "Loan covenants",
    level: c.breached ? "HIGH" : c.atRisk ? "MEDIUM" : "LOW",
    value: c.active ? `${c.breached} breached, ${c.atRisk} at risk` : null,
    detail: c.active
      ? c.breached
        ? "A breach can let the lender call the loan: talk to the lender before the test date."
        : c.atRisk
          ? "A covenant is close to its limit."
          : "All covenants are within their limits."
      : "No covenants recorded.",
  });

  const total = new D(input.debt.total);
  const due = new D(input.debt.dueWithinYear);
  const cash = new D(input.debt.cash);
  const dueShare = total.greaterThan(0)
    ? due.dividedBy(total).times(100)
    : null;
  risks.push({
    key: "REFINANCING",
    label: "Debt falling due",
    level: !dueShare
      ? "LOW"
      : due.greaterThan(cash) && dueShare.greaterThan(50)
        ? "HIGH"
        : dueShare.greaterThan(50) || due.greaterThan(cash)
          ? "MEDIUM"
          : "LOW",
    value: dueShare ? `${pct(dueShare)}% within a year` : null,
    detail: dueShare
      ? due.greaterThan(cash)
        ? "More falls due within 12 months than the cash held: plan refinancing or repayment early."
        : "Cash covers what falls due within 12 months."
      : "No borrowings.",
  });

  const open = sum(input.fx.map((x) => dec(x.net).abs()));
  const worth = new D(input.netWorth);
  const impact = open.times(0.1);
  const impactShare = worth.greaterThan(0)
    ? impact.dividedBy(worth).times(100)
    : null;
  const biggest = input.fx.reduce<{ currency: string; net: string } | null>(
    (w, x) => (!w || dec(x.net).abs().greaterThan(dec(w.net).abs()) ? x : w),
    null,
  );
  risks.push({
    key: "FX_POSITION",
    label: "Currency position",
    level: open.isZero()
      ? "LOW"
      : !impactShare || impactShare.greaterThan(5)
        ? "HIGH"
        : impactShare.greaterThan(2)
          ? "MEDIUM"
          : "LOW",
    value: open.isZero()
      ? null
      : impactShare
        ? `${pct(impactShare)}% of net worth`
        : "Net worth negative",
    detail: open.isZero()
      ? "No foreign-currency balances."
      : `What a 10% currency move would change in the books; the largest position is in ${biggest!.currency}.`,
  });

  const overall = risks.reduce<TreasuryRiskLevel>(
    (w, r) => (rank[r.level] > rank[w] ? r.level : w),
    "LOW",
  );
  return { risks, overall };
}
