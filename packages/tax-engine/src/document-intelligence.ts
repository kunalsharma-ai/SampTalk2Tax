/**
 * Document intelligence for the financial document vault (DOC-014 to DOC-027): what kind of
 * document a text is, the identifiers, amounts and dates in it with a confidence for each, which
 * of them pass validation, contract clauses, money obligations, when it expires, a summary of its
 * key sentences, a comparison of two versions and a ranked search. Rule-based and deterministic:
 * nothing here calls an AI model, and every value carries the snippet it was read from so a person
 * can check it. Confidence below the review threshold means a person confirms the value first.
 */
import { checkGstin } from "./india/gstin";
import { checkPan } from "./india/withholding";

export const VAULT_KINDS = [
  "INVOICE",
  "RECEIPT",
  "PURCHASE_ORDER",
  "CONTRACT",
  "VENDOR_AGREEMENT",
  "LOAN_AGREEMENT",
  "BANK_STATEMENT",
  "TAX_NOTICE",
  "FINANCIAL_STATEMENT",
  "PAYROLL",
  "AUDIT",
  "COMPLIANCE_CERTIFICATE",
  "OTHER",
] as const;
export type VaultKind = (typeof VAULT_KINDS)[number];

/** Below this, a value is a suggestion a person must confirm (DOC-026). */
export const REVIEW_THRESHOLD = 0.8;

const SIGNALS: Record<
  Exclude<VaultKind, "OTHER">,
  { words: string[]; strong: string[] }
> = {
  INVOICE: {
    words: [
      "invoice no",
      "bill to",
      "amount due",
      "taxable value",
      "hsn",
      "cgst",
      "sgst",
      "igst",
    ],
    strong: ["tax invoice", "invoice number"],
  },
  RECEIPT: {
    words: ["paid", "cash", "change", "thank you", "total paid"],
    strong: ["receipt no", "payment receipt"],
  },
  PURCHASE_ORDER: {
    words: ["ship to", "delivery date", "ordered quantity", "buyer"],
    strong: ["purchase order", "po number"],
  },
  CONTRACT: {
    words: [
      "agreement",
      "party",
      "parties",
      "term",
      "termination",
      "governing law",
      "hereinafter",
    ],
    strong: [
      "this agreement is made",
      "master services agreement",
      "service agreement",
    ],
  },
  VENDOR_AGREEMENT: {
    words: [
      "vendor",
      "supplier",
      "supply of",
      "service levels",
      "deliverables",
    ],
    strong: ["vendor agreement", "supply agreement", "supplier agreement"],
  },
  LOAN_AGREEMENT: {
    words: [
      "borrower",
      "lender",
      "principal",
      "interest rate",
      "repayment",
      "emi",
      "security",
      "collateral",
    ],
    strong: ["loan agreement", "facility agreement", "sanction letter"],
  },
  BANK_STATEMENT: {
    words: [
      "opening balance",
      "closing balance",
      "withdrawal",
      "deposit",
      "ifsc",
      "account number",
    ],
    strong: ["statement of account", "bank statement"],
  },
  TAX_NOTICE: {
    words: [
      "assessment year",
      "section",
      "demand",
      "reply within",
      "proceedings",
      "din",
      "commissioner",
    ],
    strong: [
      "notice under section",
      "show cause notice",
      "intimation under section",
    ],
  },
  FINANCIAL_STATEMENT: {
    words: [
      "balance sheet",
      "profit and loss",
      "statement of profit",
      "cash flow",
      "total assets",
      "equity",
      "notes to accounts",
    ],
    strong: ["financial statements", "audited financial"],
  },
  PAYROLL: {
    words: [
      "basic",
      "hra",
      "gross salary",
      "net pay",
      "deductions",
      "provident fund",
      "esi",
      "employee code",
    ],
    strong: ["payslip", "salary slip", "form 16"],
  },
  AUDIT: {
    words: [
      "auditor",
      "opinion",
      "material misstatement",
      "internal control",
      "management letter",
      "engagement",
    ],
    strong: [
      "independent auditor's report",
      "audit report",
      "tax audit report",
    ],
  },
  COMPLIANCE_CERTIFICATE: {
    words: [
      "certificate",
      "registration",
      "valid",
      "issued",
      "certify",
      "licence",
      "license",
    ],
    strong: [
      "certificate of incorporation",
      "registration certificate",
      "compliance certificate",
      "msme",
      "udyam",
    ],
  },
};

