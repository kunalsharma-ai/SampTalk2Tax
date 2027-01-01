/**
 * Tally-compatible imports (INTG-015): read the XML that Tally exports (Gateway of Tally, Export,
 * XML format) into the same rows a spreadsheet export gives, so a data migration can take it
 * directly. Ledger masters give a trial balance from their opening or closing balances; vouchers
 * give journal lines. Tally writes debits as negative amounts and credits as positive ones.
 *
 * The reader is a small linear scanner (no regular expressions run over the file), so a large or
 * hostile file cannot make it backtrack.
 */
import type { MigrationFileKind } from "./migration";
import { D } from "./money";

export const TALLY_XML_MAX_BYTES = 20 * 1024 * 1024;
const MAX_NODES = 400_000;
const MAX_DEPTH = 64;

export interface XmlNode {
  name: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  text: string;
}

export interface TallyXmlRead {
  grid: string[][];
  /** Ledgers or vouchers read. */
  read: number;
  /** What was left out, in words (cancelled or optional vouchers, ledgers with no balance). */
  skipped: string[];
}

export class TallyXmlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TallyXmlError";
  }
}

/** Whether the text is a Tally XML export. */
export function isTallyXml(text: string): boolean {
  const head = text.slice(0, 4096).toUpperCase();
  return (
    head.includes("<ENVELOPE") &&
    (head.includes("<TALLYMESSAGE") ||
      head.includes("<BODY") ||
      head.includes("<HEADER"))
  );
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};
function decode(s: string): string {
  if (!s.includes("&")) return s;
  let out = "";
  let i = 0;
  while (i < s.length) {
    const amp = s.indexOf("&", i);
    if (amp < 0) break;
    const semi = s.indexOf(";", amp);
    out += s.slice(i, amp);
    if (semi < 0 || semi - amp > 10) {
      out += "&";
      i = amp + 1;
      continue;
    }
    const name = s.slice(amp + 1, semi);
    let ch: string | undefined = ENTITIES[name];
    if (ch === undefined && name.startsWith("#")) {
      const code =
        name[1] === "x" || name[1] === "X"
          ? parseInt(name.slice(2), 16)
          : parseInt(name.slice(1), 10);
      // Tally writes control characters such as &#4; in some fields: drop them.
      ch =
        Number.isFinite(code) && code >= 32 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : "";
    }
    if (ch === undefined) {
      out += s.slice(amp, semi + 1);
    } else out += ch;
    i = semi + 1;
  }
  return out + s.slice(i);
}

const isSpace = (c: string) =>
  c === " " || c === "\n" || c === "\r" || c === "\t";

function parseAttrs(s: string): Record<string, string> {
  // A Map, not an object: attribute names come from the file.
  const attrs = new Map<string, string>();
  let i = 0;
  while (i < s.length) {
    while (i < s.length && isSpace(s[i]!)) i++;
    const eq = s.indexOf("=", i);
    if (eq < 0) break;
    const key = s.slice(i, eq).trim().toUpperCase();
    let j = eq + 1;
    while (j < s.length && isSpace(s[j]!)) j++;
    const q = s[j];
    if (q !== '"' && q !== "'") break;
    const end = s.indexOf(q, j + 1);
    if (end < 0) break;
    if (key) attrs.set(key, decode(s.slice(j + 1, end)));
    i = end + 1;
  }
  return Object.fromEntries(attrs);
}

