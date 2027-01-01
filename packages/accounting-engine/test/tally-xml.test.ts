import { describe, expect, it } from "vitest";
import { readMigrationFile } from "../src/migration";
import {
  isTallyXml,
  parseXml,
  tallyAmount,
  tallyXmlGrid,
  TallyXmlError,
} from "../src/tally-xml";

const envelope = (body: string) => `<?xml version="1.0"?>
<ENVELOPE>
 <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>
 <BODY><IMPORTDATA><REQUESTDATA>
${body}
 </REQUESTDATA></IMPORTDATA></BODY>
</ENVELOPE>`;

const ledgers = envelope(`
  <TALLYMESSAGE xmlns:UDF="TallyUDF">
   <LEDGER NAME="Cash" RESERVEDNAME=""><PARENT>Cash-in-Hand</PARENT><OPENINGBALANCE>-25000.00</OPENINGBALANCE><CLOSINGBALANCE>-31000.00</CLOSINGBALANCE></LEDGER>
  </TALLYMESSAGE>
  <TALLYMESSAGE>
   <LEDGER NAME="" ><LANGUAGENAME.LIST><NAME.LIST TYPE="String"><NAME>Sharma &amp; Sons</NAME><NAME>Alias</NAME></NAME.LIST></LANGUAGENAME.LIST><OPENINGBALANCE>-5,000.00</OPENINGBALANCE></LEDGER>
  </TALLYMESSAGE>
  <TALLYMESSAGE><LEDGER NAME="Capital Account"><OPENINGBALANCE>30000.00</OPENINGBALANCE><CLOSINGBALANCE>30000</CLOSINGBALANCE></LEDGER></TALLYMESSAGE>
  <TALLYMESSAGE><LEDGER NAME="Sales"><OPENINGBALANCE></OPENINGBALANCE><CLOSINGBALANCE>6000.00</CLOSINGBALANCE></LEDGER></TALLYMESSAGE>
  <!-- a comment with <LEDGER> inside -->
`);

const vouchers = envelope(`
  <TALLYMESSAGE>
   <VOUCHER VCHTYPE="Sales" ACTION="Create">
    <DATE>20260415</DATE><VOUCHERTYPENAME>Sales</VOUCHERTYPENAME><VOUCHERNUMBER>1</VOUCHERNUMBER>
    <NARRATION>Goods sold &#4;to Sharma</NARRATION>
    <ALLLEDGERENTRIES.LIST><LEDGERNAME>Sharma &amp; Sons</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-11800.00</AMOUNT></ALLLEDGERENTRIES.LIST>
    <ALLLEDGERENTRIES.LIST><LEDGERNAME>Output IGST</LEDGERNAME><AMOUNT>1800.00</AMOUNT></ALLLEDGERENTRIES.LIST>
    <ALLINVENTORYENTRIES.LIST><STOCKITEMNAME>Widget</STOCKITEMNAME>
     <ACCOUNTINGALLOCATIONS.LIST><LEDGERNAME>Sales</LEDGERNAME><AMOUNT>10000.00</AMOUNT></ACCOUNTINGALLOCATIONS.LIST>
    </ALLINVENTORYENTRIES.LIST>
   </VOUCHER>
  </TALLYMESSAGE>
  <TALLYMESSAGE>
   <VOUCHER VCHTYPE="Receipt"><DATE>20260420</DATE><VOUCHERNUMBER>1</VOUCHERNUMBER>
    <LEDGERENTRIES.LIST><LEDGERNAME>Cash</LEDGERNAME><AMOUNT>-6000.00</AMOUNT></LEDGERENTRIES.LIST>
    <LEDGERENTRIES.LIST><LEDGERNAME>Sharma &amp; Sons</LEDGERNAME><AMOUNT>6000.00</AMOUNT></LEDGERENTRIES.LIST>
   </VOUCHER>
  </TALLYMESSAGE>
  <TALLYMESSAGE><VOUCHER VCHTYPE="Payment"><DATE>20260421</DATE><VOUCHERNUMBER>2</VOUCHERNUMBER><ISCANCELLED>Yes</ISCANCELLED></VOUCHER></TALLYMESSAGE>
  <TALLYMESSAGE><VOUCHER VCHTYPE="Memorandum"><DATE>20260422</DATE><VOUCHERNUMBER>3</VOUCHERNUMBER><ISOPTIONAL>Yes</ISOPTIONAL></VOUCHER></TALLYMESSAGE>
  <TALLYMESSAGE><VOUCHER VCHTYPE="Journal"><DATE>20260423</DATE>
    <ALLLEDGERENTRIES.LIST><LEDGERNAME>Rent</LEDGERNAME><AMOUNT>-100.00 USD @ &#8377; 83/USD = -8300.00</AMOUNT></ALLLEDGERENTRIES.LIST>
    <ALLLEDGERENTRIES.LIST><LEDGERNAME>Cash</LEDGERNAME><AMOUNT>8300.00</AMOUNT></ALLLEDGERENTRIES.LIST>
  </VOUCHER></TALLYMESSAGE>
`);

