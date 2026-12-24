import { parseCsv } from "./bank";
import { D, dec, sum, type Dec } from "./money";

/**
 * Data migration (MIGR-001 to MIGR-020): bring the books over from QuickBooks, Xero, Zoho Books,
 * Tally or any spreadsheet. Three files can be read: the trial balance on the day the books move
 * (opening balances), the journal lines after it (historical transactions), and the old system's
 * closing trial balance to reconcile against. Everything here is pure: reading a file, suggesting
 * how source accounts, taxes and names map to this organisation, and planning what would be
 * posted, with every problem row by row. Nothing already in the books is ever changed: a
 * migration only adds journals, and taking it back reverses them.
 */

export const MIGRATION_SOURCES = [
  "QUICKBOOKS",
  "XERO",
  "ZOHO_BOOKS",
  "TALLY",
  "EXCEL",
  "CSV",
] as const;
export type MigrationSource = (typeof MIGRATION_SOURCES)[number];
export const MIGRATION_SOURCE_LABEL: Readonly<Record<MigrationSource, string>> =
  Object.freeze({
    QUICKBOOKS: "QuickBooks",
    XERO: "Xero",
    ZOHO_BOOKS: "Zoho Books",
    TALLY: "Tally",
    EXCEL: "Excel workbook",
    CSV: "CSV file",
  });
export const MIGRATION_FILE_KINDS = [
  "OPENING",
  "TRANSACTIONS",
  "CLOSING",
] as const;
export type MigrationFileKind = (typeof MIGRATION_FILE_KINDS)[number];
export const MIGRATION_FILE_LABEL: Readonly<Record<MigrationFileKind, string>> =
  Object.freeze({
    OPENING: "Opening trial balance",
    TRANSACTIONS: "Transactions",
    CLOSING: "Closing trial balance",
  });
export const DATE_ORDERS = ["DMY", "MDY", "YMD"] as const;
export type DateOrder = (typeof DATE_ORDERS)[number];
/** QuickBooks reports are usually month first; the others day first. */
export const SOURCE_DATE_ORDER: Readonly<Record<MigrationSource, DateOrder>> =
  Object.freeze({
    QUICKBOOKS: "MDY",
    XERO: "DMY",
    ZOHO_BOOKS: "DMY",
    TALLY: "DMY",
    EXCEL: "DMY",
    CSV: "DMY",
  });
export const MIGRATION_MAX_LINES = 5000;

type Field =
  | "date"
  | "entry"
  | "accountCode"
  | "accountName"
  | "contact"
  | "description"
  | "debit"
  | "credit"
  | "amount"
  | "tax"
  | "currency"
  | "rate";

/** Headings each export uses for a field (compared without case, spaces or punctuation). */
const COMMON: Record<Field, string[]> = {
  date: [
    "date",
    "transaction date",
    "journal date",
    "entry date",
    "posting date",
  ],
  entry: [
    "entry",
    "entry number",
    "journal number",
    "journal no",
    "reference",
    "reference number",
    "ref",
    "voucher",
    "voucher number",
  ],
  accountCode: [
    "account code",
    "code",
    "gl code",
    "ledger code",
    "account number",
    "account no",
  ],
  accountName: [
    "account",
    "account name",
    "ledger",
    "ledger name",
    "particulars",
    "name of account",
  ],
  contact: [
    "name",
    "contact",
    "customer",
    "vendor",
    "supplier",
    "party",
    "party name",
    "contact name",
  ],
  description: [
    "description",
    "memo",
    "narration",
    "memo description",
    "details",
    "notes",
  ],
  debit: [
    "debit",
    "dr",
    "debit amount",
    "debits",
    "debit inr",
    "debit balance",
  ],
  credit: [
    "credit",
    "cr",
    "credit amount",
    "credits",
    "credit inr",
    "credit balance",
  ],
  amount: ["amount", "net amount", "balance", "closing balance", "value"],
  tax: [
    "tax",
    "tax rate",
    "tax code",
    "tax name",
    "tax rate name",
    "gst rate",
    "vat code",
  ],
  currency: ["currency", "currency code", "transaction currency"],
  rate: ["exchange rate", "fx rate", "rate", "currency rate"],
};
const SOURCE_ALIASES: Readonly<
  Record<MigrationSource, Partial<Record<Field, string[]>>>
