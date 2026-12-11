import { D, type Dec } from "./money";

/**
 * Approval hierarchy for purchase requisitions (PROC-008). An organisation can ask for a second,
 * different approver from one amount, and for an owner or admin from another. What a requisition
 * needs is fixed when it is sent for approval, so changing the rules later does not move a
 * requisition already waiting.
 */
export interface ProcurementApprovalPolicy {
  /** From this estimated total, two different people must approve; null = one is enough. */
  secondApprovalFrom: string | null;
  /** From this estimated total, the final approval must come from an owner or admin; null = anyone who may approve. */
  seniorApprovalFrom: string | null;
}

export interface RequisitionApprovalRule {
  approvalsNeeded: 1 | 2;
  seniorNeeded: boolean;
  /** Plain words for the requester and the approvers. */
  summary: string;
}

const reached = (from: string | null, total: Dec) =>
  from !== null && total.gte(from);

/** What approving a requisition with this estimated total needs. */
export function requisitionApprovalRule(
  policy: ProcurementApprovalPolicy | null,
  estimatedTotal: string | Dec,
): RequisitionApprovalRule {
  const total = new D(estimatedTotal);
  const approvalsNeeded =
    policy && reached(policy.secondApprovalFrom, total) ? 2 : 1;
  const seniorNeeded = !!policy && reached(policy.seniorApprovalFrom, total);
  const who = seniorNeeded ? "an owner or admin" : "someone who may approve";
  const summary =
    approvalsNeeded === 2
      ? `Needs two different approvers${seniorNeeded ? ", the second an owner or admin" : ""}.`
      : `Needs one approval from ${who}.`;
  return { approvalsNeeded, seniorNeeded, summary };
}

/** Problems with a policy, in plain words; empty when it can be saved. */
export function procurementPolicyIssues(
  p: ProcurementApprovalPolicy,
): string[] {
  const issues: string[] = [];
  for (const [key, label] of [
    ["secondApprovalFrom", "Second approval from"],
    ["seniorApprovalFrom", "Owner or admin approval from"],
  ] as const) {
    const v = p[key];
    if (v === null) continue;
    if (!/^\d{1,15}(\.\d{1,2})?$/.test(v))
      issues.push(`${label}: enter an amount like 100000 or 100000.50`);
    else if (new D(v).lte(0))
      issues.push(`${label}: use an amount above zero, or leave it empty`);
  }
  return issues;
}

export interface ApprovalState {
  requestedById: string;
  approvals: { userId: string }[];
  approvalsNeeded: number;
  seniorNeeded: boolean;
}

/**
 * Whether this person may add an approval now, and whether it would be the final one. The asker
 * never approves; nobody approves twice; the final approval needs an owner or admin when the rule
 * says so (the first of two may come from any approver).
 */
export function requisitionApprovalStep(
  state: ApprovalState,
  actor: { id: string; senior: boolean },
): { refusal: string | null; final: boolean } {
  const final = state.approvals.length + 1 >= state.approvalsNeeded;
  if (actor.id === state.requestedById)
    return {
      refusal: "You asked for this; someone else must approve it",
      final,
    };
  if (state.approvals.some((a) => a.userId === actor.id))
    return {
      refusal:
        "You have already approved this; a different person must give the second approval",
      final,
    };
  if (final && state.seniorNeeded && !actor.senior)
    return {
      refusal:
        "The final approval for this amount must come from an owner or admin",
      final,
    };
  return { refusal: null, final };
}
