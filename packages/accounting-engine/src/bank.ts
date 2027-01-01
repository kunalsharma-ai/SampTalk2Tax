import { Dec, assertCurrencyPrecision, dec } from './money';
import { assertIsoDate } from './periods';

/**
 * Bank statements and reconciliation (Directive Part 8).
 *
 * A statement line is money that moved in the bank: positive = money in,
 * negative = money out. It is matched to posted journal lines on the bank's
 * ledger account whose net (debit − credit) equals the statement amount.
 * Matching is rule based (amount, date distance, shared reference words);
 * nothing here is AI and nothing here posts to the ledger.
 */

// ---------------------------------------------------------------- CSV parsing

/** RFC 4180 CSV: quoted fields, doubled quotes, CRLF or LF, delimiter , ; or tab. */
export function parseCsv(text: string, delimiter = ','): string[][] {
  // Only ever a string: anything else (an array from a crafted body) would let its length run the loop.
  if (typeof text !== 'string') return [];
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let i = 0;
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  while (i < src.length) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        quoted = false;
        i++;
        continue;
      }
      field += c;
      i++;
      continue;
    }
    if (c === '"' && field === '') {
      quoted = true;
      i++;
    } else if (c === delimiter) {
      row.push(field);
      field = '';
      i++;
    } else if (c === '\n' || c === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += c === '\r' && src[i + 1] === '\n' ? 2 : 1;
    } else {
      field += c;
      i++;
    }
  }
  if (quoted) throw new StatementImportError(['The file ends inside a quoted field']);
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ''));
}

export const DATE_FORMATS = ['YYYY-MM-DD', 'DD/MM/YYYY', 'MM/DD/YYYY', 'DD-MM-YYYY', 'DD.MM.YYYY'] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

export interface StatementMapping {
  /** Zero-based column indexes. Either `amount`, or `debit` and/or `credit` (money out / money in). */
  date: number;
  description: number;
  reference?: number | null;
  amount?: number | null;
  moneyOut?: number | null;
  moneyIn?: number | null;
  dateFormat: DateFormat;
  hasHeader: boolean;
  delimiter?: ',' | ';' | '\t';
  /** When the bank shows money out as positive in a single amount column. */
  invertAmount?: boolean;
  /** The running balance after each line, when the statement has one: used to find missing lines. */
  balance?: number | null;
}

export interface ParsedStatementLine {
  row: number;
  date: string;
  description: string;
  reference: string | null;
  amount: Dec;
  /** The statement's running balance after this line, when the file has a balance column. */
  balance?: Dec | null;
}

export class StatementImportError extends Error {
  constructor(public readonly issues: string[]) {
    super(issues.join('; '));
    this.name = 'StatementImportError';
  }
}

export function parseStatementDate(raw: string, format: DateFormat): string {
  const v = raw.trim();
  let y: string, m: string, d: string;
  if (format === 'YYYY-MM-DD') {
    const r = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
    if (!r) throw new Error(`"${raw}" is not a YYYY-MM-DD date`);
    [, y, m, d] = r;
  } else {
    // The separator comes from the chosen format, one of DATE_FORMATS; a fixed pattern per
    // separator, so no regular expression is built from what the caller passed.
    if (!(DATE_FORMATS as readonly string[]).includes(format)) throw new Error(`Unknown date format ${String(format)}`);
    const pattern = format[2] === '/' ? /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/ : format[2] === '.' ? /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/ : /^(\d{1,2})-(\d{1,2})-(\d{4})$/;
    const r = pattern.exec(v);
    if (!r) throw new Error(`"${raw}" is not a ${format} date`);
    if (format.startsWith('DD')) [, d, m, y] = r;
    else [, m, d, y] = r;
  }
  const iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  assertIsoDate(iso);
  return iso;
}

/** Parses "1,234.50", "-12.00", "(12.00)", "12.00 CR", "₹ 1,000". Never uses floating point. */
export function parseStatementAmount(raw: string): Dec | null {
  let v = raw.trim().replace(/[₹$€£\s]/g, '');
  if (v === '' || v === '-') return null;
  let negative = false;
  if (/^\(.*\)$/.test(v)) {
    negative = true;
    v = v.slice(1, -1);
  }
  if (/DR$/i.test(v)) {
    negative = !negative;
    v = v.slice(0, -2);
  } else if (/CR$/i.test(v)) v = v.slice(0, -2);
  if (v.startsWith('-')) {
    negative = !negative;
    v = v.slice(1);
  } else if (v.startsWith('+')) v = v.slice(1);
  if (!/^(\d{1,3}(,\d{2,3})*|\d+)(\.\d+)?$/.test(v)) throw new Error(`"${raw}" is not an amount`);
  const n = dec(v.replace(/,/g, ''));
  return negative ? n.negated() : n;
}