> = Object.freeze({
  QUICKBOOKS: {
    entry: ["num", "no", "transaction number", "doc num"],
    description: ["memo/description"],
    contact: ["name"],
    accountName: ["account full name", "split"],
  },
  XERO: {
    entry: ["source", "reference"],
    accountCode: ["account code"],
    tax: ["tax rate", "tax type"],
    description: ["description", "reference"],
  },
  ZOHO_BOOKS: {
    entry: ["journal number", "entry number", "transaction number"],
    currency: ["currency code"],
    tax: ["tax name"],
  },
  TALLY: {
    entry: ["vch no", "vch no.", "voucher no", "voucher no.", "vch number"],
    accountName: ["particulars", "ledger"],
    debit: ["debit amount", "dr amount"],
    credit: ["credit amount", "cr amount"],
    description: ["narration"],
  },
  EXCEL: {},
  CSV: {},
});

export interface MigrationLine {
  /** The spreadsheet row (the heading is row 1). */
  row: number;
  date: string | null;
  /** Which entry the line belongs to: the source's number, or the date when there is none. */
  entry: string | null;
  /** The source account as one key: its code when the file has codes, otherwise its name. */
  account: string;
  accountCode: string | null;
  accountName: string | null;
  contact: string | null;
  description: string | null;
  debit: string;
  credit: string;
  tax: string | null;
  currency: string | null;
  rate: string | null;
}
export interface MigrationIssue {
  file: MigrationFileKind | null;
  row: number;
  message: string;
}
export interface MigrationRead {
  kind: MigrationFileKind;
  columns: { field: Field; heading: string }[];
  ignored: string[];
  lines: MigrationLine[];
  issues: MigrationIssue[];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

/** A CSV, semicolon or tab file as rows of cells. */
export function migrationGrid(text: string): string[][] {
  const clean = text.replace(/^﻿/, "");
  const first = clean.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = [",", ";", "\t"]
    .map((d) => [d, first.split(d).length] as const)
    .sort((a, b) => b[1] - a[1])[0]![0];
  return parseCsv(clean, delimiter).filter((r) =>
    r.some((c) => c.trim() !== ""),
  );
}

/** A date written any of the usual ways, as YYYY-MM-DD, or null. Spreadsheet serial numbers (1900 system) too. */
export function migrationDate(raw: string, order: DateOrder): string | null {
  const s = raw.trim();
  if (!s) return null;
  const iso = (y: number, m: number, d: number) => {
    if (y < 100) y += y < 70 ? 2000 : 1900;
    const t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCFullYear() === y &&
      t.getUTCMonth() === m - 1 &&
      t.getUTCDate() === d
      ? t.toISOString().slice(0, 10)
      : null;
  };
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const days = Math.floor(Number(s)); // not money
    if (days < 20000 || days > 80000) return null;
    return new Date(Date.UTC(1899, 11, 30) + days * 86_400_000)
      .toISOString()
      .slice(0, 10); // not money
  }
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ].*)?$/.exec(s);
  if (m) return iso(+m[1]!, +m[2]!, +m[3]!);
  m = /^(\d{1,2})[-/. ]([A-Za-z]{3,9})[-/. ,]+(\d{2,4})$/.exec(s);
  if (m) {
    const mon = MONTHS.indexOf(m[2]!.slice(0, 3).toLowerCase());
    return mon < 0 ? null : iso(+m[3]!, mon + 1, +m[1]!);
  }
  m = /^([A-Za-z]{3,9})[ -](\d{1,2}),?[ -](\d{2,4})$/.exec(s);
  if (m) {
    const mon = MONTHS.indexOf(m[1]!.slice(0, 3).toLowerCase());
    return mon < 0 ? null : iso(+m[3]!, mon + 1, +m[2]!);
  }
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(s);
  if (m)
    return order === "MDY"
      ? iso(+m[3]!, +m[1]!, +m[2]!)
      : iso(+m[3]!, +m[2]!, +m[1]!);
  return null;
}

/**
 * An amount as the exports write it: thousands separators, currency signs, brackets or a minus
 * for negatives, and Tally's "Dr"/"Cr" after the figure. Returns a signed decimal (debit
 * positive), or null when empty; throws when it is not an amount.
 */
