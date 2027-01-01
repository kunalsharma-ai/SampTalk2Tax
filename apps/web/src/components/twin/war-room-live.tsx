"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  liveAction,
  roomChanges,
  type PresentPerson,
  type RoomState,
} from "@talk2tax/accounting-engine";
import {
  AiMark,
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
} from "@talk2tax/ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";
import type { ScenarioDetail, TwinSuggestion } from "@/lib/twin";

interface Room {
  people: PresentPerson[];
  state: RoomState & { fingerprint: string; updatedAt: string };
  names: Record<string, string>;
  pollSeconds: number;
}

/** The room as this page loaded it, to compare with what others have done since. */
export function loadedRoom(d: ScenarioDetail): RoomState {
  return {
    version: d.scenario.version,
    status: d.scenario.status,
    updatedById: "",
    notes: d.notes.map((n) => ({
      id: n.id,
      authorId: n.authorId,
      resolved: !!n.resolvedAt,
    })),
  };
}

/**
 * War room, live (WAR-001): says "I am here" every few seconds (and whether this page holds
 * unsaved edits), shows who else has the scenario open and who is editing, and picks up what
 * others change. Notes and status changes load at once; a new version that would replace unsaved
 * edits is announced with a choice instead.
 */
export function WarRoomLive({
  orgId,
  scenarioId,
  loaded,
  dirty,
  onRefresh,
}: {
  orgId: string;
  scenarioId: string;
  loaded: RoomState;
  dirty: boolean;
  onRefresh: () => void;
}) {
  const path = `/v1/orgs/${orgId}/twin/scenarios/${scenarioId}/presence`;
  const room = useQuery({
    queryKey: ["twin-presence", orgId, scenarioId, dirty],
    queryFn: () =>
      api<Room>(path, { method: "POST", body: { editing: dirty } }),
    refetchInterval: (q) => (q.state.data?.pollSeconds ?? 5) * 1000,
    refetchIntervalInBackground: false,
    retry: false,
  });
  const [notice, setNotice] = useState<string | null>(null);
  const refreshing = useRef<string | null>(null);
  useEffect(() => {
    // Leaving: by moving within the app (unmount) or closing or reloading the tab (pagehide).
    const leave = () =>
      void fetch(`/api/t2t${path}`, {
        method: "DELETE",
        headers: { "x-t2t-csrf": "1" },
        keepalive: true,
      }).catch(() => undefined);
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [path]);

  const changes = useMemo(
    () =>
      room.data
        ? roomChanges(
            loaded,
            room.data.state,
            room.data.names,
            room.data.people.find((p) => p.self)?.userId,
          )
        : [],
    [room.data, loaded],
  );
  const action = liveAction(changes, dirty);
  useEffect(() => {
    if (action !== "REFRESH" || !room.data) return;
    if (refreshing.current === room.data.state.fingerprint) return;
    refreshing.current = room.data.state.fingerprint;
    setNotice(changes.map((c) => c.text).join(". "));
    onRefresh();
  }, [action, changes, room.data, onRefresh]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 8000);
    return () => clearTimeout(t);
  }, [notice]);

  const others = (room.data?.people ?? []).filter((p) => !p.self);
  return (
    <div className="space-y-2">
      <div
        aria-label="Here now"
        role="group"
        className="flex flex-wrap items-center gap-2 text-sm"
      >
        <span className="text-fg-muted">Here now:</span>
        {room.data ? (
          room.data.people.map((p) => (
            <Badge key={p.userId} tone={p.editing ? "warning" : "neutral"}>
              {p.self ? `${p.name} (you)` : p.name}
              {p.editing ? " · editing" : ""}
            </Badge>
          ))
        ) : (
          <span className="text-fg-faint">…</span>
        )}
        {room.data && !others.length ? (
          <span className="text-fg-faint">
            Only you have this scenario open.
          </span>
        ) : null}
        {room.error ? (
          <span className="text-negative">
            Could not check who else is here; changes by others show when you
            reload.
          </span>
        ) : null}
      </div>
      {others.some((p) => p.editing) ? (
        <p className="text-sm text-warning" role="note">
          {others
            .filter((p) => p.editing)
            .map((p) => p.name)
            .join(" and ")}{" "}
          {others.filter((p) => p.editing).length === 1 ? "has" : "have"}{" "}
          unsaved changes. If you both save, the second save is refused and told
          to reload.
        </p>
      ) : null}
      {action === "ASK" ? (
        <Alert
          tone="warning"
          title="Others changed this scenario while you were editing"
        >
          <p>{changes.map((c) => c.text).join(". ")}.</p>
          <p className="mt-1">
            Load their changes to see them. Your unsaved edits would be lost, so
            copy anything you want to keep first.
          </p>
          <div className="mt-2">
            <Button variant="secondary" onClick={onRefresh}>
              Load their changes
            </Button>
          </div>
        </Alert>
      ) : null}
      {notice ? (
        <p role="status" className="text-sm text-accent">
          Updated: {notice}.
        </p>
      ) : null}
    </div>
  );
}