export const KIND_LABEL: Record<VaultKind, string> = {
  INVOICE: "Invoice",
  RECEIPT: "Receipt",
  PURCHASE_ORDER: "Purchase order",
  CONTRACT: "Contract",
  VENDOR_AGREEMENT: "Vendor agreement",
  LOAN_AGREEMENT: "Loan agreement",
  BANK_STATEMENT: "Bank statement",
  TAX_NOTICE: "Tax notice",
  FINANCIAL_STATEMENT: "Financial statement",
  PAYROLL: "Payroll document",
  AUDIT: "Audit document",
  COMPLIANCE_CERTIFICATE: "Compliance certificate",
  OTHER: "Other",
};

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ");

/** The kind a document most likely is (DOC-015), with the words that decided it. */
export function classifyDocument(
  text: string,
  fileName = "",
): { kind: VaultKind; confidence: number; signals: string[] } {
  const t = norm(`${fileName.replace(/[_\-.]+/g, " ")} ${text}`);
  let best: { kind: VaultKind; score: number; signals: string[] } = {
    kind: "OTHER",
    score: 0,
    signals: [],
  };
  let second = 0;
  for (const [kind, s] of Object.entries(SIGNALS) as [
    Exclude<VaultKind, "OTHER">,
    (typeof SIGNALS)[keyof typeof SIGNALS],
  ][]) {
    const hits = [
      ...s.strong.filter((w) => t.includes(w)),
      ...s.words.filter((w) => t.includes(w)),
    ];
    const score =
      s.strong.filter((w) => t.includes(w)).length * 3 +
      s.words.filter((w) => t.includes(w)).length; // not money
    if (score > best.score) {
      second = best.score;
      best = { kind, score, signals: hits };
    } else if (score > second) second = score;
  }
  if (best.score < 2)
    return { kind: "OTHER", confidence: 0.3, signals: best.signals };
  // Confidence grows with evidence and with the lead over the next kind.
  const lead = (best.score - second) / best.score; // not money
  const confidence = Math.min(
    0.99,
    0.45 + Math.min(best.score, 10) * 0.04 + lead * 0.2,
  ); // not money
  return {
    kind: best.kind,
    confidence: Math.round(confidence * 100) / 100,
    signals: best.signals.slice(0, 6),
  }; // not money
}

export type FieldKey =
  | "documentNumber"
  | "documentDate"
  | "totalAmount"
  | "gstin"
  | "pan"
  | "dueDate"
  | "expiryDate"
  | "currency";
export interface ExtractedField {
  key: FieldKey;
  value: string;
  confidence: number;
  /** The text it was read from. */
  source: string;
  issues: string[];
}

const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};
const pad = (n: number) => String(n).padStart(2, "0");