export function migrationAmount(raw: string): Dec | null {
  let s = raw.replace(/[\s,₹$€£¥]|INR|USD|GBP|EUR/g, "");
  if (!s || s === "-") return null;
  let sign = 1;
  const side = /(Dr|Cr)\.?$/i.exec(s);
  if (side) {
    if (side[1]!.toLowerCase() === "cr") sign = -sign;
    s = s.slice(0, side.index);
  }
  if (/^\(.*\)$/.test(s)) {
    sign = -sign;
    s = s.slice(1, -1);
  }
  if (!/^-?\d+(\.\d+)?$/.test(s))
    throw new Error(`"${raw.trim()}" is not an amount`);
  return new D(s).times(sign);
}

/**
 * Reads one file of a migration: matches the headings for the source, carries the date and entry
 * number down to the lines under them (Tally and QuickBooks reports leave them blank), and turns
 * every row into a line with a debit or a credit.
 */
export function readMigrationFile(
  source: MigrationSource,
  kind: MigrationFileKind,
  grid: readonly string[][],
  order: DateOrder = SOURCE_DATE_ORDER[source],
): MigrationRead {
  const issues: MigrationIssue[] = [];
  const out: MigrationRead = {
    kind,
    columns: [],
    ignored: [],
    lines: [],
    issues,
  };
  if (!grid.length) {
    issues.push({ file: kind, row: 0, message: "The file is empty." });
    return out;
  }
  // The heading row is the first one that names an account column (reports start with titles).
  const headIndex = grid
    .slice(0, 10)
    .findIndex((r) =>
      r.some((c) =>
        [
          ...COMMON.accountName,
          ...COMMON.accountCode,
          ...(SOURCE_ALIASES[source].accountName ?? []),
        ].some((a) => norm(a) === norm(c)),
      ),
    );
  if (headIndex < 0) {
    issues.push({
      file: kind,
      row: 1,
      message: 'No account column. Name a column "Account" or "Account code".',
    });
    return out;
  }
  const headings = grid[headIndex]!.map((h) => h.trim());
  const index = new Map<Field, number>();
  headings.forEach((h, i) => {
    if (!h) return;
    const fields = (Object.keys(COMMON) as Field[]).filter((f) =>
      [...(SOURCE_ALIASES[source][f] ?? []), ...COMMON[f]].some(
        (a) => norm(a) === norm(h),
      ),
    );
    // Source-specific names win; then the first field that is still free.
    const pick = fields
      .sort(
        (a, b) =>
          Number(
            (SOURCE_ALIASES[source][b] ?? []).some((x) => norm(x) === norm(h)),
          ) -
          Number(
            (SOURCE_ALIASES[source][a] ?? []).some((x) => norm(x) === norm(h)),
          ),
      )
      .find((f) => !index.has(f)); // not money
    if (pick) {
      index.set(pick, i);
      out.columns.push({ field: pick, heading: h });
    } else out.ignored.push(h);
  });
  const hasAmount =
    index.has("debit") || index.has("credit") || index.has("amount");
  if (!hasAmount)
    issues.push({
      file: kind,
      row: headIndex + 1,
      message:
        'No amount column. Name columns "Debit" and "Credit", or one "Amount" column with credits negative.',
    });
  if (kind === "TRANSACTIONS" && !index.has("date"))
    issues.push({
      file: kind,
      row: headIndex + 1,
      message: 'No date column. Name a column "Date".',
    });
  if (issues.length) return out;
  const body = grid.slice(headIndex + 1);
  if (body.length > MIGRATION_MAX_LINES)
    issues.push({
      file: kind,
      row: 0,
      message: `The file has ${body.length} rows; bring in at most ${MIGRATION_MAX_LINES} at a time.`,
    });
  const cell = (cells: string[], f: Field) =>
    index.has(f) ? (cells[index.get(f)!] ?? "").trim() : "";
  let date: string | null = null;
  let entry: string | null = null;
  body.slice(0, MIGRATION_MAX_LINES).forEach((cells, i) => {
    const row = headIndex + i + 2;
    if (cells.some((c) => /^(grand )?total\b/i.test(c.trim()))) return; // report totals
    const code = cell(cells, "accountCode") || null;
    const name = cell(cells, "accountName") || null;
    const rawDate = cell(cells, "date");
    const rawEntry = cell(cells, "entry");
    if (rawDate) {
      const d = migrationDate(rawDate, order);
      if (!d) {
        issues.push({
          file: kind,
          row,
          message: `"${rawDate}" is not a date in the order chosen (${order}).`,
        });
        return;
      }
      if (d !== date && !rawEntry) entry = null;
      date = d;
    }
    if (rawEntry) entry = rawEntry;
    if (!code && !name) return; // totals, blank and heading rows
    if (/^(opening balance|closing balance)\b/i.test(name ?? "")) return;
    let amount: Dec;
    try {
      const dr = migrationAmount(cell(cells, "debit"));
      const cr = migrationAmount(cell(cells, "credit"));
      const one = migrationAmount(cell(cells, "amount"));
      if (dr && cr && !dr.isZero() && !cr.isZero()) {
        issues.push({
          file: kind,
          row,
          message: "Both a debit and a credit; split it into two lines.",
        });
        return;
      }
      amount =
        dr && !dr.isZero()
          ? dr
          : cr && !cr.isZero()
            ? cr.negated()
            : (one ?? new D(0));
      // A debit column holding a negative is a credit, and the other way round.
    } catch (e) {
      issues.push({ file: kind, row, message: (e as Error).message });
      return;
    }
    if (amount.isZero()) return;
    const currency = cell(cells, "currency").toUpperCase() || null;
    out.lines.push({
      row,
      date: kind === "TRANSACTIONS" ? date : null,
      entry: kind === "TRANSACTIONS" ? (entry ?? date) : null,
      account: code ?? name!,
      accountCode: code,
      accountName: name,
      contact: cell(cells, "contact") || null,
      description: cell(cells, "description") || null,
      debit: amount.gt(0) ? amount.toFixed() : "0",
      credit: amount.lt(0) ? amount.negated().toFixed() : "0",
      tax: cell(cells, "tax") || null,
      currency,
      rate: cell(cells, "rate") || null,
    });
  });
  if (!out.lines.length && !issues.length)
    issues.push({
      file: kind,
      row: 0,
      message: "No lines with an account and an amount were found.",
    });
  return out;
}

