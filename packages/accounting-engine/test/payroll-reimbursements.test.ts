import { describe, expect, it } from "vitest";
import {
  payrollClaimIssues,
  payrollReimbursementTotals,
  payrollTransferDate,
} from "../src";

const ctx = {
  runId: "run1",
  currency: "INR",
  employeeIds: new Set(["e1", "e2"]),
};
const claim = {
  id: "c1",
  number: "EXP-0001",
  status: "APPROVED",
  currency: "INR",
  total: "1500.00",
  approvedOn: "2026-12-10",
  employeeId: "e1",
  inRun: null,
};

describe("payroll reimbursements (PAY-009)", () => {
  it("accepts an approved claim of an employee in the run", () => {
    expect(payrollClaimIssues(claim, ctx)).toEqual([]);
  });

  it("explains every reason a claim cannot be paid through the run", () => {
    expect(payrollClaimIssues({ ...claim, status: "REIMBURSED" }, ctx)).toEqual(
      ["It has already been reimbursed"],
    );
    expect(payrollClaimIssues({ ...claim, status: "SUBMITTED" }, ctx)).toEqual([
      "Only approved claims can be paid",
    ]);
    expect(payrollClaimIssues({ ...claim, currency: "USD" }, ctx)).toEqual([
      "It is in USD; pay runs pay in INR",
    ]);
    expect(payrollClaimIssues({ ...claim, employeeId: null }, ctx)).toEqual([
      "The claimant is not an employee (no employee has their email)",
    ]);
    expect(payrollClaimIssues({ ...claim, employeeId: "e9" }, ctx)).toEqual([
      "The claimant has no payslip in this pay run",
    ]);
    expect(
      payrollClaimIssues(
        { ...claim, inRun: { id: "run1", number: "PR-0001" } },
        ctx,
      ),
    ).toEqual(["It is already in this pay run"]);
    expect(
      payrollClaimIssues(
        { ...claim, inRun: { id: "run0", number: "PR-0000" } },
        ctx,
      ),
    ).toEqual(["It is already in PR-0000"]);
  });

  it("totals what the run pays back by employee, and dates the transfer", () => {
    const t = payrollReimbursementTotals([
      { employeeId: "e1", amount: "1500.00" },
      { employeeId: "e1", amount: "250.50" },
      { employeeId: "e2", amount: "99.50" },
    ]);
    expect(t.total.toFixed(2)).toBe("1850.00");
    expect(t.byEmployee.get("e1")!.toFixed(2)).toBe("1750.50");
    expect(payrollTransferDate("2026-12-31", "2026-12-10")).toBe("2026-12-31");
    expect(payrollTransferDate("2026-12-31", "2027-01-02")).toBe("2027-01-02");
  });
});