export function parseStatement(text: string, mapping: StatementMapping, currency: string): ParsedStatementLine[] {
  const rows = parseCsv(text, mapping.delimiter ?? ',');
  const body = mapping.hasHeader ? rows.slice(1) : rows;
  const offset = mapping.hasHeader ? 2 : 1;
  const single = mapping.amount !== undefined && mapping.amount !== null;
  if (!single && (mapping.moneyIn ?? null) === null && (mapping.moneyOut ?? null) === null) {
    throw new StatementImportError(['Choose an amount column, or money-in / money-out columns']);
  }
  const issues: string[] = [];
  const lines: ParsedStatementLine[] = [];
  const cell = (r: string[], i: number | null | undefined) => (i === null || i === undefined ? '' : (r[i] ?? '').trim());
  body.forEach((r, idx) => {
    const rowNo = idx + offset;
    try {
      const date = parseStatementDate(cell(r, mapping.date), mapping.dateFormat);
      let amount: Dec | null;
      if (single) {
        amount = parseStatementAmount(cell(r, mapping.amount));
        if (amount && mapping.invertAmount) amount = amount.negated();
      } else {
        const inn = parseStatementAmount(cell(r, mapping.moneyIn));
        const out = parseStatementAmount(cell(r, mapping.moneyOut));
        if (inn && !inn.isZero() && out && !out.isZero()) throw new Error('both money in and money out are filled');
        amount = inn && !inn.isZero() ? inn.abs() : out ? out.abs().negated() : null;
      }
      if (!amount || amount.isZero()) throw new Error('amount is missing or zero');
      assertCurrencyPrecision(amount, currency);
      const description = cell(r, mapping.description).replace(/\s+/g, ' ');
      if (!description) throw new Error('description is empty');
      const balance = mapping.balance === undefined || mapping.balance === null ? null : parseStatementAmount(cell(r, mapping.balance));
      if (balance) assertCurrencyPrecision(balance, currency);
      lines.push({ row: rowNo, date, description: description.slice(0, 500), reference: cell(r, mapping.reference).slice(0, 100) || null, amount, balance });
    } catch (e) {
      issues.push(`Row ${rowNo}: ${(e as Error).message}`);
    }
  });
  if (issues.length) throw new StatementImportError(issues.slice(0, 50));
  if (lines.length === 0) throw new StatementImportError(['The file has no statement lines']);
  if (lines.length > 5000) throw new StatementImportError(['A file can hold at most 5,000 lines; split it']);
  return lines;
}

/** A place where the statement's running balance does not follow from the lines: something is missing or extra between them. */
export interface BalanceBreak {
  /** The row whose balance is checked, and the row before it in date order. */
  row: number;
  previousRow: number;
  date: string;
  previousDate: string;
  /** The previous balance plus this line. */
  expected: Dec;
  /** The balance the statement shows after this line. */
  shown: Dec;
  /** shown − expected: money in (positive) or out (negative) that no line in the file accounts for. */
  gap: Dec;
}

export interface BalanceCheck {
  /** Lines that carry a balance. */
  checked: number;
  /** The file's order, worked out from which reading makes the balances follow. */
  order: 'OLDEST_FIRST' | 'NEWEST_FIRST' | null;
  breaks: BalanceBreak[];
}

/**
 * Line-level check for missing transactions (BANK-021): with a running balance column, each
 * line's balance must equal the one before plus its amount. Where it does not, lines are missing
 * (or doubled) between the two rows, and the gap is the amount unaccounted for. Banks list oldest
 * or newest first; the order with fewer breaks is taken (oldest first on a tie).
 */
export function balanceBreaks(lines: readonly Pick<ParsedStatementLine, 'row' | 'date' | 'amount' | 'balance'>[]): BalanceCheck {
  const withBalance = lines.filter((l) => l.balance != null);
  if (withBalance.length < 2) return { checked: withBalance.length, order: null, breaks: [] };
  const walk = (seq: typeof lines) => {
    const out: BalanceBreak[] = [];
    for (let i = 1; i < seq.length; i++) {
      const prev = seq[i - 1];
      const cur = seq[i];
      if (prev.balance == null || cur.balance == null) continue;
      const expected = prev.balance.plus(cur.amount);
      if (!expected.eq(cur.balance)) out.push({ row: cur.row, previousRow: prev.row, date: cur.date, previousDate: prev.date, expected, shown: cur.balance, gap: cur.balance.minus(expected) });
    }
    return out;
  };
  const forward = walk(lines);
  const backward = walk([...lines].reverse());
  return backward.length < forward.length ? { checked: withBalance.length, order: 'NEWEST_FIRST', breaks: backward } : { checked: withBalance.length, order: 'OLDEST_FIRST', breaks: forward };
}