/* ------------------------------------------------------------------ mapping (MIGR-008/009/010/014) */

export interface SourceAccount {
  key: string;
  code: string | null;
  name: string | null;
  lines: number;
}
/** Every source account the files use, in order of code (or name). */
export function sourceAccounts(
  files: readonly { lines: readonly MigrationLine[] }[],
): SourceAccount[] {
  const by = new Map<string, SourceAccount>();
  for (const f of files)
    for (const l of f.lines) {
      const a = by.get(l.account) ?? {
        key: l.account,
        code: l.accountCode,
        name: l.accountName,
        lines: 0,
      };
      a.lines += 1; // not money
      a.name ??= l.accountName;
      by.set(l.account, a);
    }
  return [...by.values()].sort((a, b) =>
    a.key.localeCompare(b.key, "en", { numeric: true }),
  );
}

export interface ChartAccount {
  id: string;
  code: string;
  name: string;
  isPostable: boolean;
  isActive: boolean;
}
export type MappingHow = "CHOSEN" | "CODE" | "NAME" | null;
/**
 * A suggested account for each source account: the one already chosen, else the account with the
 * same code, else the same name. Header and inactive accounts are never suggested.
 */
export function suggestAccountMapping(
  src: readonly SourceAccount[],
  chart: readonly ChartAccount[],
  chosen: Readonly<Record<string, string | null>>,
) {
  const usable = chart.filter((a) => a.isPostable && a.isActive);
  return src.map((s) => {
    if (s.key in chosen)
      return {
        ...s,
        accountId: chosen[s.key] ?? null,
        how: (chosen[s.key] ? "CHOSEN" : null) as MappingHow,
      };
    const byCode = s.code ? usable.find((a) => a.code === s.code) : undefined;
    if (byCode)
      return { ...s, accountId: byCode.id, how: "CODE" as MappingHow };
    const byName = s.name
      ? usable.find((a) => norm(a.name) === norm(s.name!))
      : undefined;
    return {
      ...s,
      accountId: byName?.id ?? null,
      how: (byName ? "NAME" : null) as MappingHow,
    };
  });
}