/** Every date in a piece of text as ISO, in order. Numeric dates read day first unless dayFirst is false. */
export function datesIn(
  text: string,
  dayFirst = true,
): { iso: string; raw: string; index: number }[] {
  const out: { iso: string; raw: string; index: number }[] = [];
  const valid = (y: number, m: number, d: number) => {
    if (m < 1 || m > 12 || d < 1) return null;
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return d <= last ? `${y}-${pad(m)}-${pad(d)}` : null;
  };
  const re =
    /\b(\d{4})-(\d{2})-(\d{2})\b|\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b|\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})\b|\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/g;
  for (const m of text.matchAll(re)) {
    let iso: string | null = null;
    if (m[1]) iso = valid(+m[1], +m[2]!, +m[3]!);
    else if (m[4])
      iso = dayFirst
        ? valid(+m[6]!, +m[5]!, +m[4])
        : valid(+m[6]!, +m[4], +m[5]!);
    else if (m[7]) {
      const mon = MONTHS[m[8]!.slice(0, 3).toLowerCase()];
      iso = mon ? valid(+m[9]!, mon, +m[7]) : null;
    } else if (m[10]) {
      const mon = MONTHS[m[10].slice(0, 3).toLowerCase()];
      iso = mon ? valid(+m[12]!, mon, +m[11]!) : null;
    }
    if (iso) out.push({ iso, raw: m[0], index: m.index ?? 0 });
  }
  return out;
}

const lineAt = (text: string, index: number) => {
  const start = text.lastIndexOf("\n", index) + 1;
  const end = text.indexOf("\n", index);
  return text
    .slice(start, end === -1 ? undefined : end)
    .trim()
    .slice(0, 200);
};

const AMOUNT =
  /(?:₹|rs\.?|inr|usd|\$|eur|€|gbp|£)\s*([0-9]{1,3}(?:,[0-9]{2,3})+(?:\.\d{1,2})?|[0-9]+(?:\.\d{1,2})?)/gi;
const currencyOf = (s: string) => {
  const c = s.toLowerCase();
  if (c.includes("$") || c.includes("usd")) return "USD";
  if (c.includes("€") || c.includes("eur")) return "EUR";
  if (c.includes("£") || c.includes("gbp")) return "GBP";
  return "INR";
};
const plain = (n: string) => n.replace(/,/g, "");

/** Identifiers, amounts and dates (DOC-016), each validated (DOC-017) and with a confidence. */
export function extractFields(
  text: string,
  options: { dayFirst?: boolean; today?: string } = {},
): ExtractedField[] {
  const out: ExtractedField[] = [];
  const t = text;
  const gst = [...t.matchAll(/\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/g)];
  for (const m of gst.slice(0, 2)) {
    const c = checkGstin(m[0]);
    out.push({
      key: "gstin",
      value: c.gstin,
      confidence: c.valid ? 0.97 : 0.4,
      source: lineAt(t, m.index ?? 0),
      issues: c.issues,
    });
  }
  const pans = [...t.matchAll(/\b[A-Z]{5}\d{4}[A-Z]\b/g)].filter(
    (m) => !gst.some((g) => g[0].includes(m[0])),
  );
  for (const m of pans.slice(0, 1)) {
    const c = checkPan(m[0]);
    out.push({
      key: "pan",
      value: c.pan,
      confidence: c.valid ? 0.9 : 0.4,
      source: lineAt(t, m.index ?? 0),
      issues: c.issues,
    });
  }
  const num =
    /\b(?:invoice|bill|po|order|agreement|contract|notice|certificate|ref(?:erence)?|receipt)\s*(?:no\.?|number|#)\s*[:.-]?\s*([A-Z0-9][A-Z0-9/\-]{2,30})/i.exec(
      t,
    );
  if (num)
    out.push({
      key: "documentNumber",
      value: num[1]!,
      confidence: 0.85,
      source: lineAt(t, num.index),
      issues: [],
    });

  // The total: an amount on a line that says total, amount due or similar wins; else the largest.
  const amounts = [...t.matchAll(AMOUNT)].map((m) => ({
    value: plain(m[1]!),
    raw: m[0],
    index: m.index ?? 0,
    line: lineAt(t, m.index ?? 0),
  }));
  const totalLine = amounts.filter((a) =>
    /\b(grand total|total amount|amount due|total payable|net payable|total|loan amount|principal|contract value)\b/i.test(
      a.line,
    ),
  );
  const pickTotal = (totalLine.length ? totalLine : amounts).reduce<
    (typeof amounts)[number] | null
  >(
    (best, a) => (!best || Number(a.value) > Number(best.value) ? a : best), // not money (ranking only)
    null,
  );
  if (pickTotal) {
    out.push({
      key: "totalAmount",
      value: pickTotal.value,
      confidence: totalLine.length ? 0.88 : 0.6,
      source: pickTotal.line,
      issues: [],
    });
    out.push({
      key: "currency",
      value: currencyOf(pickTotal.raw),
      confidence: /₹|\$|€|£|rs\.?|inr|usd|eur|gbp/i.test(pickTotal.raw)
        ? 0.9
        : 0.6,
      source: pickTotal.line,
      issues: [],
    });
  }

  const dates = datesIn(t, options.dayFirst ?? true);
  const labelled = (re: RegExp) =>
    dates.find((d) => re.test(lineAt(t, d.index)));
  const docDate =
    labelled(/\b(invoice date|date of issue|dated|issue date|date)\b/i) ??
    dates[0];
  if (docDate)
    out.push({
      key: "documentDate",
      value: docDate.iso,
      confidence: labelled(/\b(invoice date|date of issue|dated|issue date)\b/i)
        ? 0.9
        : 0.65,
      source: lineAt(t, docDate.index),
      issues: [],
    });
  const due = labelled(/\b(due date|due on|payable by|pay by)\b/i);
  if (due)
    out.push({
      key: "dueDate",
      value: due.iso,
      confidence: 0.88,
      source: lineAt(t, due.index),
      issues: [],
    });
  const exp = expiryIn(t, options.dayFirst ?? true);
  if (exp)
    out.push({
      key: "expiryDate",
      value: exp.iso,
      confidence: exp.confidence,
      source: exp.source,
      issues: [],
    });

  // Validation across fields.
  const f = (k: FieldKey) => out.find((x) => x.key === k);
  const d = f("documentDate");
  const du = f("dueDate");
  if (d && du && du.value < d.value)
    du.issues.push("The due date is before the document date");
  if (d && options.today && d.value > options.today)
    d.issues.push("The document date is in the future");
  const total = f("totalAmount");
  if (total && Number(total.value) <= 0)
    total.issues.push("The total is not a positive amount"); // not money (sign check)
  for (const x of out)
    if (x.issues.length) x.confidence = Math.min(x.confidence, 0.5);
  return out;
}