describe("Tally XML", () => {
  it("recognises a Tally export", () => {
    expect(isTallyXml(ledgers)).toBe(true);
    expect(isTallyXml("Date,Account\n")).toBe(false);
  });

  it("reads amounts as Tally writes them, debits negative", () => {
    expect(tallyAmount("-1,000.50")?.toFixed(2)).toBe("-1000.50");
    expect(tallyAmount("₹ 250")?.toFixed(2)).toBe("250.00");
    expect(tallyAmount("-100.00 USD @ ₹ 83/USD = -8300.00")?.toFixed(2)).toBe(
      "-8300.00",
    );
    expect(tallyAmount("")).toBeNull();
    expect(tallyAmount("-")).toBeNull();
  });

  it("turns ledger masters into an opening or closing trial balance", () => {
    const opening = tallyXmlGrid(ledgers, "OPENING");
    expect(opening.grid).toEqual([
      ["Particulars", "Debit", "Credit"],
      ["Cash", "25000.00", ""],
      ["Sharma & Sons", "5000.00", ""],
      ["Capital Account", "", "30000.00"],
    ]);
    expect(opening.read).toBe(3);
    expect(opening.skipped).toEqual(["1 ledger with no opening balance"]);
    const closing = tallyXmlGrid(ledgers, "CLOSING");
    expect(closing.grid.slice(1)).toEqual([
      ["Cash", "31000.00", ""],
      ["Capital Account", "", "30000.00"],
      ["Sales", "", "6000.00"],
    ]);
    // The rows read as a Tally trial balance.
    const read = readMigrationFile("TALLY", "OPENING", opening.grid);
    expect(read.issues).toEqual([]);
    expect(read.lines.map((l) => [l.account, l.debit, l.credit])).toEqual([
      ["Cash", "25000", "0"],
      ["Sharma & Sons", "5000", "0"],
      ["Capital Account", "0", "30000"],
    ]);
  });

  it("turns vouchers into journal lines and leaves out cancelled and optional ones", () => {
    const r = tallyXmlGrid(vouchers, "TRANSACTIONS");
    expect(r.read).toBe(3);
    expect(r.skipped).toEqual([
      "Payment 2: cancelled",
      "Memorandum 3: optional voucher, not in the books",
    ]);
    expect(r.grid).toEqual([
      [
        "Date",
        "Vch No.",
        "Particulars",
        "Debit Amount",
        "Credit Amount",
        "Narration",
      ],
      [
        "2026-04-15",
        "Sales 1",
        "Sharma & Sons",
        "11800.00",
        "",
        "Goods sold to Sharma",
      ],
      [
        "2026-04-15",
        "Sales 1",
        "Output IGST",
        "",
        "1800.00",
        "Goods sold to Sharma",
      ],
      [
        "2026-04-15",
        "Sales 1",
        "Sales",
        "",
        "10000.00",
        "Goods sold to Sharma",
      ],
      ["2026-04-20", "Receipt 1", "Cash", "6000.00", "", ""],
      ["2026-04-20", "Receipt 1", "Sharma & Sons", "", "6000.00", ""],
      ["2026-04-23", "Journal 2026-04-23 #5", "Rent", "8300.00", "", ""],
      ["2026-04-23", "Journal 2026-04-23 #5", "Cash", "", "8300.00", ""],
    ]);
    const read = readMigrationFile("TALLY", "TRANSACTIONS", r.grid);
    expect(read.issues).toEqual([]);
    expect(
      read.lines.map((l) => [l.date, l.entry, l.account, l.debit, l.credit])[0],
    ).toEqual(["2026-04-15", "Sales 1", "Sharma & Sons", "11800", "0"]);
  });

  it("explains a file with nothing to read, or one that is broken", () => {
    expect(() =>
      tallyXmlGrid(envelope("<TALLYMESSAGE></TALLYMESSAGE>"), "OPENING"),
    ).toThrow(/no ledgers/);
    expect(() =>
      tallyXmlGrid(envelope("<TALLYMESSAGE></TALLYMESSAGE>"), "TRANSACTIONS"),
    ).toThrow(/no vouchers/);
    expect(() => parseXml('<ENVELOPE><LEDGER NAME="x"')).toThrow(TallyXmlError);
    expect(() => parseXml("<".repeat(1) + "!-- never closed")).toThrow(
      /comment/,
    );
    const deep = "<A>".repeat(100);
    expect(() => parseXml(deep)).toThrow(/too deeply/);
  });

  it("reads a long run of awkward text in linear time", () => {
    const noisy =
      envelope(
        `<TALLYMESSAGE><LEDGER NAME="${"&amp;".repeat(20000)}"><OPENINGBALANCE>-1</OPENINGBALANCE></LEDGER></TALLYMESSAGE>`,
      ) + "&".repeat(200000);
    const started = Date.now();
    const r = tallyXmlGrid(noisy, "OPENING");
    expect(r.grid[1]![0]).toHaveLength(20000);
    expect(Date.now() - started).toBeLessThan(2000);
  });
});