/**
 * Stable identity of a statement line, so re-importing an overlapping file skips
 * lines already imported. Identical lines in one file are told apart by their
 * occurrence number. The API stores a SHA-256 of each key.
 */
export function statementLineKeys(accountId: string, lines: Pick<ParsedStatementLine, 'date' | 'amount' | 'description' | 'reference'>[]): string[] {
  const seen = new Map<string, number>();
  return lines.map((l) => {
    const base = [accountId, l.date, l.amount.toFixed(), l.description.toLowerCase(), (l.reference ?? '').toLowerCase()].join('\u0001');
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return `${base}\u0001${n}`;
  });
}

// ------------------------------------------------------------------- matching

export interface MatchLine {
  id: string;
  date: string;
  amount: Dec;
  text: string;
  /** Ledger side only: who the line is with (a contact, or the entry's other account), for learning. */
  counterparty?: string | null;
}

/**
 * A past decision on this account (BANK-017): a statement line's text and who its ledger line
 * was with. A match the user kept counts for; one they unmatched counts against.
 */
export interface LearnedMatch {
  text: string;
  counterparty: string;
  label: string;
  kept: boolean;
}

export interface MatchSuggestion {
  statementLineId: string;
  journalLineId: string;
  score: number;
  reasons: string[];
}

export const MATCH_WINDOW_DAYS = 14;

function days(a: string, b: string): number {
  return Math.round(Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000);
}

const STOP = new Set(['the', 'and', 'for', 'from', 'to', 'by', 'payment', 'transfer', 'neft', 'imps', 'rtgs', 'upi', 'ref', 'inr', 'pvt', 'ltd']);
function words(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3 && !STOP.has(w)),
  );
}

/** How much past matches can add to, or take from, a suggestion's score. */
export const LEARNED_BOOST_MAX = 30;
export const LEARNED_PENALTY = 20;

/** Words made of letters only: names and narrations repeat, invoice and UTR numbers do not. */
const CHANNEL = new Set(['card', 'pos', 'ach', 'nach', 'chq', 'cheque', 'atm', 'bank', 'credit', 'debit', 'txn', 'india', 'online', 'mob', 'net', 'inb', 'clg', 'cms']);
function nameWords(s: string): Set<string> {
  return new Set([...words(s)].filter((w) => /^[a-z]+$/.test(w) && !CHANNEL.has(w)));
}

interface Habit {
  label: string;
  /** Matches kept less matches undone, over past lines that read like this one. */
  net: number;
}

/**
 * A past line reads like this one when they share at least two name words, or all of the
 * past line's name words when it has only one ("SWIGGY" ~ "SWIGGY BANGALORE").
 */
function learnedFor(names: Set<string>, history: readonly (LearnedMatch & { names: Set<string> })[]): Map<string, Habit> {
  const out = new Map<string, Habit>();
  if (!names.size) return out;
  for (const h of history) {
    let shared = 0;
    for (const w of h.names) if (names.has(w)) shared++;
    if (shared < Math.min(2, h.names.size)) continue;
    const cur = out.get(h.counterparty) ?? { label: h.label, net: 0 };
    cur.net += h.kept ? 1 : -1;
    out.set(h.counterparty, cur);
  }
  return out;
}

/**
 * What matching has learned on an account: for each counterparty, the name words that keep
 * appearing on statement lines matched to it, and how many matches were kept or undone.
 */
export function learnedPatterns(learned: readonly LearnedMatch[]): { counterparty: string; label: string; words: string[]; kept: number; undone: number }[] {
  const by = new Map<string, { label: string; kept: number; undone: number; counts: Map<string, number> }>();
  for (const h of learned) {
    const names = nameWords(h.text);
    if (!names.size) continue;
    const cur = by.get(h.counterparty) ?? { label: h.label, kept: 0, undone: 0, counts: new Map<string, number>() };
    if (h.kept) cur.kept++;
    else cur.undone++;
    for (const w of names) cur.counts.set(w, (cur.counts.get(w) ?? 0) + 1);
    by.set(h.counterparty, cur);
  }
  return [...by.entries()]
    .map(([counterparty, v]) => ({
      counterparty,
      label: v.label,
      words: [...v.counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([w]) => w),
      kept: v.kept,
      undone: v.undone,
    }))
    .sort((a, b) => b.kept + b.undone - (a.kept + a.undone) || a.label.localeCompare(b.label));
}

