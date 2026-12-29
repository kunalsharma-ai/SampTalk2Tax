import { D, type Dec } from "./money";

/**
 * Cash positioning (TRS-002): what each bank account holds by the bank's own latest balance, set
 * against what the books carry, with how fresh that bank balance is and what explains the gap.
 */

/** A statement line as far as a closing balance is concerned. */
export interface BalanceLine {
  id: string;
  date: string;
  amount: string;
  /** The running balance after this line, when the statement had one. */
  balance: string | null;
}

/**
 * The balance at the end of a statement: the running balance of its last line. Lines on the same
 * day can arrive in any order, so the last one is the line whose balance no other line on that day
 * started from. Null when the statement has no balances, or when the order cannot be told.
 */
export function closingBalance(
  lines: readonly BalanceLine[],
): { balance: string; date: string; lineId: string } | null {
  const withBalance = lines.filter(
    (l) => l.balance !== null && l.balance !== "",
  );
  if (!withBalance.length) return null;
  const last = withBalance.reduce(
    (m, l) => (l.date > m ? l.date : m),
    withBalance[0]!.date,
  );
  const day = withBalance.filter((l) => l.date === last);
  if (day.length === 1) {
    const only = day[0]!;
    return {
      balance: new D(only.balance!).toFixed(),
      date: last,
      lineId: only.id,
    };
  }
  const opening = (l: BalanceLine) => new D(l.balance!).minus(l.amount);
  const ends = day.filter(
    (l) => !day.some((o) => o.id !== l.id && opening(o).eq(new D(l.balance!))),
  );
  if (ends.length !== 1) return null;
  const end = ends[0]!;
  return { balance: new D(end.balance!).toFixed(), date: last, lineId: end.id };
}

export type BankBalanceSource = "FEED" | "FILE";
export type BankBalanceFreshness = "CURRENT" | "STALE" | "NONE";

export interface CashPositionAccount {
  id: string;
  code: string;
  name: string;
  currency: string;
  /** What the books carry, in the account's own currency. */
  book: string;
  /** The bank's latest balance, when a statement or feed gave one. */
  bank: {
    balance: string;
    date: string;
    source: BankBalanceSource;
    receivedAt: string;
  } | null;
  /** Statement lines not yet matched to the books, in the account's currency. */
  unmatched: { count: number; moneyIn: string; moneyOut: string };
  /** An active feed for the account: how often it should deliver, and when it last did. */
  feed: { expectEveryHours: number; lastAcceptedAt: string | null } | null;
}

export interface CashPositionRow extends Omit<CashPositionAccount, "bank"> {
  bank: CashPositionAccount["bank"];
  /** The bank's figure where there is one, else the books'. */
  position: string;
  positionFrom: "BANK" | "BOOKS";
  freshness: BankBalanceFreshness;
  /** Bank less books; null with no bank balance. */
  difference: string | null;
  /** The part of the difference that unmatched statement lines do not explain. */
  unexplained: string | null;
  notes: string[];
}

export interface CashPositionTotal {
  currency: string;
  accounts: number;
  book: string;
  position: string;
  fromBank: number;
}

const hoursBetween = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / 3_600_000; // not money

/**
 * Each account's position and the totals per currency. A bank balance is current when a feed
 * delivered within its expected interval, or, without a feed, when it is dated today or yesterday.
 */
export function cashPosition(
  accounts: readonly CashPositionAccount[],
  opts: { now: string; today: string; scaleOf: (currency: string) => number },
): { accounts: CashPositionRow[]; totals: CashPositionTotal[] } {
  const rows = accounts.map((a): CashPositionRow => {
    const scale = opts.scaleOf(a.currency);
    const fix = (v: Dec) =>
      v.toDecimalPlaces(scale, D.ROUND_HALF_UP).toFixed(scale);
    const book = new D(a.book);
    const notes: string[] = [];
    let freshness: BankBalanceFreshness = "NONE";
    if (a.bank) {
      if (a.feed && a.bank.source === "FEED") {
        const since = a.feed.lastAcceptedAt;
        freshness =
          since && hoursBetween(since, opts.now) <= a.feed.expectEveryHours
            ? "CURRENT"
            : "STALE";
        if (freshness === "STALE")
          notes.push(
            `The feed has not delivered in the ${a.feed.expectEveryHours} hours it should.`,
          );
      } else {
        const days = Math.round(
          hoursBetween(`${a.bank.date}T00:00:00Z`, `${opts.today}T00:00:00Z`) /
            24,
        ); // not money
        freshness = days <= 1 ? "CURRENT" : "STALE";
        if (freshness === "STALE")
          notes.push(
            `The bank balance is ${days} days old: import a newer statement.`,
          );
      }
    } else {
      notes.push(
        a.feed
          ? "The feed has not sent a running balance yet."
          : "No statement with a running balance: the position is what the books carry.",
      );
    }
    const unmatchedNet = new D(a.unmatched.moneyIn).minus(a.unmatched.moneyOut);
    const difference = a.bank ? new D(a.bank.balance).minus(book) : null;
    const unexplained = difference ? difference.minus(unmatchedNet) : null;
    if (difference && !difference.isZero() && a.unmatched.count)
      notes.push(
        `${a.unmatched.count} statement line${a.unmatched.count === 1 ? "" : "s"} not yet in the books.`,
      );
    if (unexplained && !unexplained.toDecimalPlaces(scale).isZero())
      notes.push(
        "Part of the difference is not explained by unmatched statement lines: payments recorded in the books that have not reached the bank, or lines the statement did not include.",
      );
    return {
      ...a,
      book: fix(book),
      position: a.bank ? fix(new D(a.bank.balance)) : fix(book),
      positionFrom: a.bank ? "BANK" : "BOOKS",
      freshness,
      difference: difference ? fix(difference) : null,
      unexplained: unexplained ? fix(unexplained) : null,
      unmatched: {
        count: a.unmatched.count,
        moneyIn: fix(new D(a.unmatched.moneyIn)),
        moneyOut: fix(new D(a.unmatched.moneyOut)),
      },
      notes,
    };
  });
  const by = new Map<
    string,
    { accounts: number; book: Dec; position: Dec; fromBank: number }
  >();
  for (const r of rows) {
    const t = by.get(r.currency) ?? {
      accounts: 0,
      book: new D(0),
      position: new D(0),
      fromBank: 0,
    };
    by.set(r.currency, {
      accounts: t.accounts + 1,
      book: t.book.plus(r.book),
      position: t.position.plus(r.position),
      fromBank: t.fromBank + (r.positionFrom === "BANK" ? 1 : 0),
    });
  }
  const totals = [...by.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, t]) => ({
      currency,
      accounts: t.accounts,
      book: t.book.toFixed(opts.scaleOf(currency)),
      position: t.position.toFixed(opts.scaleOf(currency)),
      fromBank: t.fromBank,
    }));
  return { accounts: rows, totals };
}
