import { checkSummaryFigures } from "./cfo";
import type {
  RecoveryOption,
  RecoveryPlanForecast,
  RecoverySummary,
} from "./recovery";

/**
 * AI-assisted recovery (RECOV-001): the facts a written recovery brief may use, and the check that
 * keeps only parts quoting figures from those facts. The brief is advice for people to weigh; the
 * planner never acts on it.
 */

export const RECOVERY_BRIEF_PROMPT_VERSION = "recovery-brief-1";

export interface RecoveryBriefAction {
  id: string;
  optionKey: string;
  title: string;
  status: "PLANNED" | "IN_PROGRESS" | "DONE" | "DROPPED";
  owner: string | null;
  dueDate: string | null;
  needsDecision: boolean;
  risks: string[];
}

export interface RecoveryBriefInput {
  planName: string;
  currency: string;
  firstMonth: string;
  horizonMonths: number;
  forecast: RecoveryPlanForecast;
  actions: RecoveryBriefAction[];
  /** Options not yet in the plan, each measured against no action. */
  options: RecoveryOption[];
  /** The date the brief is written, for overdue actions. */
  today: string;
}

const STATUS: Record<RecoveryBriefAction["status"], string> = {
  PLANNED: "planned",
  IN_PROGRESS: "in progress",
  DONE: "done",
  DROPPED: "dropped",
};

function cashLine(label: string, s: RecoverySummary, c: string): string {
  return `${label}: cash at the end ${c} ${s.closingCash}; lowest cash ${c} ${s.minimumCash.amount} in ${s.minimumCash.month}; ${s.cashNegativeFrom ? `cash runs out in ${s.cashNegativeFrom}` : "cash never runs out"}; cash still to raise ${c} ${s.cashRequired}; net profit ${c} ${s.netProfit}.`;
}

/** Everything a recovery brief may draw on. Figures are quoted as they appear here. */
export function recoveryBriefFacts(b: RecoveryBriefInput): string {
  const c = b.currency;
  const f = b.forecast;
  const lines = [
    `Recovery plan "${b.planName}", projected ${b.horizonMonths} months from ${b.firstMonth}, in ${c}. Today is ${b.today}. All projected figures are hypothetical.`,
    cashLine("With no action", f.noAction, c),
    cashLine("With the plan (every action not dropped)", f.withPlan, c),
    `The plan ${f.gapClosed ? "keeps cash at or above the minimum balance for the whole period" : "does not yet close the cash gap"}.`,
    "Actions in the plan:",
  ];
  if (!b.actions.length) lines.push("  none yet");
  for (const a of b.actions) {
    const overdue =
      a.dueDate &&
      a.dueDate < b.today &&
      a.status !== "DONE" &&
      a.status !== "DROPPED";
    lines.push(
      `  - [action ${a.id}] ${a.title}: ${STATUS[a.status]}; owner ${a.owner ?? "nobody yet"}; due ${a.dueDate ?? "no date"}${overdue ? " (overdue)" : ""}${a.needsDecision ? "; needs a decision about people, contracts or borrowing" : ""}.${a.risks.length ? ` Risks: ${a.risks.join(" ")}` : ""}`,
    );
  }
  lines.push("Options not yet in the plan, each measured against no action:");
  if (!b.options.length) lines.push("  none");
  for (const o of b.options) {
    const e = o.effect;
    lines.push(
      `  - [option ${o.key}] ${o.title} (${o.category.toLowerCase().replace(/_/g, " ")}): ${o.detail} Effect: lowest cash ${c} ${e.minimumCash}, cash at the end ${c} ${e.closingCash}, net profit ${c} ${e.netProfit}${e.cashNegativeFrom ? `, cash still runs out in ${e.cashNegativeFrom}` : ", cash no longer runs out"}.${o.needsDecision ? " Needs a decision about people, contracts or borrowing." : ""}${o.risks.length ? ` Risks: ${o.risks.join(" ")}` : ""}`,
    );
  }
  if (f.risks.length)
    lines.push(
      "Risks with the plan:",
      ...f.risks.map((r) => `  - ${r.level}: ${r.message}`),
    );
  lines.push("Assumptions:", ...f.assumptions.map((a) => `  - ${a}`));
  return lines.join("\n");
}

export interface RecoveryBriefStep {
  text: string;
  /** The plan action or option the step is about, when it names one it was given. */
  actionId: string | null;
  optionKey: string | null;
}

export interface CheckedRecoveryBrief {
  summary: string;
  steps: RecoveryBriefStep[];
  risks: string[];
  issues: string[];
}

const clean = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";

/**
 * Keeps the parts of a brief that quote only figures found in the facts, and only action ids and
 * option keys the model was given. Each part left out is named in `issues`.
 */
export function checkRecoveryBrief(
  raw: Record<string, unknown>,
  facts: string,
  known: { actionIds: readonly string[]; optionKeys: readonly string[] },
): CheckedRecoveryBrief {
  const issues: string[] = [];
  const ok = (text: string, where: string) => {
    const bad = checkSummaryFigures(text, facts);
    if (bad.length)
      issues.push(
        `${where} quoted numbers not in the plan (${bad.join(", ")}), so it was left out`,
      );
    return !bad.length;
  };
  let summary = clean(raw.summary, 1500);
  if (!summary) issues.push("The AI wrote no summary");
  else if (!ok(summary, "The summary")) summary = "";
  const steps: RecoveryBriefStep[] = [];
  (Array.isArray(raw.steps) ? raw.steps : []).slice(0, 6).forEach((s, i) => {
    const o = (s ?? {}) as Record<string, unknown>;
    const text = clean(o.text, 800);
    if (!text || !ok(text, `Step ${i + 1}`)) return;
    const actionId =
      typeof o.actionId === "string" && known.actionIds.includes(o.actionId)
        ? o.actionId
        : null;
    const optionKey =
      !actionId &&
      typeof o.optionKey === "string" &&
      known.optionKeys.includes(o.optionKey)
        ? o.optionKey
        : null;
    steps.push({ text, actionId, optionKey });
  });
  const risks: string[] = [];
  (Array.isArray(raw.risks) ? raw.risks : []).slice(0, 6).forEach((r, i) => {
    const text = clean(r, 600);
    if (text && ok(text, `Risk ${i + 1}`)) risks.push(text);
  });
  return { summary, steps, risks, issues };
}

/** A short fingerprint of what a brief was written from, to tell when the plan has changed since. */
export function recoveryPlanFingerprint(
  actions: readonly Pick<
    RecoveryBriefAction,
    "id" | "status" | "owner" | "dueDate"
  >[],
): string {
  const text = [...actions]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((a) => `${a.id}:${a.status}:${a.owner ?? ""}:${a.dueDate ?? ""}`)
    .join("|");
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}
