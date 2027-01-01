import PDFDocument from "pdfkit";
import { pdfText } from "../report-exports/pdf";

/**
 * A generated document (WFLOW-010) as an A4 PDF: the title, the text as written (blank lines start
 * new paragraphs), and a footer saying which automation made it, for whom and when. Standard fonts,
 * so characters outside Western European ones print as "?" (as in report exports).
 */
export function documentPdf(p: {
  title: string;
  body: string;
  footer: string;
  createdAt: Date;
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 56,
      info: {
        Title: pdfText(p.title),
        Producer: "Talk2Tax",
        Creator: "Talk2Tax automations",
        CreationDate: p.createdAt,
      },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.font("Helvetica-Bold").fontSize(16).text(pdfText(p.title));
    doc.moveDown();
    doc.font("Helvetica").fontSize(10.5);
    for (const para of p.body.split(/\n{2,}/)) {
      doc.text(pdfText(para.replace(/\n/g, " ")), {
        align: "left",
        lineGap: 2,
      });
      doc.moveDown(0.6);
    }
    doc.moveDown();
    doc.fontSize(8).fillColor("#555f6b").text(pdfText(p.footer));
    doc.end();
  });
}
