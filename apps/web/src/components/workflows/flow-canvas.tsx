"use client";
import { Button, Card, CardHeader, cn } from "@talk2tax/ui";
import { useState, type DragEvent } from "react";
import {
  moveAction,
  type Flow,
  type FlowDraft,
  type FlowNode,
  type Lane,
  type Position,
} from "@/lib/workflow-flow";
import type { Action } from "@/lib/workflows";

const DRAG_TYPE = "application/x-t2t-workflow-action";

/** Takes the reader to the form section that edits a node, and puts the cursor in it. */
export function focusSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  const field = el.querySelector<HTMLElement>("input, select, textarea");
  field?.focus({ preventScroll: true });
}

function Connector({ label }: { label?: string }) {
  return (
    <div aria-hidden className="flex flex-col items-center py-1">
      <span className="h-5 w-px bg-line-strong" />
      {label ? (
        <span className="rounded-full border border-line bg-surface px-2 text-caption text-fg-muted">
          {label}
        </span>
      ) : null}
      <span className="h-0 w-0 border-x-4 border-t-[6px] border-x-transparent border-t-line-strong" />
    </div>
  );
}

function NodeBox({
  node,
  tone,
  onSelect,
}: {
  node: FlowNode;
  tone: "trigger" | "condition" | "action";
  onSelect?: (id: string) => void;
}) {
  const body = (
    <>
      <span className="block text-sm font-medium text-fg">{node.title}</span>
      {node.lines.map((l, i) => (
        <span key={i} className="block truncate text-xs text-fg-muted">
          {l}
        </span>
      ))}
    </>
  );
  const cls = cn(
    "w-full rounded-[var(--t2t-radius-md)] border px-3 py-2 text-start",
    tone === "trigger" && "border-accent/40 bg-accent/10",
    tone === "condition" && "border-warning/40 bg-warning/10",
    tone === "action" && "border-line bg-surface",
  );
  return onSelect ? (
    <button
      type="button"
      className={cn(cls, "hover:border-accent focus-visible:outline-2")}
      onClick={() => onSelect(node.id)}
      aria-label={`Edit ${node.title}`}
    >
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/**
 * The workflow drawn as a flow (WFLOW-001): trigger, conditions, and the actions for each branch.
 * Click a step to edit it below. In the editor, drag an action to reorder it or move it to the
 * other branch; the move buttons do the same without a mouse.
 */
export function FlowCanvas({
  flow,
  draft,
  limit,
  onChange,
  onSelect,
}: {
  flow: Flow;
  draft?: FlowDraft;
  limit?: number;
  onChange?: (lists: { actions: Action[]; otherwise: Action[] }) => void;
  onSelect?: (id: string) => void;
}) {
  const editable = !!(draft && onChange && limit);
  const [problem, setProblem] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const move = (from: Position, to: Position) => {
    if (!draft || !onChange || !limit) return;
    const r = moveAction(draft, from, to, limit);
    if ("refused" in r) return setProblem(r.refused);
    setProblem(null);
    onChange(r);
  };
  const dropZone = (lane: Lane, index: number, empty = false) => {
    if (!editable) return null;
    const key = `${lane}:${index}`;
    return (
      <div
        key={`drop-${key}`}
        data-drop={key}
        aria-hidden
        onDragOver={(e: DragEvent) => {
          if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          setOver(key);
        }}
        onDragLeave={() => setOver((o) => (o === key ? null : o))}
        onDrop={(e: DragEvent) => {
          e.preventDefault();
          setOver(null);
          const raw = e.dataTransfer.getData(DRAG_TYPE);
          if (!raw) return;
          move(JSON.parse(raw) as Position, { lane, index });
        }}
        className={cn(
          "rounded-[var(--t2t-radius-sm)] border border-dashed transition-colors",
          empty
            ? "flex min-h-16 items-center justify-center px-3 text-center text-xs text-fg-faint"
            : "h-3",
          over === key
            ? "border-accent bg-accent/10"
            : empty
              ? "border-line"
              : "border-transparent",
        )}
      >
        {empty
          ? lane === "OTHERWISE"
            ? "Drag an action here to do it when the conditions do not hold"
            : "Drag an action here"
          : null}
      </div>
    );
  };
  const lane = (l: Lane, nodes: FlowNode[], label: string) => (
    <div className="min-w-0 flex-1">
      <p className="mb-1 text-center text-xs font-medium uppercase tracking-wide text-fg-muted">
        {label}
      </p>
      <ol aria-label={`Flow: ${label}`} className="flex flex-col">
        {dropZone(l, 0, nodes.length === 0)}
        {nodes.map((n, i) => (
          <li key={n.id} aria-label={n.title} className="flex flex-col">
            <div
              draggable={editable}
              onDragStart={(e) => {
                e.dataTransfer.setData(
                  DRAG_TYPE,
                  JSON.stringify({ lane: l, index: i }),
                );
                e.dataTransfer.effectAllowed = "move";
              }}
              className={cn(
                "flex items-stretch gap-1",
                editable && "cursor-grab",
              )}
            >
              {editable ? (
                <span
                  aria-hidden
                  className="flex items-center px-0.5 text-fg-faint"
                  title="Drag to move"
                >
                  ⋮⋮
                </span>
              ) : null}
              <div className="min-w-0 flex-1">
                <NodeBox node={n} tone="action" onSelect={onSelect} />
              </div>
            </div>
            {editable ? (
              <div className="mt-1 flex flex-wrap justify-end gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={i === 0}
                  aria-label={`Move ${label.toLowerCase()} action ${i + 1} up`}
                  onClick={() =>
                    move({ lane: l, index: i }, { lane: l, index: i - 1 })
                  }
                >
                  Up
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={i === nodes.length - 1}
                  aria-label={`Move ${label.toLowerCase()} action ${i + 1} down`}
                  onClick={() =>
                    move({ lane: l, index: i }, { lane: l, index: i + 2 })
                  }
                >
                  Down
                </Button>
                {flow.branches ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={`Move ${label.toLowerCase()} action ${i + 1} to ${l === "THEN" ? "otherwise" : "when they hold"}`}
                    onClick={() =>
                      move(
                        { lane: l, index: i },
                        {
                          lane: l === "THEN" ? "OTHERWISE" : "THEN",
                          index:
                            l === "THEN"
                              ? flow.otherwise.length
                              : flow.then.length,
                        },
                      )
                    }
                  >
                    {l === "THEN" ? "To otherwise" : "To when they hold"}
                  </Button>
                ) : null}
              </div>
            ) : null}
            {i < nodes.length - 1 ? <Connector /> : null}
            {dropZone(l, i + 1)}
          </li>
        ))}
      </ol>
    </div>
  );
  return (
    <Card aria-label="Flow">
      <CardHeader
        title="Flow"
        description={
          editable
            ? "The workflow as a flow. Click a step to edit it below. Drag an action to reorder it or move it to the other branch, or use its move buttons."
            : "The workflow as a flow, from what starts it to what it does."
        }
      />
      <div className="mx-auto flex max-w-3xl flex-col items-stretch p-5">
        <div className="mx-auto w-full max-w-sm">
          <NodeBox node={flow.trigger} tone="trigger" onSelect={onSelect} />
        </div>
        {flow.conditions ? (
          <>
            <Connector />
            <div className="mx-auto w-full max-w-sm">
              <NodeBox
                node={flow.conditions}
                tone="condition"
                onSelect={onSelect}
              />
            </div>
          </>
        ) : null}
        <Connector />
        <div
          className={cn(
            "flex gap-6",
            flow.branches
              ? "flex-col md:flex-row"
              : "mx-auto w-full max-w-sm flex-col",
          )}
        >
          {lane("THEN", flow.then, flow.thenLabel)}
          {flow.branches
            ? lane("OTHERWISE", flow.otherwise, "Otherwise")
            : null}
        </div>
        {problem ? (
          <p role="status" className="mt-3 text-sm text-negative">
            {problem}
          </p>
        ) : null}
      </div>
    </Card>
  );
}
