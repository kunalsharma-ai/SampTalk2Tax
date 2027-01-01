import { describe, expect, it } from "vitest";
import {
  checkRecoveryBrief,
  recoveryBriefFacts,
  recoveryPlanFingerprint,
  type RecoveryBriefInput,
} from "../src";

const summary = (
  closing: string,
  min: string,
  neg: string | null,
  required: string,
) => ({
  closingCash: closing,
  minimumCash: { amount: min, month: "2027-05" },
  cashNegativeFrom: neg,
  cashRequired: required,
  netProfit: "-40000.00",
  runwayMonths: neg ? 4 : null,
  cash: [],
});
const input: RecoveryBriefInput = {
  planName: "Protect cash",
  currency: "INR",
  firstMonth: "2027-01",
  horizonMonths: 12,
  today: "2027-01-20",
  forecast: {
    noAction: summary("-150000.00", "-180000.00", "2027-05", "230000.00"),
    withPlan: summary("20000.00", "5000.00", null, "45000.00"),
    effect: {
      netProfit: "0.00",
      closingCash: "170000.00",
      minimumCash: "185000.00",
      cashNegativeFrom: null,
      runwayMonths: null,
    },
    gapClosed: false,
    risks: [
      {
        level: "MEDIUM",
        code: "BELOW_BUFFER",
        message:
          "Cash falls to INR 5000.00 in 2027-05, below the minimum balance of INR 50000.00.",
      },
    ],
    assumptions: ["Baseline: the monthly average of 3 actual months."],
  },
  actions: [
    {
      id: "A1",
      optionKey: "CHASE_OVERDUE",
      title: "Chase overdue invoices",
      status: "IN_PROGRESS",
      owner: "Asha",
      dueDate: "2027-01-15",
      needsDecision: false,
      risks: [],
    },
    {
      id: "A2",
      optionKey: "SUPPLIER_TERMS",
      title: "Ask suppliers for longer payment terms",
      status: "PLANNED",
      owner: null,
      dueDate: null,
      needsDecision: true,
      risks: ["Suppliers may refuse."],
    },
  ],
  options: [
    {
      key: "PRICE_RISE",
      category: "REVENUE",
      title: "Raise prices by 5%",
      detail: "Prices +5% with 2% fewer sales.",
      drivers: [],
      targets: [],
      risks: [],
      needsDecision: false,
      effect: {
        netProfit: "60000.00",
        closingCash: "55000.00",
        minimumCash: "30000.00",
        cashNegativeFrom: null,
        runwayMonths: null,
      },
    },
  ],
};

describe("recovery briefs (RECOV-001)", () => {
  it("lays out the plan, its actions and the options left, with overdue actions marked", () => {
    const f = recoveryBriefFacts(input);
    expect(f).toContain(
      'Recovery plan "Protect cash", projected 12 months from 2027-01, in INR.',
    );
    expect(f).toContain(
      "With no action: cash at the end INR -150000.00; lowest cash INR -180000.00 in 2027-05; cash runs out in 2027-05; cash still to raise INR 230000.00",
    );
    expect(f).toContain(
      "With the plan (every action not dropped): cash at the end INR 20000.00",
    );
    expect(f).toContain("The plan does not yet close the cash gap.");
    expect(f).toContain(
      "[action A1] Chase overdue invoices: in progress; owner Asha; due 2027-01-15 (overdue).",
    );
    expect(f).toContain(
      "[action A2] Ask suppliers for longer payment terms: planned; owner nobody yet; due no date; needs a decision",
    );
    expect(f).toContain(
      "[option PRICE_RISE] Raise prices by 5% (revenue): Prices +5% with 2% fewer sales. Effect: lowest cash INR 30000.00",
    );
    expect(f).toContain("MEDIUM: Cash falls to INR 5000.00");
  });

  it("keeps steps that quote the facts and name known actions or options, and drops the rest", () => {
    const facts = recoveryBriefFacts(input);
    const b = checkRecoveryBrief(
      {
        summary:
          "With no action cash runs out in 2027-05; the plan lifts the lowest cash to INR 5000.00 but leaves INR 45000.00 to raise.",
        steps: [
          {
            text: "Chase the overdue invoices first; the action is overdue.",
            actionId: "A1",
          },
          {
            text: "Raise prices, which adds INR 60000.00 to net profit.",
            optionKey: "PRICE_RISE",
          },
          { text: "Sell the building for INR 9000000.", optionKey: "SELL" },
          {
            text: "Give the supplier talks an owner.",
            actionId: "Z9",
            optionKey: "PRICE_RISE",
          },
        ],
        risks: ["Suppliers may refuse longer terms.", "Sales could drop 35%."],
      },
      facts,
      { actionIds: ["A1", "A2"], optionKeys: ["PRICE_RISE"] },
    );
    expect(b.summary).toContain("INR 45000.00");
    expect(b.steps).toEqual([
      {
        text: "Chase the overdue invoices first; the action is overdue.",
        actionId: "A1",
        optionKey: null,
      },
      {
        text: "Raise prices, which adds INR 60000.00 to net profit.",
        actionId: null,
        optionKey: "PRICE_RISE",
      },
      {
        text: "Give the supplier talks an owner.",
        actionId: null,
        optionKey: "PRICE_RISE",
      },
    ]);
    expect(b.risks).toEqual(["Suppliers may refuse longer terms."]);
    expect(b.issues).toEqual([
      "Step 3 quoted numbers not in the plan (9000000), so it was left out",
      "Risk 2 quoted numbers not in the plan (35), so it was left out",
    ]);
    expect(
      checkRecoveryBrief({}, facts, { actionIds: [], optionKeys: [] }).issues,
    ).toEqual(["The AI wrote no summary"]);
  });

  it("fingerprints the plan so a brief can say when it is out of date", () => {
    const a = [
      { id: "x", status: "PLANNED" as const, owner: null, dueDate: null },
      { id: "y", status: "DONE" as const, owner: "u1", dueDate: "2027-02-01" },
    ];
    expect(recoveryPlanFingerprint(a)).toBe(
      recoveryPlanFingerprint([...a].reverse()),
    );
    expect(
      recoveryPlanFingerprint([{ ...a[0]!, status: "IN_PROGRESS" }, a[1]!]),
    ).not.toBe(recoveryPlanFingerprint(a));
    expect(recoveryPlanFingerprint([])).toMatch(/^[0-9a-f]{8}$/);
  });
});
