import { inflateRawSync } from "node:zlib";

/**
 * Reads the first worksheet of an Excel workbook (.xlsx) as rows of cell text (MIGR-005). An .xlsx
 * file is a zip of XML parts; this reads the zip directory, inflates the workbook, shared strings
 * and first sheet, and returns each cell's shown text. Dates stay as Excel serial numbers, which
 * the migration reader turns into dates. Formulas give their last calculated value.
 */
const MAX_PART = 40 * 1024 * 1024;

export function isXlsx(bytes: Buffer): boolean {
  return bytes.length > 4 && bytes.readUInt32LE(0) === 0x04034b50;
}

function zipEntries(bytes: Buffer): Map<string, Buffer> {
  let eocd = -1;
  for (
    let i = bytes.length - 22;
    i >= Math.max(0, bytes.length - 65_557);
    i -= 1
  ) {
    if (bytes.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("not a zip file");
  const count = bytes.readUInt16LE(eocd + 10);
  let p = bytes.readUInt32LE(eocd + 16);
  const out = new Map<string, Buffer>();
  for (let n = 0; n < count; n += 1) {
    if (bytes.readUInt32LE(p) !== 0x02014b50)
      throw new Error("broken zip directory");
    const method = bytes.readUInt16LE(p + 10);
    const size = bytes.readUInt32LE(p + 20);
    const nameLen = bytes.readUInt16LE(p + 28);
    const extraLen = bytes.readUInt16LE(p + 30);
    const commentLen = bytes.readUInt16LE(p + 32);
    const local = bytes.readUInt32LE(p + 42);
    const name = bytes.toString("utf8", p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extraLen + commentLen;
    if (
      !/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(
        name,
      )
    )
      continue;
    if (bytes.readUInt32LE(local) !== 0x04034b50)
      throw new Error("broken zip entry");
    const start =
      local +
      30 +
      bytes.readUInt16LE(local + 26) +
      bytes.readUInt16LE(local + 28);
    const data = bytes.subarray(start, start + size);
    const body =
      method === 0
        ? data
        : method === 8
          ? inflateRawSync(data, { maxOutputLength: MAX_PART })
          : null;
    if (!body) throw new Error("unsupported zip compression");
    out.set(name, body);
  }
  return out;
}

const decode = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) =>
      String.fromCodePoint(parseInt(h, 16)),
    )
    .replace(/&amp;/g, "&");
/** Excel's widest sheet has 16,384 columns; anything further right is not a real cell. */
const MAX_COLUMNS = 16384;

type XmlElement = { attrs: string; inner: string };

/**
 * Every `<tag ...>inner</tag>` or `<tag .../>` in order. Scans with indexOf only, so the work is
 * linear in the length of the XML however it was written (no backtracking regular expressions on
 * uploaded content).
 */
function elements(xml: string, tag: string): XmlElement[] {
  const found: XmlElement[] = [];
  const open = `<${tag}`;
  const close = `</${tag}>`;
  let at = 0;
  while (at < xml.length) {
    const start = xml.indexOf(open, at);
    if (start < 0) break;
    const next = xml.charAt(start + open.length);
    if (
      next !== ">" &&
      next !== "/" &&
      next !== " " &&
      next !== "\t" &&
      next !== "\n" &&
      next !== "\r"
    ) {
      at = start + open.length;
      continue;
    }
    const end = xml.indexOf(">", start + open.length);
    if (end < 0) break;
    if (xml.charAt(end - 1) === "/") {
      found.push({ attrs: xml.slice(start + open.length, end - 1), inner: "" });
      at = end + 1;
      continue;
    }
    const finish = xml.indexOf(close, end + 1);
    if (finish < 0) break;
    found.push({
      attrs: xml.slice(start + open.length, end),
      inner: xml.slice(end + 1, finish),
    });
    at = finish + close.length;
  }
  return found;
}

/** The value of `name="..."` in a start tag's attributes. */
function attr(attrs: string, name: string): string | undefined {
  const key = `${name}="`;
  let at = 0;
  while (at < attrs.length) {
    const i = attrs.indexOf(key, at);
    if (i < 0) return undefined;
    const before = i === 0 ? " " : attrs.charAt(i - 1);
    if (
      before === " " ||
      before === "\t" ||
      before === "\n" ||
      before === "\r"
    ) {
      const end = attrs.indexOf('"', i + key.length);
      return end < 0 ? undefined : attrs.slice(i + key.length, end);
    }
    at = i + key.length;
  }
  return undefined;
}

const texts = (xml: string) =>
  elements(xml, "t")
    .map((t) => decode(t.inner))
    .join("");

/** Zero-based column of a cell reference such as "C12", or -1 when it is not one. */
const column = (ref: string): number => {
  let n = 0;
  let letters = 0;
  for (const ch of ref) {
    const code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) {
      if (letters > 3) return -1;
      n = n * 26 + (code - 64); // not money
      letters += 1;
    } else if (code < 48 || code > 57 || letters === 0) {
      return -1;
    }
  }
  return letters === 0 ? -1 : n - 1;
};

export function readXlsx(bytes: Buffer): string[][] {
  const parts = zipEntries(bytes);
  const workbook = parts.get("xl/workbook.xml")?.toString("utf8");
  if (!workbook) throw new Error("no workbook in the file");
  const firstSheet = elements(workbook, "sheet")
    .map((e) => attr(e.attrs, "r:id"))
    .find((id) => id !== undefined);
  const rels = parts.get("xl/_rels/workbook.xml.rels")?.toString("utf8") ?? "";
  const target = firstSheet
    ? elements(rels, "Relationship")
        .filter((e) => attr(e.attrs, "Id") === firstSheet)
        .map((e) => attr(e.attrs, "Target"))
        .find((t) => t !== undefined)
    : undefined;
  const sheetPath = target
    ? `xl/${target.replace(/^\/?xl\//, "").replace(/^\//, "")}`
    : [...parts.keys()].find((k) => k.startsWith("xl/worksheets/"));
  const sheet = sheetPath ? parts.get(sheetPath)?.toString("utf8") : undefined;
  if (!sheet) throw new Error("no worksheet in the file");
  const shared = elements(
    parts.get("xl/sharedStrings.xml")?.toString("utf8") ?? "",
    "si",
  ).map((si) => texts(si.inner));
  const rows: string[][] = [];
  for (const r of elements(sheet, "row")) {
    const byColumn = new Map<number, string>();
    let nextColumn = 0;
    for (const c of elements(r.inner, "c")) {
      const ref = attr(c.attrs, "r");
      const type = attr(c.attrs, "t");
      const v = elements(c.inner, "v")[0]?.inner;
      const value =
        type === "s"
          ? (shared[Number(v)] ?? "")
          : type === "inlineStr"
            ? texts(c.inner)
            : type === "b"
              ? v === "1"
                ? "TRUE"
                : "FALSE"
              : decode(v ?? "");
      const fromRef = ref === undefined ? -1 : column(ref);
      const at = fromRef >= 0 ? fromRef : nextColumn;
      if (at >= MAX_COLUMNS) continue;
      byColumn.set(at, value);
      nextColumn = at + 1;
    }
    const width = byColumn.size === 0 ? 0 : Math.max(...byColumn.keys()) + 1;
    rows.push(Array.from({ length: width }, (_, i) => byColumn.get(i) ?? ""));
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}