/** When the document stops being in force (DOC-025), if it says. */
export function expiryIn(
  text: string,
  dayFirst = true,
): { iso: string; confidence: number; source: string } | null {
  const dates = datesIn(text, dayFirst);
  const strong =
    /\b(expires? on|expiry date|valid (?:until|till|up to|upto)|validity|shall remain in force until|terminates? on|end date|valid through)\b/i;
  const weak = /\b(until|till|ending)\b/i;
  const s = dates.find((d) => strong.test(lineAt(text, d.index)));
  if (s) return { iso: s.iso, confidence: 0.9, source: lineAt(text, s.index) };
  const w = dates.find((d) => weak.test(lineAt(text, d.index)));
  return w
    ? { iso: w.iso, confidence: 0.6, source: lineAt(text, w.index) }
    : null;
}

export type ExpiryState = "EXPIRED" | "EXPIRING" | "ACTIVE" | "NO_EXPIRY";
export function expiryState(
  expiresOn: string | null,
  today: string,
  warnDays = 30,
): { state: ExpiryState; daysLeft: number | null } {
  if (!expiresOn) return { state: "NO_EXPIRY", daysLeft: null };
  const days = Math.round(
    (Date.parse(`${expiresOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) /
      86_400_000,
  ); // not money
  return {
    state: days < 0 ? "EXPIRED" : days <= warnDays ? "EXPIRING" : "ACTIVE",
    daysLeft: days,
  };
}

/** Abbreviations whose full stop does not end a sentence (Rs. 500, Invoice No. 12, Pvt. Ltd.). */
const ABBREV =
  /\b(Rs|No|Nos|Pvt|Ltd|Co|Inc|Mr|Mrs|Ms|Dr|Sr|St|approx|viz|i\.e|e\.g)\./gi;
const sentences = (text: string) =>
  text
    .replace(/\r/g, "")
    .replace(ABBREV, "$1\u2024")
    .split(/(?<=[.;:])\s+|\n{1,}/)
    .map((s) =>
      s
        .replace(/\s+/g, " ")
        .replace(/\u2024/g, ".")
        .trim(),
    )
    .filter((s) => s.length > 15);

export type ClauseType =
  | "TERM"
  | "TERMINATION"
  | "RENEWAL"
  | "PAYMENT_TERMS"
  | "LATE_PAYMENT"
  | "LIABILITY"
  | "INDEMNITY"
  | "CONFIDENTIALITY"
  | "GOVERNING_LAW"
  | "NOTICE";
const CLAUSES: [ClauseType, RegExp][] = [
  ["TERMINATION", /\bterminat(e|ion|ed)\b/i],
  ["RENEWAL", /\b(renew(al|ed|s)?|auto-?renew)/i],
  [
    "PAYMENT_TERMS",
    /\b(payment terms|shall pay|payable within|net \d+|days of (the )?invoice|fees? (are|is|shall be) payable)\b/i,
  ],
  [
    "LATE_PAYMENT",
    /\b(late payment|interest at|overdue amounts?|penal interest)\b/i,
  ],
  [
    "LIABILITY",
    /\b(limitation of liability|liability .{0,40}(shall not|limited|exceed))\b/i,
  ],
  ["INDEMNITY", /\bindemnif(y|ies|ication)\b/i],
  ["CONFIDENTIALITY", /\bconfidential(ity)?\b/i],
  ["GOVERNING_LAW", /\b(governed by|governing law|jurisdiction of)\b/i],
  ["NOTICE", /\b(written notice|notice period|days'? notice)\b/i],
  [
    "TERM",
    /\b(term of (this|the) agreement|effective (date|from)|period of \d+ (months|years))\b/i,
  ],
];

/** Contract clauses (DOC-019): the sentences that set each kind of term. */
export function extractClauses(
  text: string,
): { type: ClauseType; text: string; confidence: number }[] {
  const out: { type: ClauseType; text: string; confidence: number }[] = [];
  for (const s of sentences(text)) {
    for (const [type, re] of CLAUSES) {
      if (!re.test(s) || out.some((o) => o.type === type && o.text === s))
        continue;
      const heading = new RegExp(
        `^\\d*\\.?\\s*${type.replace("_", " ")}`,
        "i",
      ).test(s);
      out.push({
        type,
        text: s.slice(0, 400),
        confidence: heading ? 0.92 : 0.75,
      });
    }
  }
  // Keep the first two of each kind: later ones usually repeat.
  return CLAUSES.flatMap(([t]) => out.filter((o) => o.type === t).slice(0, 2));
}

export interface DocumentObligation {
  description: string;
  amount: string | null;
  currency: string | null;
  dueDate: string | null;
  frequency: "ONCE" | "MONTHLY" | "QUARTERLY" | "YEARLY" | null;
  confidence: number;
}

/** Money the document commits someone to pay (DOC-024): amount, when and how often. */
export function extractObligations(
  text: string,
  dayFirst = true,
): DocumentObligation[] {
  const out: DocumentObligation[] = [];
  for (const s of sentences(text)) {
    if (
      !/\b(shall pay|will pay|agrees to pay|payable|repay|instal?ments?|emi|fee of|rent of|due)\b/i.test(
        s,
      )
    )
      continue;
    const a = [...s.matchAll(AMOUNT)][0];
    const d = datesIn(s, dayFirst)[0];
    if (!a && !d) continue;
    const frequency =
      /\b(per month|monthly|every month|each month|emi)\b/i.test(s)
        ? "MONTHLY"
        : /\b(quarterly|per quarter|every quarter)\b/i.test(s)
          ? "QUARTERLY"
          : /\b(annually|per annum|yearly|every year|each year)\b/i.test(s)
            ? "YEARLY"
            : a
              ? "ONCE"
              : null;
    out.push({
      description: s.slice(0, 300),
      amount: a ? plain(a[1]!) : null,
      currency: a ? currencyOf(a[0]) : null,
      dueDate: d?.iso ?? null,
      frequency,
      confidence: a && (d || frequency !== "ONCE") ? 0.85 : 0.6,
    });
  }
  return out.slice(0, 20);
}

const STOP = new Set(
  "the a an and or of to in on for by with is are be this that shall will may as at from any all such its it which".split(
    " ",
  ),
);
const words = (s: string) =>
  s
    .toLowerCase()
    .match(/[a-z0-9]+/g)
    ?.filter((w) => !STOP.has(w) && w.length > 1) ?? [];

/** The key sentences of a document (DOC-022): an extractive summary, never invented text. */
export function summariseDocument(text: string, max = 4): string[] {
  const ss = sentences(text).slice(0, 400);
  if (!ss.length) return [];
  const tf = new Map<string, number>();
  for (const s of ss)
    for (const w of new Set(words(s))) tf.set(w, (tf.get(w) ?? 0) + 1);
  const money =
    /(?:₹|rs\.?|inr|usd|\$|€|£)\s*\d|\b\d{1,2}[/.-]\d{1,2}[/.-]\d{4}\b|\b\d{4}-\d{2}-\d{2}\b/i;
  const scored = ss.map((s, i) => {
    const ws = words(s);
    const base =
      ws.reduce((n, w) => n + Math.log(1 + (tf.get(w) ?? 0)), 0) /
      Math.max(4, ws.length); // not money
    return {
      s,
      i,
      score: base + (money.test(s) ? 0.6 : 0) + (i < 3 ? 0.3 : 0),
    }; // not money
  });
  return scored
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, max)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.s.slice(0, 300));
}

/** Two versions line by line (DOC-023): what was removed and added, in order. */
export function compareVersions(
  before: string,
  after: string,
): {
  lines: { change: "SAME" | "ADDED" | "REMOVED"; text: string }[];
  added: number;
  removed: number;
} {
  const a = before
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 2000);
  const b = after
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 2000);
  const n = a.length;
  const m = b.length;
  const L: number[][] = Array.from({ length: n + 1 }, () =>
    new Array<number>(m + 1).fill(0),
  );
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      L[i]![j] =
        a[i] === b[j]
          ? L[i + 1]![j + 1]! + 1
          : Math.max(L[i + 1]![j]!, L[i]![j + 1]!);
  const lines: { change: "SAME" | "ADDED" | "REMOVED"; text: string }[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      lines.push({ change: "SAME", text: a[i]! });
      i++;
      j++;
    } else if (L[i + 1]![j]! >= L[i]![j + 1]!)
      lines.push({ change: "REMOVED", text: a[i++]! });
    else lines.push({ change: "ADDED", text: b[j++]! });
  }
  while (i < n) lines.push({ change: "REMOVED", text: a[i++]! });
  while (j < m) lines.push({ change: "ADDED", text: b[j++]! });
  return {
    lines,
    added: lines.filter((l) => l.change === "ADDED").length,
    removed: lines.filter((l) => l.change === "REMOVED").length,
  };
}

/** Financial words that mean the same thing, so a search finds either (DOC-021). */
const SYNONYMS: string[][] = [
  ["invoice", "bill"],
  ["vendor", "supplier"],
  ["customer", "client", "buyer"],
  ["contract", "agreement"],
  ["loan", "borrowing", "facility", "credit"],
  ["salary", "payroll", "wages", "payslip"],
  ["tax", "gst", "vat", "tds"],
  ["expiry", "expires", "expiration", "validity", "valid"],
  ["terminate", "termination", "cancel", "cancellation"],
  ["payment", "remittance", "pay", "paid"],
  ["notice", "intimation", "demand"],
  ["certificate", "licence", "license", "registration"],
];

/** Documents ranked for a query: term weight by rarity, synonyms counted at half, title matches doubled. */
export function searchDocuments<
  T extends { id: string; title: string; text: string },
>(
  query: string,
  docs: readonly T[],
): { doc: T; score: number; snippet: string }[] {
  const q = words(query);
  if (!q.length) return [];
  const expand = (w: string) => {
    const g = SYNONYMS.find((s) => s.includes(w));
    return [
      { w, weight: 1 },
      ...(g ?? []).filter((x) => x !== w).map((x) => ({ w: x, weight: 0.5 })),
    ];
  };
  const terms = q.flatMap(expand);
  const toks = docs.map((d) => ({
    d,
    body: words(d.text),
    title: words(d.title),
  }));
  const df = (w: string) =>
    toks.filter((t) => t.body.includes(w) || t.title.includes(w)).length;
  const N = docs.length;
  const out = toks
    .map(({ d, body, title }) => {
      let score = 0;
      for (const { w, weight } of terms) {
        const f =
          body.filter((x) => x === w).length +
          title.filter((x) => x === w).length * 2;
        if (!f) continue;
        const idf = Math.log(1 + (N - df(w) + 0.5) / (df(w) + 0.5)); // not money
        score += weight * idf * ((f * 2.2) / (f + 1.2)); // not money
      }
      const lower = d.text.toLowerCase();
      const at =
        terms
          .map((t) => lower.indexOf(t.w))
          .filter((x) => x >= 0)
          .sort((a, b) => a - b)[0] ?? 0;
      const snippet = d.text
        .slice(Math.max(0, at - 60), at + 140)
        .replace(/\s+/g, " ")
        .trim();
      return { doc: d, score: Math.round(score * 1000) / 1000, snippet }; // not money
    })
    .filter((r) => r.score > 0);
  return out.sort(
    (a, b) => b.score - a.score || a.doc.title.localeCompare(b.doc.title),
  );
}

export type FieldStatus = "SUGGESTED" | "CONFIRMED" | "CORRECTED" | "REJECTED";
export interface StoredField {
  key: FieldKey;
  value: string;
  confidence: number;
  source: string;
  issues: string[];
  status: FieldStatus;
}

/**
 * A new reading merged into what is stored (DOC-026/027): values a person confirmed or corrected
 * are never replaced. A different new reading of such a value is kept beside it as a conflict for
 * a person to settle. Suggestions are replaced by the new reading; a value at or above the review
 * threshold with no issues is still a suggestion until confirmed, but needs no review.
 */
export function mergeExtraction(
  stored: readonly StoredField[],
  fresh: readonly ExtractedField[],
): {
  fields: StoredField[];
  conflicts: { key: FieldKey; kept: string; read: string; source: string }[];
} {
  const fields: StoredField[] = [];
  const conflicts: {
    key: FieldKey;
    kept: string;
    read: string;
    source: string;
  }[] = [];
  const keys = [
    ...new Set([...stored.map((s) => s.key), ...fresh.map((f) => f.key)]),
  ];
  for (const key of keys) {
    const old = stored.find((s) => s.key === key);
    const neu = fresh.find((f) => f.key === key);
    if (old && (old.status === "CONFIRMED" || old.status === "CORRECTED")) {
      fields.push(old);
      if (neu && neu.value !== old.value)
        conflicts.push({
          key,
          kept: old.value,
          read: neu.value,
          source: neu.source,
        });
    } else if (neu) fields.push({ ...neu, status: "SUGGESTED" });
    else if (old && old.status === "REJECTED") fields.push(old);
  }
  return { fields, conflicts };
}

export const needsReview = (
  f: Pick<StoredField, "confidence" | "issues" | "status">,
) =>
  f.status === "SUGGESTED" &&
  (f.confidence < REVIEW_THRESHOLD || f.issues.length > 0);
