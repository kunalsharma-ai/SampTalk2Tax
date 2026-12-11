import { describe, expect, it } from "vitest";
import {
  procurementPolicyIssues,
  requisitionApprovalRule,
  requisitionApprovalStep,
} from "../src/procurement-approvals";

const policy = { secondApprovalFrom: "100000", seniorApprovalFrom: "500000" };

describe("requisition approval rule", () => {
  it("needs one approval with no policy or below every threshold", () => {
    expect(requisitionApprovalRule(null, "9999999")).toEqual({
      approvalsNeeded: 1,
      seniorNeeded: false,
      summary: "Needs one approval from someone who may approve.",
    });
    expect(requisitionApprovalRule(policy, "99999.99")).toMatchObject({
      approvalsNeeded: 1,
      seniorNeeded: false,
    });
  });

  it("needs a second approver from the threshold, and a senior one from the higher threshold", () => {
    expect(requisitionApprovalRule(policy, "100000")).toEqual({
      approvalsNeeded: 2,
      seniorNeeded: false,
      summary: "Needs two different approvers.",
    });
    expect(requisitionApprovalRule(policy, "500000")).toEqual({
      approvalsNeeded: 2,
      seniorNeeded: true,
      summary: "Needs two different approvers, the second an owner or admin.",
    });
    expect(
      requisitionApprovalRule(
        { secondApprovalFrom: null, seniorApprovalFrom: "1000" },
        "1000",
      ),
    ).toEqual({
      approvalsNeeded: 1,
      seniorNeeded: true,
      summary: "Needs one approval from an owner or admin.",
    });
  });

  it("checks policy amounts", () => {
    expect(
      procurementPolicyIssues({
        secondApprovalFrom: null,
        seniorApprovalFrom: null,
      }),
    ).toEqual([]);
    expect(
      procurementPolicyIssues({
        secondApprovalFrom: "1e5",
        seniorApprovalFrom: "0",
      }),
    ).toEqual([
      "Second approval from: enter an amount like 100000 or 100000.50",
      "Owner or admin approval from: use an amount above zero, or leave it empty",
    ]);
  });
});

describe("requisition approval step", () => {
  const state = {
    requestedById: "asker",
    approvals: [] as { userId: string }[],
    approvalsNeeded: 2,
    seniorNeeded: true,
  };

  it("never lets the asker approve, nor the same person twice", () => {
    expect(
      requisitionApprovalStep(state, { id: "asker", senior: true }).refusal,
    ).toMatch(/someone else must approve/);
    expect(
      requisitionApprovalStep(
        { ...state, approvals: [{ userId: "a1" }] },
        { id: "a1", senior: true },
      ).refusal,
    ).toMatch(/already approved/);
  });

  it("lets any approver give the first of two, and only a senior one the last", () => {
    expect(requisitionApprovalStep(state, { id: "a1", senior: false })).toEqual(
      { refusal: null, final: false },
    );
    expect(
      requisitionApprovalStep(
        { ...state, approvals: [{ userId: "a1" }] },
        { id: "a2", senior: false },
      ),
    ).toEqual({
      refusal:
        "The final approval for this amount must come from an owner or admin",
      final: true,
    });
    expect(
      requisitionApprovalStep(
        { ...state, approvals: [{ userId: "a1" }] },
        { id: "boss", senior: true },
      ),
    ).toEqual({ refusal: null, final: true });
    expect(
      requisitionApprovalStep(
        { ...state, approvalsNeeded: 1, seniorNeeded: false },
        { id: "a1", senior: false },
      ),
    ).toEqual({ refusal: null, final: true });
  });
});
