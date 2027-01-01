import { describe, expect, it } from "vitest";
import {
  billPipeline,
  billPipelineBoard,
  type BillPipelineFacts,
} from "../src/bill-pipeline";

const clean: BillPipelineFacts = {
  status: "DRAFT",
  reading: { number: "BR-0001", status: "SAVED" },
  supplier: { registered: true, issues: [] },
  checks: { duplicate: [], other: [], reviewed: false },
  order: null,
  tax: [],
  approval: null,
  payment: { due: "2027-01-31", paid: false, plannedFor: null },
};
const states = (f: BillPipelineFacts) =>
  Object.fromEntries(billPipeline(f).steps.map((s) => [s.step, s.state]));

describe("bill pipeline", () => {
  it("a clean draft waits to be posted", () => {
    const r = billPipeline(clean);
    expect(states(clean)).toEqual({
      RECEIVED: "DONE",
      EXTRACTED: "DONE",
      SUPPLIER: "DONE",
      DUPLICATES: "DONE",
      PO_MATCH: "SKIPPED",
      TAX: "DONE",
      APPROVAL: "SKIPPED",
      POSTED: "ATTENTION",
      PAYMENT: "WAITING",
    });
    expect(r.current).toBe("POSTED");
    expect(r.overall).toBe("ATTENTION");
  });

  it("holds the bill at the first step that needs someone, and later steps wait", () => {
    const f: BillPipelineFacts = {
      ...clean,
      reading: null,
      checks: {
        duplicate: [
          { severity: "HIGH", message: "Vendor invoice number used before" },
        ],
        other: [],
        reviewed: false,
      },
      order: {
        reference: "PO-0001",
        acceptable: false,
        differences: ["Billed 12, received 10"],
      },
      approval: { status: "NONE" },
    };
    const r = billPipeline(f);
    expect(states(f)).toMatchObject({
      EXTRACTED: "SKIPPED",
      DUPLICATES: "ATTENTION",
      PO_MATCH: "ATTENTION",
      APPROVAL: "WAITING",
      POSTED: "WAITING",
      PAYMENT: "WAITING",
    });
    expect(r.current).toBe("DUPLICATES");
    expect(r.steps.find((s) => s.step === "PO_MATCH")!.detail).toBe(
      "PO-0001: Billed 12, received 10",
    );
    // Reviewed findings no longer hold it.
    expect(
      states({ ...f, checks: { ...f.checks, reviewed: true } }).DUPLICATES,
    ).toBe("DONE");
  });

  it("only medium or high supplier and tax issues hold a bill", () => {
    expect(
      states({
        ...clean,
        supplier: {
          registered: true,
          issues: [{ severity: "LOW", message: "Check falls due soon" }],
        },
      }).SUPPLIER,
    ).toBe("DONE");
    expect(
      states({
        ...clean,
        supplier: {
          registered: true,
          issues: [
            { severity: "MEDIUM", message: "Not checked on the portal" },
          ],
        },
      }).SUPPLIER,
    ).toBe("ATTENTION");
    expect(
      states({
        ...clean,
        tax: [{ severity: "HIGH", message: "GST charged without a GSTIN" }],
      }).TAX,
    ).toBe("ATTENTION");
  });

  it("follows approval, posting and payment", () => {
    expect(states({ ...clean, approval: { status: "PENDING" } }).APPROVAL).toBe(
      "ATTENTION",
    );
    expect(states({ ...clean, approval: { status: "NONE" } }).APPROVAL).toBe(
      "ATTENTION",
    );
    const posted: BillPipelineFacts = {
      ...clean,
      status: "POSTED",
      approval: { status: "APPROVED" },
    };
    expect(billPipeline(posted)).toMatchObject({
      current: "PAYMENT",
      overall: "ATTENTION",
    });
    const planned = billPipeline({
      ...posted,
      payment: { ...posted.payment, plannedFor: "2027-01-29" },
    });
    expect(planned).toMatchObject({
      current: "PAYMENT",
      overall: "IN_PROGRESS",
    });
    expect(planned.steps.at(-1)!.detail).toBe("Planned for 2027-01-29");
    expect(
      billPipeline({ ...posted, payment: { ...posted.payment, paid: true } }),
    ).toMatchObject({ current: null, overall: "DONE" });
    expect(billPipeline({ ...clean, status: "VOID" })).toMatchObject({
      current: null,
      overall: "VOID",
    });
  });

  it("counts bills by the step they stand at", () => {
    const board = billPipelineBoard([
      billPipeline(clean),
      billPipeline({
        ...clean,
        status: "POSTED",
        payment: { due: "2027-01-31", paid: true, plannedFor: null },
      }),
    ]);
    expect(board.POSTED).toBe(1);
    expect(board.THROUGH).toBe(1);
  });
});