/** Parse XML into a tree. Element names are upper-cased, as Tally writes them. */
export function parseXml(text: string): XmlNode {
  if (text.length > TALLY_XML_MAX_BYTES)
    throw new TallyXmlError("The file is larger than 20 MB");
  const root: XmlNode = { name: "#root", attrs: {}, children: [], text: "" };
  const stack: XmlNode[] = [root];
  let nodes = 0;
  let i = 0;
  while (i < text.length) {
    const lt = text.indexOf("<", i);
    const top = stack[stack.length - 1]!;
    if (lt < 0) {
      top.text += decode(text.slice(i));
      break;
    }
    if (lt > i) top.text += decode(text.slice(i, lt));
    if (text.startsWith("<!--", lt)) {
      const end = text.indexOf("-->", lt + 4);
      if (end < 0) throw new TallyXmlError("A comment is not closed");
      i = end + 3;
      continue;
    }
    if (text.startsWith("<![CDATA[", lt)) {
      const end = text.indexOf("]]>", lt + 9);
      if (end < 0) throw new TallyXmlError("A CDATA section is not closed");
      top.text += text.slice(lt + 9, end);
      i = end + 3;
      continue;
    }
    if (text.startsWith("<?", lt) || text.startsWith("<!", lt)) {
      const end = text.indexOf(">", lt + 2);
      if (end < 0) throw new TallyXmlError("A declaration is not closed");
      i = end + 1;
      continue;
    }
    const gt = text.indexOf(">", lt + 1);
    if (gt < 0) throw new TallyXmlError("A tag is not closed");
    const inner = text.slice(lt + 1, gt);
    i = gt + 1;
    if (inner.startsWith("/")) {
      const name = inner.slice(1).trim().toUpperCase();
      // Close back to the matching element; a stray closing tag is ignored.
      const at = stack.map((n) => n.name).lastIndexOf(name);
      if (at > 0) stack.length = at;
      continue;
    }
    const selfClosing = inner.endsWith("/");
    const body = selfClosing ? inner.slice(0, -1) : inner;
    let k = 0;
    while (k < body.length && !isSpace(body[k]!)) k++;
    const name = body.slice(0, k).toUpperCase();
    if (!name) throw new TallyXmlError("A tag has no name");
    if (++nodes > MAX_NODES)
      throw new TallyXmlError(`The file has more than ${MAX_NODES} elements`);
    const node: XmlNode = {
      name,
      attrs: parseAttrs(body.slice(k)),
      children: [],
      text: "",
    };
    top.children.push(node);
    if (!selfClosing) {
      if (stack.length > MAX_DEPTH)
        throw new TallyXmlError("The file nests elements too deeply");
      stack.push(node);
    }
  }
  return root;
}

function* walk(node: XmlNode, name: string): Generator<XmlNode> {
  // Iterative, so deep files cannot overflow the call stack.
  const todo: XmlNode[] = [node];
  while (todo.length) {
    const n = todo.pop()!;
    if (n.name === name) {
      yield n;
      continue; // a ledger or voucher never holds another
    }
    for (let c = n.children.length - 1; c >= 0; c--) todo.push(n.children[c]!);
  }
}
const child = (n: XmlNode, name: string) =>
  n.children.find((c) => c.name === name);
const textOf = (n: XmlNode, name: string) =>
  (child(n, name)?.text ?? "").trim();
const yes = (n: XmlNode, name: string) =>
  textOf(n, name).toLowerCase() === "yes";

/** Tally's amount as written: a signed figure, sometimes with a currency or rate before it ("₹ -1,000.00", "-100.00 USD @ ₹ 83/USD = -8300.00"). Debit negative. */
export function tallyAmount(raw: string): InstanceType<typeof D> | null {
  let s = raw.trim();
  if (!s) return null;
  const eq = s.lastIndexOf("=");
  if (eq >= 0) s = s.slice(eq + 1);
  let out = "";
  for (const c of s)
    if ((c >= "0" && c <= "9") || c === "." || c === "-") out += c;
  if (!out || out === "-" || out === ".") return null;
  try {
    return new D(out);
  } catch {
    return null;
  }
}

function ledgerName(n: XmlNode): string {
  const name = n.attrs.NAME?.trim();
  if (name) return name;
  const direct = textOf(n, "NAME");
  if (direct) return direct;
  const lang = child(n, "LANGUAGENAME.LIST");
  const list = lang && child(lang, "NAME.LIST");
  return list ? textOf(list, "NAME") : "";
}

/** Tally's YYYYMMDD date as YYYY-MM-DD, or '' when it is not one. */
function tallyDate(raw: string): string {
  const s = raw.trim();
  if (s.length !== 8) return "";
  for (const c of s) if (c < "0" || c > "9") return "";
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
}

