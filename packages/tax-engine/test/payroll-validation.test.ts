import { describe, expect, it } from "vitest";
import {
  INDIA_PAYROLL_RULES_VERSION,
  payrollPostingBlock,
  payrollValidationState,
  type PayrollValidationRecord,
} from "../src";

const rec = (
  action: PayrollValidationRecord["action"],
  createdAt: string,
  rulesVersion = INDIA_PAYROLL_RULES_VERSION,
): PayrollValidationRecord => ({
  action,
  rulesVersion,
  validatedBy:
    action === "VALIDATED" ? "A. Kulkarni, payroll consultant" : null,
  validatedOn: action === "VALIDATED" ? createdAt.slice(0, 10) : null,
  createdAt,
});

describe("payroll rule validation", () => {
  it("blocks posting until the current rules are validated", () => {
    expect(payrollValidationState([])).toEqual({ status: "NOT_VALIDATED" });
    expect(payrollPostingBlock(payrollValidationState([]))).toMatch(
      /have not been validated/,
    );
    const ok = payrollValidationState([
      rec("VALIDATED", "2026-12-01T10:00:00Z"),
    ]);
    expect(ok.status).toBe("VALIDATED");
    expect(payrollPostingBlock(ok)).toBeNull();
  });

  it("goes by the latest record: a withdrawal blocks again, a new sign-off unblocks", () => {
    const w = payrollValidationState([
      rec("VALIDATED", "2026-12-01T10:00:00Z"),
      rec("WITHDRAWN", "2026-12-05T10:00:00Z"),
    ]);
    expect(w.status).toBe("WITHDRAWN");
    expect(payrollPostingBlock(w)).toMatch(/was withdrawn/);
    expect(
      payrollValidationState([
        rec("WITHDRAWN", "2026-12-05T10:00:00Z"),
        rec("VALIDATED", "2026-12-06T10:00:00Z"),
        rec("VALIDATED", "2026-12-01T10:00:00Z"),
      ]).status,
    ).toBe("VALIDATED");
  });

  it("needs a new sign-off when the rules change", () => {
    const old = payrollValidationState([
      rec("VALIDATED", "2026-12-01T10:00:00Z", "IN-2026.04"),
    ]);
    expect(old.status).toBe("OUTDATED");
    expect(payrollPostingBlock(old)).toContain(
      `now ${INDIA_PAYROLL_RULES_VERSION}`,
    );
  });
});
