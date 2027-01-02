import { checkSummaryFigures } from "./cfo";
import type { TwinResult } from "./twin";
import type { TwinInsights } from "./twin-insights";

/**
 * War room live collaboration (WAR-001) and written briefs (WAR-016).
 *
 * Presence: each open war-room page says "I am here" every few seconds. Someone counts as present
 * while their last word is within the window. The room's state (version, status, notes) is
 * compared with what a page loaded, to say in words what others changed and whether the page can
 * simply refresh or must ask first because it holds unsaved edits.
 *
 * Briefs: the facts a written brief may use, and the check that it quotes no other numbers.
 */

export const PRESENCE_WINDOW_SECONDS = 40;

export interface PresenceMark {
  userId: string;
  seenAt: Date | string;
  editing: boolean;
  since: Date | string;
}

export interface PresentPerson {
  userId: string;
  name: string;
  editing: boolean;
  self: boolean;
  since: string;
}

/** People seen within the window, those editing first, then by name. */
export function presentPeople(
  marks: readonly PresenceMark[],
  names: Record<string, string>,
  now: Date,
  selfId: string,
  windowSeconds = PRESENCE_WINDOW_SECONDS,
): PresentPerson[] {
  const cutoff = now.getTime() - windowSeconds * 1000;
  const seen = new Map<string, PresentPerson>();
  for (const m of marks) {
    if (new Date(m.seenAt).getTime() < cutoff) continue;
    const prev = seen.get(m.userId);
    const p: PresentPerson = {
      userId: m.userId,
      name: names[m.userId] ?? "Someone",
      editing: m.editing || !!prev?.editing,
      self: m.userId === selfId,
      since: new Date(m.since).toISOString(),
    };
    seen.set(m.userId, p);
  }
  return [...seen.values()].sort(
    (a, b) =>
      Number(b.editing) - Number(a.editing) ||
      a.name.localeCompare(b.name) ||
      a.userId.localeCompare(b.userId),
  );
}

export interface RoomNote {
  id: string;
  authorId: string;
  resolved: boolean;
}

export interface RoomState {
  version: number;
  status: "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED";
  updatedById: string;
  notes: RoomNote[];
}

