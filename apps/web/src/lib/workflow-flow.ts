import {
  ACTION_LABEL,
  assigneeLabel,
  describeCondition,
  dueWords,
  emailToLabel,
  type Action,
  type Catalogue,
  type Condition,
  type ConditionMatch,
  type TriggerDef,
  type TriggerParams,
} from "./workflows";

/**
 * The visual workflow builder (WFLOW-001): a workflow drawn as a flow, from its trigger through
 * its conditions to the actions when they hold and the otherwise actions, and the rules for
 * moving an action by dragging it (or with the move buttons).
 */

export type Lane = "THEN" | "OTHERWISE";

export interface FlowNode {
  /** Also the id of the form section that edits it. */
  id: string;
  kind: "TRIGGER" | "CONDITIONS" | "ACTION";
  lane?: Lane;
  index?: number;
  title: string;
  lines: string[];
}

export interface Flow {
  trigger: FlowNode;
  conditions: FlowNode | null;
  then: FlowNode[];
  otherwise: FlowNode[];
  /** Whether there is an otherwise branch to draw: it needs at least one condition. */
  branches: boolean;
  thenLabel: string;
}

export interface FlowDraft {
  trigger: string;
  triggerParams: TriggerParams;
  conditions: Condition[];
  match: ConditionMatch;
  actions: Action[];
  otherwise: Action[];
}

const pad = (n: number) => String(n).padStart(2, "0");
const ordinal = (n: number) =>
  `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

/** When a trigger fires, in words. */
export function triggerWords(
  t: TriggerDef,
  p: TriggerParams,
  cat: Catalogue,
): string {
  if (p.frequency) {
    const at = p.time ? ` at ${p.time}` : "";
    if (p.frequency === "DAILY") return `Every day${at}`;
    if (p.frequency === "WEEKLY")
      return `Every ${cat.schedule.weekdays.find((w) => w.value === p.weekday)?.label ?? "week"}${at}`;
    return `On the ${ordinal(p.dayOfMonth ?? 1)} of every month${at}`;
  }
  if (t.key === "INVOICE_OVERDUE" && p.days !== undefined)
    return `When an invoice is ${p.days} day${p.days === 1 ? "" : "s"} overdue`;
  if (t.key === "BILL_DUE_SOON" && p.days !== undefined)
    return p.days === 0
      ? "When a bill is due today"
      : `When a bill is due in ${p.days} day${p.days === 1 ? "" : "s"}`;
  return t.description;
}

/** One action in a line or two. */
export function actionLines(a: Action, cat: Catalogue): string[] {
  switch (a.type) {
    case "CREATE_TASK":
      return [
        `${a.title || "Untitled task"}`,
        `For ${assigneeLabel(a.assignTo, cat)}${dueWords(a.dueInDays)}${a.escalate ? `; chased by ${assigneeLabel(a.escalate.to, cat)} after ${a.escalate.afterDays} day${a.escalate.afterDays === 1 ? "" : "s"}` : ""}`,
      ];
    case "PARALLEL_TASKS":
      return [
        `${a.tasks.length} task${a.tasks.length === 1 ? "" : "s"} at once: ${a.tasks.map((x) => x.title || "untitled").join(", ")}`,
        a.then
          ? `Then: ${a.then.title || "untitled"}`
          : "Nothing once all are done",
      ];
    case "GENERATE_DOCUMENT":
      return [
        a.title || "Untitled document",
        a.fileName ? `${a.fileName}.pdf` : "No file name yet",
      ];
    case "WEBHOOK":
      return [a.url || "No address yet"];
    case "CALL_API":
      return [`${a.method} ${a.url || "no address yet"}`];
    case "SEND_EMAIL":
      return [a.subject || "No subject yet", `To ${emailToLabel(a.to, cat)}`];
  }
}

export const nodeId = (lane: Lane, index: number) =>
  `wf-${lane === "THEN" ? "action" : "otherwise"}-${index}`;

export function workflowFlow(
  d: FlowDraft,
  t: TriggerDef,
  cat: Catalogue,
): Flow {
  const branches = d.conditions.length > 0;
  const action =
    (lane: Lane) =>
    (a: Action, index: number): FlowNode => ({
      id: nodeId(lane, index),
      kind: "ACTION",
      lane,
      index,
      title: `${index + 1}. ${ACTION_LABEL[a.type]}`,
      lines: actionLines(a, cat),
    });
  return {
    trigger: {
      id: "wf-trigger",
      kind: "TRIGGER",
      title: t.label,
      lines: [triggerWords(t, d.triggerParams, cat)],
    },
    conditions: branches
      ? {
          id: "wf-conditions",
          kind: "CONDITIONS",
          title:
            d.conditions.length === 1
              ? "Only if"
              : d.match === "ANY"
                ? `Only if any of ${d.conditions.length} hold`
                : `Only if all ${d.conditions.length} hold`,
          lines: d.conditions.map((c) => describeCondition(c, t, cat)),
        }
      : null,
    then: d.actions.map(action("THEN")),
    otherwise: branches ? d.otherwise.map(action("OTHERWISE")) : [],
    branches,
    thenLabel: branches ? "When they hold" : "Every time",
  };
}

export interface Position {
  lane: Lane;
  index: number;
}

/**
 * Moves an action, within its list or to the other one. `to.index` is where it lands in the
 * target list as it is before the move. Refused, in words, when the otherwise branch does not
 * exist, the target list is full, or it would leave no action for when the conditions hold.
 */
export function moveAction(
  d: Pick<FlowDraft, "actions" | "otherwise" | "conditions">,
  from: Position,
  to: Position,
  limit: number,
): { actions: Action[]; otherwise: Action[] } | { refused: string } {
  const lists: Record<Lane, Action[]> = {
    THEN: [...d.actions],
    OTHERWISE: [...d.otherwise],
  };
  const source = lists[from.lane];
  const moving = source[from.index];
  if (!moving) return { refused: "That action is no longer there" };
  if (to.lane === "OTHERWISE" && !d.conditions.length)
    return {
      refused:
        "Add a condition first: otherwise actions run when the conditions do not hold",
    };
  if (from.lane !== to.lane) {
    if (lists[to.lane].length >= limit)
      return {
        refused: `${to.lane === "THEN" ? "When they hold" : "Otherwise"} already has ${limit} actions, the most a workflow can have there`,
      };
    if (from.lane === "THEN" && source.length === 1)
      return {
        refused: "Keep at least one action for when the conditions hold",
      };
  }
  source.splice(from.index, 1);
  let at = Math.max(
    0,
    Math.min(to.index, lists[to.lane].length + (from.lane === to.lane ? 1 : 0)),
  );
  if (from.lane === to.lane && to.index > from.index) at -= 1;
  lists[to.lane].splice(Math.min(at, lists[to.lane].length), 0, moving);
  return { actions: lists.THEN, otherwise: lists.OTHERWISE };
}
