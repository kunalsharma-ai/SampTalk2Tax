import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { readXlsx } from "../src/data-migration/xlsx";

/**
 * The built-in .xlsx reader on its own: shared strings, inline strings, booleans, empty and
 * skipped cells, the sheet found through the workbook relationships, and uploads written to make
 * a backtracking parser slow.
 */
function zip(files: [string, string][]): Buffer {
  const locals: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of files) {
    const data = Buffer.from(text);
    const n = Buffer.from(name);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0);
    h.writeUInt16LE(20, 4);
    h.writeUInt32LE(crc32(data), 14);
    h.writeUInt32LE(data.length, 18);
    h.writeUInt32LE(data.length, 22);
    h.writeUInt16LE(n.length, 26);
    locals.push(h, n, data);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt32LE(crc32(data), 16);
    c.writeUInt32LE(data.length, 20);
    c.writeUInt32LE(data.length, 24);
    c.writeUInt16LE(n.length, 28);
    c.writeUInt32LE(offset, 42);
    central.push(c, n);
    offset += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, dir, end]);
}

function book(sheet: string, shared = ""): Buffer {
  return zip([
    [
      "xl/workbook.xml",
      '<workbook xmlns:r="r"><sheets><sheet name="Data" sheetId="1" r:id="rId7"/></sheets></workbook>',
    ],
    [
      "xl/_rels/workbook.xml.rels",
      '<Relationships><Relationship Target="worksheets/other.xml" Id="rId2"/><Relationship Target="worksheets/data.xml" Type="ws" Id="rId7"/></Relationships>',
    ],
    [
      "xl/worksheets/other.xml",
      '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>wrong sheet</t></is></c></row></sheetData></worksheet>',
    ],
    ["xl/worksheets/data.xml", sheet],
    ["xl/sharedStrings.xml", shared],
  ]);
}

describe("readXlsx", () => {
  it("reads shared and inline strings, numbers, booleans and gaps from the related sheet", () => {
    const shared =
      '<sst><si><t>Account</t></si><si><r><t>Sales </t></r><r><t xml:space="preserve">&amp; services</t></r></si></sst>';
    const sheet =
      "<worksheet><sheetData>" +
      '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>Amount</t></is></c></row>' +
      '<row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2"/><c r="C2"><v>1250.50</v></c><c r="D2" t="b"><v>1</v></c></row>' +
      '<row r="3"><c r="A3"/></row>' +
      '<row r="4"><c t="inlineStr"><is><t>no ref</t></is></c><c><v>7</v></c></row>' +
      "</sheetData></worksheet>";
    expect(readXlsx(book(sheet, shared))).toEqual([
      ["Account", "", "Amount"],
      ["Sales & services", "", "1250.50", "TRUE"],
      ["no ref", "7"],
    ]);
  });

  it("ignores cells past Excel's last column", () => {
    const sheet =
      '<worksheet><sheetData><row r="1"><c r="A1"><v>1</v></c><c r="ZZZZ1"><v>2</v></c><c r="XFE1"><v>3</v></c></row></sheetData></worksheet>';
    expect(readXlsx(book(sheet))).toEqual([["1"]]);
  });

  it("reads uploads written to slow a backtracking parser in linear time", () => {
    const evil = [
      "<t ".repeat(50_000),
      "<t>a".repeat(50_000),
      "<si>a".repeat(50_000),
      "<v>a".repeat(50_000),
      "0".repeat(100_000),
    ].join("");
    const sheet = `<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is>${evil}</is></c><c r="${"A".repeat(20)}${"0".repeat(50_000)}"><v>x</v></c></row></sheetData></worksheet>`;
    const started = Date.now();
    readXlsx(book(sheet, `<sst>${"<si>a".repeat(50_000)}</sst>`));
    expect(Date.now() - started).toBeLessThan(2000);
  });
});