/** A short, stable fingerprint of the room: equal when nothing others could see has changed. */
export function roomFingerprint(s: RoomState): string {
  const notes = [...s.notes]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((n) => `${n.id}:${n.resolved ? 1 : 0}`);
  const text = `${s.version}|${s.status}|${notes.join(",")}`;
  // FNV-1a, 32 bits: enough to tell states apart, not a security measure.
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${s.version}-${h.toString(16).padStart(8, "0")}`;
}

export type RoomChangeKind =
  | "VERSION"
  | "STATUS"
  | "NOTES_ADDED"
  | "NOTES_REMOVED"
  | "NOTES_RESOLVED"
  | "NOTES_REOPENED";
export interface RoomChange {
  kind: RoomChangeKind;
  text: string;
}

const STATUS_WORDS: Record<RoomState["status"], string> = {
  DRAFT: "a draft",
  SUBMITTED: "waiting for approval",
  APPROVED: "approved",
  REJECTED: "rejected",
};
const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

/**
 * What changed between the state a page loaded and the room now, in words. With `selfId`, a
 * version saved or notes added by that person are left out (their own page reloads anyway).
 */
export function roomChanges(
  before: RoomState,
  after: RoomState,
  names: Record<string, string>,
  selfId?: string,
): RoomChange[] {
  const who = (id: string) => names[id] ?? "Someone";
  const out: RoomChange[] = [];
  if (
    after.version !== before.version &&
    !(selfId && after.updatedById === selfId)
  ) {
    const n = after.version - before.version;
    out.push({
      kind: "VERSION",
      text:
        n === 1
          ? `${who(after.updatedById)} saved version ${after.version}`
          : `${plural(Math.abs(n), "new version")} saved, the latest (version ${after.version}) by ${who(after.updatedById)}`,
    });
  }
  if (after.status !== before.status)
    out.push({
      kind: "STATUS",
      text: `The scenario is now ${STATUS_WORDS[after.status]}`,
    });
  const was = new Map(before.notes.map((n) => [n.id, n]));
  const now = new Map(after.notes.map((n) => [n.id, n]));
  const added = after.notes.filter(
    (n) => !was.has(n.id) && n.authorId !== selfId,
  );
  const removed = before.notes.filter((n) => !now.has(n.id));
  const resolved = after.notes.filter(
    (n) => was.has(n.id) && n.resolved && !was.get(n.id)!.resolved,
  );
  const reopened = after.notes.filter(
    (n) => was.has(n.id) && !n.resolved && was.get(n.id)!.resolved,
  );
  if (added.length) {
    const authors = [...new Set(added.map((n) => who(n.authorId)))];
    out.push({
      kind: "NOTES_ADDED",
      text: `${authors.join(" and ")} added ${plural(added.length, "note")}`,
    });
  }
  if (removed.length)
    out.push({
      kind: "NOTES_REMOVED",
      text: `${plural(removed.length, "note")} deleted`,
    });
  if (resolved.length)
    out.push({
      kind: "NOTES_RESOLVED",
      text: `${plural(resolved.length, "note")} resolved`,
    });
  if (reopened.length)
    out.push({
      kind: "NOTES_REOPENED",
      text: `${plural(reopened.length, "note")} opened again`,
    });
  return out;
}

/**
 * What a page does with changes: nothing; refresh at once (notes and status changes, or any change
 * while it has no unsaved edits); or ask first, because a new version or a status change would
 * replace edits it has not saved.
 */
export function liveAction(
  changes: readonly RoomChange[],
  dirty: boolean,
): "NONE" | "REFRESH" | "ASK" {
  if (!changes.length) return "NONE";
  if (dirty && changes.some((c) => c.kind === "VERSION" || c.kind === "STATUS"))
    return "ASK";
  return "REFRESH";
}

// ---------------------------------------------------------------------------------------------
// Written briefs (WAR-016)

export const SCENARIO_BRIEF_PROMPT_VERSION = "scenario-brief-1";

export interface BriefInput {
  name: string;
  description: string | null;
  currency: string;
  horizonMonths: number;
  result: TwinResult & { insights?: TwinInsights };
  baseline: { netProfit: string; closingCash: string };
  /** Plain-language description of each change, in order (the last assumptions of the run). */
  changes: string[];
}

/** Everything a written brief may draw on. Figures are quoted as they appear here. */
export function scenarioBriefFacts(b: BriefInput): string {
  const p = b.result.projection;
  const c = b.currency;
  const lines = [
    `Scenario "${b.name}"${b.description ? ` (${b.description})` : ""}, projected ${b.horizonMonths} months from ${p.months[0]?.month ?? "next month"}. All figures are hypothetical and in ${c}.`,
    `With the changes: net profit over the period ${c} ${p.totals.netProfit}; cash at the end ${c} ${p.closingCash}; lowest cash ${c} ${p.minimumCash.amount} in ${p.minimumCash.month}${p.cashNegativeFrom ? `; cash runs out in ${p.cashNegativeFrom}` : "; cash never runs out"}.`,
    `With no change: net profit ${c} ${b.baseline.netProfit}; cash at the end ${c} ${b.baseline.closingCash}.`,
    "Changes:",
    ...b.changes.map((t, i) => {
      const imp = b.result.insights?.impacts.find((x) => x.index === i);
      return `  ${i + 1}. ${t}${imp ? ` Effect on net profit ${c} ${imp.netProfit}, on cash at the end ${c} ${imp.closingCash}.` : ""}`;
    }),
  ];
  if (b.result.insights)
    lines.push(
      `Changes acting together add ${c} ${b.result.insights.interaction.netProfit} to net profit.`,
    );
  if (b.result.risks.length)
    lines.push(
      "Risks found:",
      ...b.result.risks.map((r) => `  - ${r.level}: ${r.message}`),
    );
  else lines.push("Risks found: none.");
  if (b.result.missing.length)
    lines.push(
      "Inputs to confirm:",
      ...b.result.missing.map((m) => `  - ${m.question}`),
    );
  const s = b.result.insights?.suggestions ?? [];
  if (s.length) {
    lines.push("Suggested next moves, each tested by re-running the model:");
    for (const x of s)
      lines.push(
        `  - [${x.code}] ${x.title}: ${x.message} Tested effect: net profit ${c} ${x.effect.netProfit}, cash at the end ${c} ${x.effect.closingCash}, lowest cash ${c} ${x.effect.minimumCash}${x.effect.cashNegativeFrom ? `, cash still runs out in ${x.effect.cashNegativeFrom}` : ", cash does not run out"}.`,
      );
  } else lines.push("Suggested next moves: none.");
  lines.push(
    "Assumptions:",
    ...b.result.assumptions
      .slice(0, Math.max(0, b.result.assumptions.length - b.changes.length))
      .map((a) => `  - ${a}`),
  );
  return lines.join("\n");
}

export interface BriefPart {
  text: string;
  suggestion: string | null;
}

export interface CheckedBrief {
  summary: string;
  recommendations: BriefPart[];
  risks: string[];
  issues: string[];
}

const clean = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";

/**
 * Keeps only the parts of a brief that quote figures found in the facts, and only suggestion
 * codes the model was given. Each part dropped is named in `issues`.
 */
export function checkScenarioBrief(
  raw: Record<string, unknown>,
  facts: string,
  codes: readonly string[],
): CheckedBrief {
  const issues: string[] = [];
  const ok = (text: string, where: string) => {
    const bad = checkSummaryFigures(text, facts);
    if (bad.length)
      issues.push(
        `${where} quoted numbers not in the scenario (${bad.join(", ")}), so it was left out`,
      );
    return !bad.length;
  };
  let summary = clean(raw.summary, 1500);
  if (!summary) issues.push("The AI wrote no summary");
  else if (!ok(summary, "The summary")) summary = "";
  const recommendations: BriefPart[] = [];
  (Array.isArray(raw.recommendations) ? raw.recommendations : [])
    .slice(0, 6)
    .forEach((r, i) => {
      const o = (r ?? {}) as Record<string, unknown>;
      const text = clean(o.text, 800);
      if (!text || !ok(text, `Recommendation ${i + 1}`)) return;
      const code =
        typeof o.suggestion === "string" && codes.includes(o.suggestion)
          ? o.suggestion
          : null;
      recommendations.push({ text, suggestion: code });
    });
  const risks: string[] = [];
  (Array.isArray(raw.risks) ? raw.risks : []).slice(0, 6).forEach((r, i) => {
    const text = clean(r, 600);
    if (text && ok(text, `Risk ${i + 1}`)) risks.push(text);
  });
  return { summary, recommendations, risks, issues };
}