interface Brief {
  id: string;
  version: number;
  current: boolean;
  summary: string;
  recommendations: {
    text: string;
    suggestion: TwinSuggestion["code"] | null;
  }[];
  risks: string[];
  issues: string[];
  model: string;
  createdBy: string | null;
  createdAt: string;
}

/**
 * Written brief (WAR-016): a summary, recommendations and risks the AI writes from this
 * scenario's figures and tested suggestions. Marked as AI and as hypothetical; parts that quoted
 * numbers not in the scenario are left out and listed.
 */
export function ScenarioBrief({
  orgId,
  scenarioId,
  version,
  suggestions,
  canAsk,
}: {
  orgId: string;
  scenarioId: string;
  version: number;
  suggestions: TwinSuggestion[];
  canAsk: boolean;
}) {
  const qc = useQueryClient();
  const key = ["twin-brief", orgId, scenarioId, version];
  const path = `/v1/orgs/${orgId}/twin/scenarios/${scenarioId}/ai-brief`;
  const q = useQuery({
    queryKey: key,
    queryFn: () =>
      api<{
        brief: Brief | null;
        ai: { available: boolean; reason: string | null };
      }>(path),
  });
  const write = useMutation({
    mutationFn: () => api<{ brief: Brief }>(path, { method: "POST" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: key }),
  });
  const b = q.data?.brief;
  const title = (code: string | null) =>
    code ? (suggestions.find((s) => s.code === code)?.title ?? null) : null;
  return (
    <Card className="p-4" aria-label="Written brief">
      <CardHeader
        title="Written brief"
        description="A summary, recommendations and risks written by AI from this scenario's own figures and tested suggestions. Every figure is hypothetical."
        actions={
          canAsk && q.data ? (
            <Button
              variant="secondary"
              onClick={() => write.mutate()}
              disabled={write.isPending || !q.data.ai.available}
            >
              {write.isPending
                ? "Writing…"
                : b
                  ? "Write again"
                  : "Write a brief"}
            </Button>
          ) : null
        }
      />
      <ErrorAlert
        title="Could not write the brief"
        error={q.error ?? write.error}
      />
      {q.data && !q.data.ai.available ? (
        <p className="mb-2 text-sm text-fg-muted">{q.data.ai.reason}</p>
      ) : null}
      {q.data && !b ? (
        <EmptyState title="No brief yet">
          {canAsk
            ? "Ask the AI for a brief once the changes are saved."
            : "People who manage or approve scenarios can ask the AI for one."}
        </EmptyState>
      ) : null}
      {b ? (
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <AiMark>Written by AI</AiMark>
            {b.current ? (
              <Badge tone="positive">For version {b.version}</Badge>
            ) : (
              <Badge tone="warning">
                Written for version {b.version}; the scenario has changed since
              </Badge>
            )}
            <span className="text-fg-faint">
              {b.createdBy ? `Asked by ${b.createdBy}, ` : ""}
              {dateTime(b.createdAt)}
            </span>
          </div>
          {b.summary ? <p>{b.summary}</p> : null}
          {b.recommendations.length ? (
            <div>
              <h3 className="font-medium text-fg">Recommendations</h3>
              <ul className="mt-1 list-disc space-y-1 ps-5">
                {b.recommendations.map((r, i) => (
                  <li key={i}>
                    {r.text}{" "}
                    {title(r.suggestion) ? (
                      <Badge tone="accent">Tested: {title(r.suggestion)}</Badge>
                    ) : (
                      <span className="text-fg-faint">
                        (not tested on the model)
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {b.risks.length ? (
            <div>
              <h3 className="font-medium text-fg">Risks</h3>
              <ul className="mt-1 list-disc space-y-1 ps-5">
                {b.risks.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {b.issues.length ? (
            <div className="text-fg-muted">
              <h3 className="font-medium">Left out</h3>
              <ul className="mt-1 list-disc ps-5">
                {b.issues.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="text-fg-faint">
            Check it against the figures above before relying on it. It is not
            tax, legal or investment advice.
          </p>
        </div>
      ) : null}
    </Card>
  );
}