/**
 * One-to-one suggestions: same amount, within MATCH_WINDOW_DAYS, scored by
 * closeness in date and shared words (e.g. "INV-000012" or a customer name).
 * `unique` is true when the pair is each other's only best candidate, which is
 * the only case the "match all suggested" action applies. With `learned`, a candidate with
 * the counterparty the user matched similar lines to before scores higher, and one they
 * unmatched before scores lower (BANK-017).
 */
export function suggestMatches(statement: MatchLine[], ledger: MatchLine[], learned: readonly LearnedMatch[] = []): (MatchSuggestion & { unique: boolean })[] {
  const candidates: MatchSuggestion[] = [];
  const history = learned.map((h) => ({ ...h, names: nameWords(h.text) })).filter((h) => h.names.size > 0);
  for (const s of statement) {
    const sw = words(s.text);
    const habits = history.length ? learnedFor(nameWords(s.text), history) : new Map<string, Habit>();
    for (const l of ledger) {
      if (!s.amount.eq(l.amount)) continue;
      const gap = days(s.date, l.date);
      if (gap > MATCH_WINDOW_DAYS) continue;
      const shared = [...words(l.text)].filter((w) => sw.has(w));
      const reasons = ['Same amount', gap === 0 ? 'Same date' : `${gap} day${gap === 1 ? '' : 's'} apart`];
      if (shared.length) reasons.push(`Shared text: ${shared.slice(0, 3).join(', ')}`);
      let score = 50 + Math.max(0, 30 - gap * 2) + Math.min(20, shared.length * 10);
      const habit = l.counterparty ? habits.get(l.counterparty) : undefined;
      if (habit && habit.net > 0) {
        score += Math.min(LEARNED_BOOST_MAX, 15 + 5 * (habit.net - 1));
        reasons.push(`You matched similar lines to ${habit.label} ${habit.net} time${habit.net === 1 ? '' : 's'} before`);
      } else if (habit && habit.net < 0) {
        score -= LEARNED_PENALTY;
        reasons.push(`You unmatched a similar line from ${habit.label} before`);
      }
      score = Math.max(1, Math.min(100, score));
      candidates.push({ statementLineId: s.id, journalLineId: l.id, score, reasons });
    }
  }
  const best = new Map<string, MatchSuggestion>();
  const countFor = new Map<string, number>();
  for (const c of candidates) {
    countFor.set(c.statementLineId, (countFor.get(c.statementLineId) ?? 0) + 1);
    countFor.set(`j:${c.journalLineId}`, (countFor.get(`j:${c.journalLineId}`) ?? 0) + 1);
    const cur = best.get(c.statementLineId);
    if (!cur || c.score > cur.score || (c.score === cur.score && c.journalLineId < cur.journalLineId)) best.set(c.statementLineId, c);
  }
  return [...best.values()].map((b) => ({ ...b, unique: countFor.get(b.statementLineId) === 1 && countFor.get(`j:${b.journalLineId}`) === 1 }));
}

// -------------------------------------------------------------- reconciliation

export interface ReconciliationFigures {
  /** Opening statement balance + Σ statement lines in the range. */
  computedStatementBalance: Dec;
  /** What the user typed from the bank statement. */
  statementBalance: Dec;
  /** General-ledger balance of the bank account at the statement date. */
  ledgerBalance: Dec;
  /** Σ ledger movements not yet seen on the statement (deposits in transit − outstanding payments). */
  uncleared: Dec;
}

export function reconciliationIssues(f: ReconciliationFigures, unmatchedLines: number): string[] {
  const issues: string[] = [];
  if (!f.computedStatementBalance.eq(f.statementBalance)) {
    issues.push(
      `The imported lines add up to ${f.computedStatementBalance.toFixed(2)}, but the statement shows ${f.statementBalance.toFixed(2)} (difference ${f.statementBalance.minus(f.computedStatementBalance).toFixed(2)}). A line may be missing or imported twice.`,
    );
  }
  if (unmatchedLines > 0) issues.push(`${unmatchedLines} statement line${unmatchedLines === 1 ? ' is' : 's are'} not matched or excluded yet`);
  const diff = reconciliationDifference(f);
  if (!diff.isZero()) issues.push(`Ledger balance less uncleared items differs from the statement by ${diff.toFixed(2)}`);
  return issues;
}

/** Ledger balance − uncleared − statement balance. Zero when the account reconciles. */
export function reconciliationDifference(f: Pick<ReconciliationFigures, 'ledgerBalance' | 'uncleared' | 'statementBalance'>): Dec {
  return f.ledgerBalance.minus(f.uncleared).minus(f.statementBalance);
}