export type ContactAction =
  "MATCH" | "CREATE_CUSTOMER" | "CREATE_VENDOR" | "NONE";
/** Each name in the transactions, matched to a contact by name when one exists. */
export function suggestContactMapping(
  lines: readonly MigrationLine[],
  contacts: readonly { id: string; name: string }[],
  chosen: Readonly<
    Record<string, { action: ContactAction; contactId: string | null }>
  >,
) {
  const names = new Map<string, number>();
  for (const l of lines)
    if (l.contact) names.set(l.contact, (names.get(l.contact) ?? 0) + 1); // not money
  return [...names.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, count]) => {
      if (chosen[name])
        return { name, lines: count, ...chosen[name]!, chosen: true };
      const match = contacts.find((c) => norm(c.name) === norm(name));
      return {
        name,
        lines: count,
        action: (match ? "MATCH" : "NONE") as ContactAction,
        contactId: match?.id ?? null,
        chosen: false,
      };
    });
}

/** Each tax code in the transactions; every one needs a tax rate or "no tax" before posting. */
export function sourceTaxes(
  lines: readonly MigrationLine[],
  chosen: Readonly<Record<string, string | null>>,
) {
  const names = new Map<string, number>();
  for (const l of lines)
    if (l.tax) names.set(l.tax, (names.get(l.tax) ?? 0) + 1); // not money
  return [...names.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([code, count]) => ({
      code,
      lines: count,
      mapped: code in chosen,
      taxRateId: chosen[code] ?? null,
    }));
}

/* ------------------------------------------------------------------ planning */

export interface PlannedLine {
  row: number;
  accountId: string;
  debit: string;
  credit: string;
  currency: string;
  exchangeRate: string;
  functionalDebit: string;
  functionalCredit: string;
  description: string;
}
export interface PlannedEntry {
  key: string;
  date: string;
  reference: string;
  memo: string;
  lines: PlannedLine[];
  total: string;
  firstRow: number;
}
export interface MigrationPlanInput {
  functionalCurrency: string;
  scale: number;
  openingDate: string | null;
  opening: readonly MigrationLine[];
  transactions: readonly MigrationLine[];
  closing: readonly MigrationLine[];
  accountMap: Readonly<Record<string, string | null>>;
  taxMap: Readonly<Record<string, string | null>>;
  taxNames: Readonly<Record<string, string>>;
  contactMap: Readonly<
    Record<string, { action: ContactAction; contactId: string | null }>
  >;
  accounts: readonly (ChartAccount & { type?: string })[];
  /** Receivables, payables and claims control accounts: only documents post to them. */
  controlIds: readonly string[];
  /** Fingerprints (date|total|reference) of journals already in the books, to find entries brought in twice. */
  existing: readonly {
    date: string;
    total: string;
    reference: string | null;
    entryNumber: number | null;
  }[];
  /** Earliest date the books can take an entry (first open period), if known. */
  booksFrom?: string | null;
}

const fp = (date: string, total: string, ref: string | null) =>
  `${date}|${total}|${(ref ?? "").trim().toLowerCase()}`;

/**
 * What a migration would post: the opening balances (one journal on the opening date) and one
 * journal per source entry, each balanced in the functional currency, with every blocking
 * problem (unmapped accounts or taxes, control accounts, unbalanced entries, bad currencies,
 * entries on or before the opening date, duplicates) and warnings. `ready` only when nothing
 * blocks.
 */