const money = (d: InstanceType<typeof D>) => d.abs().toFixed(2);

/** Rows for a data migration from a Tally XML export: a trial balance from ledgers, or journal lines from vouchers. */
export function tallyXmlGrid(
  text: string,
  kind: MigrationFileKind,
): TallyXmlRead {
  const tree = parseXml(text);
  const skipped: string[] = [];
  if (kind === "TRANSACTIONS") {
    const grid: string[][] = [
      [
        "Date",
        "Vch No.",
        "Particulars",
        "Debit Amount",
        "Credit Amount",
        "Narration",
      ],
    ];
    let read = 0;
    let index = 0;
    for (const v of walk(tree, "VOUCHER")) {
      index++;
      const type =
        v.attrs.VCHTYPE?.trim() || textOf(v, "VOUCHERTYPENAME") || "Voucher";
      const number = textOf(v, "VOUCHERNUMBER");
      const label = `${type}${number ? ` ${number}` : ""}`;
      if (v.attrs.ACTION?.toLowerCase() === "delete" || yes(v, "ISDELETED")) {
        skipped.push(`${label}: deleted in Tally`);
        continue;
      }
      if (yes(v, "ISCANCELLED")) {
        skipped.push(`${label}: cancelled`);
        continue;
      }
      if (yes(v, "ISOPTIONAL")) {
        skipped.push(`${label}: optional voucher, not in the books`);
        continue;
      }
      const date = tallyDate(textOf(v, "DATE"));
      const entry = number ? label : `${type} ${date || "undated"} #${index}`;
      const narration = textOf(v, "NARRATION");
      const lines: string[][] = [];
      const take = (e: XmlNode) => {
        const name = textOf(e, "LEDGERNAME");
        const amount = tallyAmount(textOf(e, "AMOUNT"));
        if (!name || !amount || amount.isZero()) return;
        lines.push([
          date,
          entry,
          name,
          amount.isNegative() ? money(amount) : "",
          amount.isNegative() ? "" : money(amount),
          narration,
        ]);
      };
      for (const c of v.children) {
        if (
          c.name === "ALLLEDGERENTRIES.LIST" ||
          c.name === "LEDGERENTRIES.LIST"
        )
          take(c);
        if (
          c.name === "ALLINVENTORYENTRIES.LIST" ||
          c.name === "INVENTORYENTRIES.LIST"
        )
          for (const a of c.children)
            if (a.name === "ACCOUNTINGALLOCATIONS.LIST") take(a);
      }
      if (!lines.length) {
        skipped.push(`${label}: no ledger amounts`);
        continue;
      }
      grid.push(...lines);
      read++;
    }
    if (!read && !skipped.length)
      throw new TallyXmlError(
        "The file has no vouchers. Export the Day Book (or vouchers) as XML from Tally.",
      );
    return { grid, read, skipped };
  }
  const field = kind === "CLOSING" ? "CLOSINGBALANCE" : "OPENINGBALANCE";
  const grid: string[][] = [["Particulars", "Debit", "Credit"]];
  let read = 0;
  let seen = 0;
  for (const l of walk(tree, "LEDGER")) {
    seen++;
    const name = ledgerName(l);
    if (!name) {
      skipped.push(`Ledger ${seen}: no name`);
      continue;
    }
    const amount = tallyAmount(textOf(l, field));
    if (!amount || amount.isZero()) continue;
    grid.push([
      name,
      amount.isNegative() ? money(amount) : "",
      amount.isNegative() ? "" : money(amount),
    ]);
    read++;
  }
  if (!seen)
    throw new TallyXmlError(
      "The file has no ledgers. Export the ledger masters (List of Accounts) as XML from Tally.",
    );
  if (seen > read)
    skipped.push(
      `${seen - read} ledger${seen - read === 1 ? "" : "s"} with no ${kind === "CLOSING" ? "closing" : "opening"} balance`,
    );
  return { grid, read, skipped };
}
