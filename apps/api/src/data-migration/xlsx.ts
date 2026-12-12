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
const texts = (xml: string) =>
  [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)]
    .map((m) => decode(m[1]!))
    .join("");
const column = (ref: string) => {
  let n = 0;
  for (const ch of ref.replace(/\d+$/, ""))
    n = n * 26 + (ch.charCodeAt(0) - 64); // not money
  return n - 1;
};

export function readXlsx(bytes: Buffer): string[][] {
  const parts = zipEntries(bytes);
  const workbook = parts.get("xl/workbook.xml")?.toString("utf8");
  if (!workbook) throw new Error("no workbook in the file");
  const firstSheet = /<sheet\b[^>]*\br:id="([^"]+)"/.exec(workbook)?.[1];
  const rels = parts.get("xl/_rels/workbook.xml.rels")?.toString("utf8") ?? "";
  const target = firstSheet
    ? (new RegExp(
        `<Relationship\\b[^>]*Id="${firstSheet}"[^>]*Target="([^"]+)"`,
      ).exec(rels)?.[1] ??
      new RegExp(
        `<Relationship\\b[^>]*Target="([^"]+)"[^>]*Id="${firstSheet}"`,
      ).exec(rels)?.[1])
    : undefined;
  const sheetPath = target
    ? `xl/${target.replace(/^\/?xl\//, "").replace(/^\//, "")}`
    : [...parts.keys()].find((k) => k.startsWith("xl/worksheets/"));
  const sheet = sheetPath ? parts.get(sheetPath)?.toString("utf8") : undefined;
  if (!sheet) throw new Error("no worksheet in the file");
  const shared = [
    ...(parts.get("xl/sharedStrings.xml")?.toString("utf8") ?? "").matchAll(
      /<si>([\s\S]*?)<\/si>/g,
    ),
  ].map((m) => texts(m[1]!));
  const rows: string[][] = [];
  for (const r of sheet.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells: string[] = [];
    for (const c of r[1]!.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1]!;
      const inner = c[2] ?? "";
      const ref = /\br="([A-Z]+\d+)"/.exec(attrs)?.[1];
      const type = /\bt="([^"]+)"/.exec(attrs)?.[1];
      const v = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1];
      const value =
        type === "s"
          ? (shared[Number(v)] ?? "")
          : type === "inlineStr"
            ? texts(inner)
            : type === "b"
              ? v === "1"
                ? "TRUE"
                : "FALSE"
              : decode(v ?? "");
      const at = ref ? column(ref) : cells.length;
      while (cells.length < at) cells.push("");
      cells[at] = value;
    }
    rows.push(cells);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}