export function planMigration(input: MigrationPlanInput) {
  const blocking: MigrationIssue[] = [];
  const warnings: MigrationIssue[] = [];
  const fx = input.functionalCurrency;
  const control = new Set(input.controlIds);
  const name = new Map(input.accounts.map((a) => [a.id, a]));
  const target = (file: MigrationFileKind, l: MigrationLine) => {
    const id = input.accountMap[l.account] ?? null;
    if (!id) {
      blocking.push({
        file,
        row: l.row,
        message: `"${l.account}" is not mapped to an account.`,
      });
      return null;
    }
    const a = name.get(id);
    if (!a || !a.isPostable || !a.isActive) {
      blocking.push({
        file,
        row: l.row,
        message: `"${l.account}" is mapped to an account that is a heading or inactive.`,
      });
      return null;
    }
    return a;
  };

  // Opening balances (MIGR-011): debits equal credits; control accounts come in with open invoices and bills.
  const openingLines: {
    accountId: string;
    debit: string;
    credit: string;
    description: string;
  }[] = [];
  let leftOut = new D(0);
  for (const l of input.opening) {
    const a = target("OPENING", l);
    if (!a) continue;
    if (control.has(a.id)) {
      leftOut = leftOut.plus(dec(l.debit)).minus(dec(l.credit));
      warnings.push({
        file: "OPENING",
        row: l.row,
        message: `${a.code} ${a.name} is a control account: bring its balance in as open invoices or bills. Until then it sits in Opening balance equity.`,
      });
      continue;
    }
    openingLines.push({
      accountId: a.id,
      debit: dec(l.debit).toFixed(input.scale),
      credit: dec(l.credit).toFixed(input.scale),
      description: `Migrated: ${l.accountName ?? l.account}`,
    });
  }
  const oDr = sum(input.opening.map((l) => dec(l.debit)));
  const oCr = sum(input.opening.map((l) => dec(l.credit)));
  const openingDifference = oDr.minus(oCr);
  if (input.opening.length) {
    if (!input.openingDate)
      blocking.push({
        file: "OPENING",
        row: 0,
        message: "Choose the date the opening balances are on.",
      });
    if (!openingDifference.isZero())
      blocking.push({
        file: "OPENING",
        row: 0,
        message:
          "The opening trial balance does not balance: debits and credits differ. Fix the file in the old system.",
      });
  }

  // Historical transactions (MIGR-012), with currencies (MIGR-015) and taxes (MIGR-014).
  const groups = new Map<string, MigrationLine[]>();
  for (const l of input.transactions) {
    const k = `${l.date}|${l.entry}`;
    groups.set(k, [...(groups.get(k) ?? []), l]);
  }
  const entries: PlannedEntry[] = [];
  for (const [key, lines] of groups) {
    const first = lines[0]!;
    const date = first.date!;
    let ok = true;
    const planned: PlannedLine[] = [];
    for (const l of lines) {
      const a = target("TRANSACTIONS", l);
      if (!a) {
        ok = false;
        continue;
      }
      if (control.has(a.id)) {
        blocking.push({
          file: "TRANSACTIONS",
          row: l.row,
          message: `${a.code} ${a.name} is a control account; only invoices, bills and payments post to it. Map "${l.account}" to another account, such as a clearing account.`,
        });
        ok = false;
        continue;
      }
      if (l.tax && !(l.tax in input.taxMap)) {
        blocking.push({
          file: "TRANSACTIONS",
          row: l.row,
          message: `Tax code "${l.tax}" is not mapped: choose a tax rate or "No tax".`,
        });
        ok = false;
      }
      const currency = l.currency || fx;
      if (!/^[A-Z]{3}$/.test(currency)) {
        blocking.push({
          file: "TRANSACTIONS",
          row: l.row,
          message: `"${l.currency}" is not a currency code.`,
        });
        ok = false;
        continue;
      }
      let rate = new D(1);
      if (l.rate) {
        try {
          rate = new D(l.rate.replace(/,/g, ""));
        } catch {
          rate = new D(0);
        }
      }
      if (currency !== fx && !l.rate) {
        blocking.push({
          file: "TRANSACTIONS",
          row: l.row,
          message: `A ${currency} line needs an exchange rate.`,
        });
        ok = false;
        continue;
      }
      if (!rate.isFinite() || rate.lte(0)) {
        blocking.push({
          file: "TRANSACTIONS",
          row: l.row,
          message: `"${l.rate}" is not an exchange rate.`,
        });
        ok = false;
        continue;
      }
      if (currency === fx && !rate.eq(1)) {
        blocking.push({
          file: "TRANSACTIONS",
          row: l.row,
          message: `A ${fx} line must have an exchange rate of 1.`,
        });
        ok = false;
        continue;
      }
      const taxNote = l.tax
        ? input.taxMap[l.tax]
          ? `; tax ${input.taxNames[input.taxMap[l.tax]!] ?? l.tax}`
          : "; no tax"
        : "";
      planned.push({
        row: l.row,
        accountId: a.id,
        debit: dec(l.debit).toFixed(),
        credit: dec(l.credit).toFixed(),
        currency,
        exchangeRate: rate.toFixed(),
        functionalDebit: dec(l.debit)
          .times(rate)
          .toDecimalPlaces(input.scale, D.ROUND_HALF_UP)
          .toFixed(input.scale),
        functionalCredit: dec(l.credit)
          .times(rate)
          .toDecimalPlaces(input.scale, D.ROUND_HALF_UP)
          .toFixed(input.scale),
        description: (
          [l.description, l.contact].filter(Boolean).join(" · ") + taxNote
        ).slice(0, 500),
      });
    }
    if (input.openingDate && date <= input.openingDate) {
      blocking.push({
        file: "TRANSACTIONS",
        row: first.row,
        message: `Entry ${first.entry} is dated on or before the opening balances; its amounts are already in them.`,
      });
      ok = false;
    }
    if (input.booksFrom && date < input.booksFrom) {
      blocking.push({
        file: "TRANSACTIONS",
        row: first.row,
        message: `Entry ${first.entry} is dated before the first open period. Add the financial year first.`,
      });
      ok = false;
    }
    if (lines.length < 2) {
      blocking.push({
        file: "TRANSACTIONS",
        row: first.row,
        message: `Entry ${first.entry} has only one line.`,
      });
      ok = false;
    }
    const dr = sum(planned.map((p) => dec(p.functionalDebit)));
    const cr = sum(planned.map((p) => dec(p.functionalCredit)));
    if (ok && !dr.eq(cr)) {
      blocking.push({
        file: "TRANSACTIONS",
        row: first.row,
        message: `Entry ${first.entry} on ${date} does not balance in ${fx}.`,
      });
      ok = false;
    }
    if (!ok) continue;
    const reference = `MIG ${first.entry}`.slice(0, 64);
    entries.push({
      key,
      date,
      reference,
      memo: `Migrated: ${first.description ?? first.entry}`.slice(0, 500),
      lines: planned,
      total: dr.toFixed(input.scale),
      firstRow: first.row,
    });
  }
  entries.sort(
    (a, b) => a.date.localeCompare(b.date) || a.firstRow - b.firstRow,
  );

  // Duplicates (MIGR-013): the same entry twice in the file, or already in the books.
  const seen = new Map<string, PlannedEntry>();
  const books = new Map(
    input.existing.map((e) => [fp(e.date, e.total, e.reference), e]),
  );
  const lineSig = (e: PlannedEntry) =>
    e.lines
      .map((l) => `${l.accountId}:${l.functionalDebit}:${l.functionalCredit}`)
      .sort()
      .join(",");
  const duplicates: { entry: string; row: number; of: string }[] = [];
  for (const e of entries) {
    const sig = `${e.date}|${lineSig(e)}`;
    const twin = seen.get(sig);
    if (twin) {
      duplicates.push({
        entry: e.reference,
        row: e.firstRow,
        of: `row ${twin.firstRow}`,
      });
      warnings.push({
        file: "TRANSACTIONS",
        row: e.firstRow,
        message: `Same date and lines as the entry on row ${twin.firstRow}. Check it is not in the file twice.`,
      });
    } else seen.set(sig, e);
    const inBooks = books.get(fp(e.date, e.total, e.reference));
    if (inBooks) {
      duplicates.push({
        entry: e.reference,
        row: e.firstRow,
        of: `JE-${inBooks.entryNumber ?? "?"}`,
      });
      blocking.push({
        file: "TRANSACTIONS",
        row: e.firstRow,
        message: `Already in the books as JE-${inBooks.entryNumber ?? "?"} (same date, total and reference).`,
      });
    }
  }

  // Reconciliation (MIGR-016): opening + transactions per account against the old system's closing trial balance.
  const movement = new Map<string, Dec>();
  const add = (id: string, v: Dec) =>
    movement.set(id, (movement.get(id) ?? new D(0)).plus(v));
  for (const l of openingLines)
    add(l.accountId, dec(l.debit).minus(dec(l.credit)));
  for (const e of entries)
    for (const l of e.lines)
      add(l.accountId, dec(l.functionalDebit).minus(dec(l.functionalCredit)));
  let reconciliation:
    | {
        accountId: string;
        code: string;
        name: string;
        expected: string;
        migrated: string;
        difference: string;
      }[]
    | null = null;
  if (input.closing.length) {
    const expected = new Map<string, Dec>();
    for (const l of input.closing) {
      const id = input.accountMap[l.account];
      if (!id) {
        blocking.push({
          file: "CLOSING",
          row: l.row,
          message: `"${l.account}" is not mapped to an account.`,
        });
        continue;
      }
      expected.set(
        id,
        (expected.get(id) ?? new D(0)).plus(dec(l.debit)).minus(dec(l.credit)),
      );
    }
    const ids = [...new Set([...expected.keys(), ...movement.keys()])].filter(
      (id) => !control.has(id),
    );
    reconciliation = ids
      .map((id) => {
        const exp = expected.get(id) ?? new D(0);
        const got = movement.get(id) ?? new D(0);
        const a = name.get(id);
        return {
          accountId: id,
          code: a?.code ?? "",
          name: a?.name ?? "",
          expected: exp.toFixed(input.scale),
          migrated: got.toFixed(input.scale),
          difference: got.minus(exp).toFixed(input.scale),
        };
      })
      .sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true }));
    const off = reconciliation.filter((r) => !dec(r.difference).isZero());
    if (off.length)
      warnings.push({
        file: "CLOSING",
        row: 0,
        message: `${off.length} account${off.length === 1 ? "" : "s"} would not agree with the old system's closing balances.`,
      });
  }

  // Preview (MIGR-017).
  const byMonth = new Map<string, { entries: number; total: Dec }>();
  for (const e of entries) {
    const m = byMonth.get(e.date.slice(0, 7)) ?? {
      entries: 0,
      total: new D(0),
    };
    m.entries += 1; // not money
    m.total = m.total.plus(e.total);
    byMonth.set(e.date.slice(0, 7), m);
  }
  const toCreate = Object.entries(input.contactMap).filter(
    ([n, c]) =>
      (c.action === "CREATE_CUSTOMER" || c.action === "CREATE_VENDOR") &&
      input.transactions.some((l) => l.contact === n),
  );
  blocking.sort(
    (a, b) => (a.file ?? "").localeCompare(b.file ?? "") || a.row - b.row,
  );
  return {
    opening: input.opening.length
      ? {
          date: input.openingDate,
          lines: openingLines,
          debit: oDr.toFixed(input.scale),
          credit: oCr.toFixed(input.scale),
          difference: openingDifference.toFixed(input.scale),
          toOpeningEquity: leftOut.toFixed(input.scale),
        }
      : null,
    entries,
    duplicates,
    reconciliation,
    summary: {
      entries: entries.length,
      lines: entries.reduce((n, e) => n + e.lines.length, 0), // not money
      from: entries[0]?.date ?? null,
      to: entries.at(-1)?.date ?? null,
      total: sum(entries.map((e) => dec(e.total))).toFixed(input.scale),
      byMonth: [...byMonth.entries()]
        .sort()
        .map(([month, v]) => ({
          month,
          entries: v.entries,
          total: v.total.toFixed(input.scale),
        })),
      accounts: movement.size,
      contactsToCreate: toCreate.map(([n, c]) => ({
        name: n,
        as: c.action === "CREATE_CUSTOMER" ? "CUSTOMER" : "VENDOR",
      })),
      blocking: blocking.length,
      warnings: warnings.length,
    },
    blocking,
    warnings,
    ready:
      blocking.length === 0 && (entries.length > 0 || openingLines.length > 0),
  };
}

/** A short, stable fingerprint of what a plan would post, so a commit posts exactly what was previewed. */
export function migrationPlanHash(plan: {
  opening: {
    date: string | null;
    lines: readonly { accountId: string; debit: string; credit: string }[];
  } | null;
  entries: readonly PlannedEntry[];
}): string {
  const text = JSON.stringify([
    plan.opening && [
      plan.opening.date,
      plan.opening.lines.map((l) => [l.accountId, l.debit, l.credit]),
    ],
    plan.entries.map((e) => [
      e.date,
      e.reference,
      e.lines.map((l) => [
        l.accountId,
        l.debit,
        l.credit,
        l.currency,
        l.exchangeRate,
      ]),
    ]),
  ]);
  // FNV-1a, 64-bit in two halves: enough to see a change, not a security check.
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0; // not money
    h2 = Math.imul(h2 ^ c, 0x811c9dc5) >>> 0; // not money
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}
