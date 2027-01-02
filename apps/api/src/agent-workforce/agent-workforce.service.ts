import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  ACTION_KINDS,
  approvalPermission,
  authorisationIssues,
  canMoveTask,
  conflictingTasks,
  DEFAULT_MAX_ATTEMPTS,
  dependencyState,
  gateProposal,
  isWorkforceAgent,
  MAX_DEPENDENCIES,
  retryPlan,
  ACTION_RISK_LABEL,
  routeRequest,
  AGENT_SEVERITY_LABEL,
  severityCounts,
  TASK_STATUS_LABEL,
  WORKFORCE_AGENT_IDS,
  WORKFORCE_AGENTS,
  WORKFORCE_LEVELS,
  type ActionAuthorisation,
  type AgentFinding,
  type AgentProposal,
  type AgentReport,
  type AgentTaskStatus,
  type WorkforceAgentId,
  type WorkforceLevel,
} from "@talk2tax/accounting-engine";
import {
  hasPermission,
  type Permission,
  type RoleName,
} from "@talk2tax/security";
import { AiControlService } from "../ai-control/ai-control.service";
import { AuditService } from "../audit/audit.service";
import type { OrgContext } from "../auth/decorators";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { enterUser, runAsSystem, runInOrg } from "../common/tenant-context";
import {
  agentAuthorisations,
  agentProposals,
  agentTaskEvents,
  agentTasks,
  agentWorkforceSettings,
  type AgentProposalDoc,
  type AgentTaskDoc,
  type AgentTaskEventDoc,
} from "../db/collections/agent-workforce";
import { users } from "../db/collections/identity";
import type { AuthUser } from "../auth/decorators";
import { MissingReceiptsService } from "../missing-receipts/missing-receipts.service";
import { TasksService, todayIst } from "../tasks/tasks.service";
import { AgentReadersService } from "./agent-readers";

type Actor = { id: string };
const LEASE_MS = 5 * 60_000;
/** How long an executed proposal blocks the same one on the same target (AGENT-045). */
const REPEAT_DAYS = 7;

/** A failure with a code the retry rules understand. */
class AgentError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface CreateTaskInput {
  agent?: string | null;
  request?: string | null;
  title?: string | null;
  dependsOn?: string[];
  maxAttempts?: number;
}

/**
 * The AI finance workforce (AGENT-042..051, AGENT-055..059): tasks for specialist agents, run in
 * the background as the member who asked, with dependencies, conflicts, retries, escalation to a
 * person, proposals gated by the agent's action level and human approval for anything high risk.
 */
@Injectable()
export class AgentWorkforceService {
  private readonly log = new Logger("AgentWorkforce");
  private wakeHook: (() => void) | null = null;

  constructor(
    private readonly store: DocumentStoreService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly readers: AgentReadersService,
    private readonly aiControl: AiControlService,
    private readonly tasks: TasksService,
    private readonly receipts: MissingReceiptsService,
  ) {}

  onWake(fn: () => void) {
    this.wakeHook = fn;
  }

  // -------------------------------------------------------------------------------------------
  // Settings and authorisations

  private async settings(): Promise<
    Map<string, { enabled: boolean; level: WorkforceLevel }>
  > {
    const rows = await this.store.collection(agentWorkforceSettings).find({});
    return new Map(
      rows.map((r) => [r.agent, { enabled: r.enabled, level: r.level }]),
    );
  }

  private async settingOf(agent: string) {
    return (
      (await this.settings()).get(agent) ?? {
        enabled: true,
        level: 1 as WorkforceLevel,
      }
    );
  }

  private async activeAuthorisations(
    today: string,
  ): Promise<ActionAuthorisation[]> {
    const rows = await this.store
      .collection(agentAuthorisations)
      .find({ revokedAt: null, expiresOn: { $gte: today } });
    return rows.map((r) => ({
      agent: r.agent,
      kind: r.kind,
      maxPerDay: r.maxPerDay,
      maxAmount: r.maxAmount,
      expiresOn: r.expiresOn,
      revoked: !!r.revokedAt,
    }));
  }

  /** Every agent with its switch, level and what it may do, and the authorisations in force. */
  async overview(org: OrgContext) {
    const today = todayIst();
    const [s, auths, counts] = await Promise.all([
      this.settings(),
      this.store
        .collection(agentAuthorisations)
        .find({}, { sort: { grantedAt: -1 }, limit: 100 }),
      this.statusCounts(),
    ]);
    const names = await this.names(
      auths
        .flatMap((a) => [a.grantedById, a.revokedById ?? ""])
        .filter(Boolean),
    );
    return {
      levels: Object.entries(WORKFORCE_LEVELS).map(([k, label]) => ({
        level: Number(k),
        label,
      })),
      actions: Object.entries(ACTION_KINDS).map(([kind, a]) => ({
        kind,
        label: a.label,
        risk: a.risk,
        riskLabel: ACTION_RISK_LABEL[a.risk],
        permission: a.permission,
      })),
      agents: WORKFORCE_AGENT_IDS.map((id) => {
        const a = WORKFORCE_AGENTS[id];
        const set = s.get(id) ?? { enabled: true, level: 1 as WorkforceLevel };
        return {
          id,
          name: a.name,
          section: a.section,
          does: a.does,
          link: a.link,
          permission: a.permission,
          enabled: set.enabled,
          level: set.level,
          levelLabel: WORKFORCE_LEVELS[set.level],
          canUse: hasPermission(org.role, a.permission as Permission),
        };
      }),
      authorisations: auths.map((a) => ({
        id: a.id,
        agent: a.agent,
        agentName: isWorkforceAgent(a.agent)
          ? WORKFORCE_AGENTS[a.agent].name
          : a.agent,
        kind: a.kind,
        kindLabel: ACTION_KINDS[a.kind].label,
        maxPerDay: a.maxPerDay,
        maxAmount: a.maxAmount,
        expiresOn: a.expiresOn,
        note: a.note,
        grantedBy: names.get(a.grantedById) ?? "A former member",
        grantedAt: a.grantedAt.toISOString(),
        revokedBy: a.revokedById
          ? (names.get(a.revokedById) ?? "A former member")
          : null,
        revokedAt: a.revokedAt?.toISOString() ?? null,
        inForce: !a.revokedAt && a.expiresOn >= today,
      })),
      counts,
      can: { manage: hasPermission(org.role, "org.manage") },
    };
  }

  private async statusCounts() {
    const rows = await this.store
      .collection(agentTasks)
      .find(
        {
          status: {
            $in: ["WAITING", "QUEUED", "RUNNING", "RETRYING", "ESCALATED"],
          },
        },
        { projection: { status: 1 } },
      );
    const pending = await this.store
      .collection(agentProposals)
      .find({ status: "PENDING" }, { projection: { id: 1 } });
    const c = (s: string) => rows.filter((r) => r.status === s).length;
    return {
      waiting: c("WAITING") + c("QUEUED") + c("RETRYING"),
      running: c("RUNNING"),
      escalated: c("ESCALATED"),
      awaitingApproval: pending.length,
    };
  }

  async saveSetting(
    org: OrgContext,
    actor: Actor,
    agent: string,
    input: { enabled: boolean; level: WorkforceLevel },
  ) {
    if (!isWorkforceAgent(agent)) throw new NotFoundException("No such agent");
    const before = await this.store
      .collection(agentWorkforceSettings)
      .findOne({ agent });
    const now = new Date();
    if (before)
      await this.store
        .collection(agentWorkforceSettings)
        .updateOne(
          { id: before.id },
          {
            $set: {
              enabled: input.enabled,
              level: input.level,
              updatedById: actor.id,
              updatedAt: now,
            },
          },
        );
    else
      await this.store
        .collection(agentWorkforceSettings)
        .insertOne({
          agent,
          enabled: input.enabled,
          level: input.level,
          updatedById: actor.id,
          updatedAt: now,
        });
    await this.logAudit(
      org.id,
      actor.id,
      "agent_workforce.setting_changed",
      "agent_workforce",
      agent,
      {
        agent,
        enabled: input.enabled,
        level: input.level,
        before: before
          ? { enabled: before.enabled, level: before.level }
          : null,
      },
    );
    return this.overview(org);
  }

  async authorise(
    org: OrgContext,
    actor: Actor,
    input: {
      agent: string;
      kind: string;
      maxPerDay: number;
      maxAmount: string | null;
      expiresOn: string;
      note: string;
    },
  ) {
    if (!isWorkforceAgent(input.agent))
      throw new NotFoundException("No such agent");
    const issues = authorisationIssues(input, todayIst());
    if (issues.length)
      throw new DomainError(
        "AUTHORISATION_INVALID",
        issues.join(". "),
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    const today = todayIst();
    const open = await this.store
      .collection(agentAuthorisations)
      .findOne({
        agent: input.agent,
        kind: input.kind as "RECEIPT_REQUEST",
        revokedAt: null,
        expiresOn: { $gte: today },
      });
    if (open)
      throw new DomainError(
        "AUTHORISATION_IN_FORCE",
        "This agent already has an authorisation in force for this action: revoke it first",
        HttpStatus.CONFLICT,
      );
    const doc = await this.store.collection(agentAuthorisations).insertOne({
      agent: input.agent,
      kind: input.kind as "RECEIPT_REQUEST",
      maxPerDay: input.maxPerDay,
      maxAmount: input.maxAmount,
      expiresOn: input.expiresOn,
      note: input.note.trim(),
      grantedById: actor.id,
      grantedAt: new Date(),
      revokedById: null,
      revokedAt: null,
    });
    await this.logAudit(
      org.id,
      actor.id,
      "agent_workforce.authorised",
      "agent_authorisation",
      doc.id,
      {
        agent: input.agent,
        kind: input.kind,
        maxPerDay: input.maxPerDay,
        maxAmount: input.maxAmount,
        expiresOn: input.expiresOn,
        note: input.note.trim(),
      },
    );
    return this.overview(org);
  }

  async revoke(org: OrgContext, actor: Actor, id: string, reason: string) {
    const a = await this.store.collection(agentAuthorisations).findById(id);
    if (!a) throw new NotFoundException("No such authorisation");
    if (a.revokedAt)
      throw new DomainError(
        "ALREADY_REVOKED",
        "This authorisation is already revoked",
        HttpStatus.CONFLICT,
      );
    await this.store
      .collection(agentAuthorisations)
      .updateOne(
        { id, revokedAt: null },
        { $set: { revokedById: actor.id, revokedAt: new Date() } },
      );
    await this.logAudit(
      org.id,
      actor.id,
      "agent_workforce.authorisation_revoked",
      "agent_authorisation",
      id,
      { agent: a.agent, kind: a.kind, reason },
    );
    return this.overview(org);
  }

  // -------------------------------------------------------------------------------------------
  // Tasks

  /**
   * Gives an agent a task: the one named, or the one the request's words point to among those the
   * member may use and that are on (AGENT-042). The member must hold the agent's permission
   * (AGENT-044). With dependencies it waits until they are done (AGENT-043).
   */
  async create(org: OrgContext, actor: Actor, input: CreateTaskInput) {
    const s = await this.settings();
    const usable = WORKFORCE_AGENT_IDS.filter(
      (id) =>
        hasPermission(
          org.role,
          WORKFORCE_AGENTS[id].permission as Permission,
        ) &&
        (s.get(id)?.enabled ?? true),
    );
    let agent: WorkforceAgentId;
    let assignedBy: "MEMBER" | "ROUTER" = "MEMBER";
    let routedTopics: string[] = [];
    let alternatives: string[] = [];
    if (input.agent) {
      if (!isWorkforceAgent(input.agent))
        throw new NotFoundException("No such agent");
      agent = input.agent;
      if (
        !hasPermission(
          org.role,
          WORKFORCE_AGENTS[agent].permission as Permission,
        )
      ) {
        throw new DomainError(
          "AGENT_NOT_ALLOWED",
          `Your role cannot use the ${WORKFORCE_AGENTS[agent].name.toLowerCase()}: it needs the ${WORKFORCE_AGENTS[agent].permission} permission`,
          HttpStatus.FORBIDDEN,
        );
      }
      if (!(s.get(agent)?.enabled ?? true))
        throw new DomainError(
          "AGENT_OFF",
          `The ${WORKFORCE_AGENTS[agent].name.toLowerCase()} is turned off`,
          HttpStatus.CONFLICT,
        );
    } else {
      const text = input.request?.trim() ?? "";
      if (text.length < 3)
        throw new DomainError(
          "REQUEST_NEEDED",
          "Say what the task is about, or pick an agent",
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
      const routed = routeRequest(text, usable);
      if (!routed.agent) {
        throw new DomainError(
          "NO_AGENT_FOUND",
          "No agent you can use matches this request. Pick one from the list instead.",
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
      }
      agent = routed.agent;
      assignedBy = "ROUTER";
      routedTopics = routed.matched;
      alternatives = routed.alternatives.map((a) => a.agent);
    }
    const stop = await this.stopped(org.id);
    if (stop)
      throw new DomainError(stop.code, stop.message, HttpStatus.CONFLICT);
    const deps = [...new Set(input.dependsOn ?? [])];
    if (deps.length > MAX_DEPENDENCIES)
      throw new DomainError(
        "TOO_MANY_DEPENDENCIES",
        `At most ${MAX_DEPENDENCIES} tasks to wait on`,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    const depDocs = deps.length
      ? await this.store.collection(agentTasks).find({ id: { $in: deps } })
      : [];
    if (depDocs.length !== deps.length)
      throw new DomainError(
        "DEPENDENCY_NOT_FOUND",
        "A task to wait on was not found",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    const dep = dependencyState(
      depDocs.map((d) => ({ id: d.id, status: d.status })),
    );
    if (dep.state === "BLOCKED")
      throw new DomainError(
        "DEPENDENCY_BLOCKED",
        "A task to wait on was cancelled or handed to a person, so this one could never start",
        HttpStatus.CONFLICT,
      );
    const def = WORKFORCE_AGENTS[agent];
    const now = new Date();
    const status: AgentTaskStatus =
      dep.state === "READY" ? "QUEUED" : "WAITING";
    const number = await this.store.nextTenantSequence("agent_task");
    const title = (
      input.title?.trim() ||
      input.request?.trim() ||
      `${def.name}: review`
    ).slice(0, 200);
    const doc = await this.store.collection(agentTasks).insertOne({
      number,
      agent,
      title: title.length >= 3 ? title : `${def.name}: review`,
      request: input.request?.trim()
        ? input.request.trim().slice(0, 1000)
        : null,
      assignedBy,
      routedTopics,
      requestedById: actor.id,
      status,
      dependsOn: deps,
      resources: def.resources,
      attempts: 0,
      maxAttempts: input.maxAttempts ?? DEFAULT_MAX_ATTEMPTS,
      nextAttemptAt: null,
      leaseUntil: null,
      lastError: null,
      escalation: null,
      result: null,
      createdAt: now,
      startedAt: null,
      finishedAt: null,
      updatedAt: now,
    });
    await this.event(
      doc.id,
      "CREATED",
      actor.id,
      `Task ${ref(number)} created for the ${def.name.toLowerCase()}`,
      { agent, dependsOn: deps },
    );
    if (assignedBy === "ROUTER") {
      await this.event(
        doc.id,
        "ROUTED",
        null,
        `Given to the ${def.name.toLowerCase()} because the request mentions ${routedTopics.map((t) => `"${t}"`).join(", ")}`,
        { matched: routedTopics, alternatives, among: usable },
      );
    }
    await this.event(
      doc.id,
      status,
      null,
      status === "QUEUED"
        ? "Queued to run"
        : `Waiting on ${depDocs
            .filter((d) => d.status !== "DONE")
            .map((d) => ref(d.number))
            .join(", ")}`,
      {},
    );
    await this.logAudit(
      org.id,
      actor.id,
      "agent_task.created",
      "agent_task",
      doc.id,
      { number, agent, assignedBy, routedTopics, dependsOn: deps },
    );
    this.wakeHook?.();
    return this.get(org, doc.id);
  }

  async list(
    org: OrgContext,
    q: { status?: string; agent?: string; limit: number },
  ) {
    const filter: Record<string, unknown> = {};
    if (q.status) filter.status = q.status;
    if (q.agent) filter.agent = q.agent;
    const rows = await this.store
      .collection(agentTasks)
      .find(filter, { sort: { createdAt: -1 }, limit: q.limit });
    const names = await this.names(rows.map((r) => r.requestedById));
    const pending = rows.length
      ? await this.store
          .collection(agentProposals)
          .find(
            { taskId: { $in: rows.map((r) => r.id) }, status: "PENDING" },
            { projection: { taskId: 1 } },
          )
      : [];
    return {
      tasks: rows.map((t) => ({
        ...this.summaryOf(t, names),
        awaitingApproval: pending.filter((p) => p.taskId === t.id).length,
      })),
      counts: await this.statusCounts(),
    };
  }

  private summaryOf(t: AgentTaskDoc, names: Map<string, string>) {
    const def = isWorkforceAgent(t.agent) ? WORKFORCE_AGENTS[t.agent] : null;
    const findings = (t.result?.findings ?? []) as AgentFinding[];
    return {
      id: t.id,
      number: t.number,
      reference: ref(t.number),
      agent: t.agent,
      agentName: def?.name ?? t.agent,
      title: t.title,
      status: t.status,
      statusLabel: TASK_STATUS_LABEL[t.status],
      assignedBy: t.assignedBy,
      requestedBy: names.get(t.requestedById) ?? "A former member",
      attempts: t.attempts,
      maxAttempts: t.maxAttempts,
      findings: findings.length,
      severity: severityCounts(findings),
      createdAt: t.createdAt.toISOString(),
      finishedAt: t.finishedAt?.toISOString() ?? null,
    };
  }

  private async task(id: string) {
    const t = await this.store.collection(agentTasks).findById(id);
    if (!t) throw new NotFoundException("No such agent task");
    return t;
  }

  /** One task with its result, proposals and full history (AGENT-046, AGENT-047, AGENT-051). */
  async get(org: OrgContext, id: string) {
    const t = await this.task(id);
    const [events, proposals, deps] = await Promise.all([
      this.store
        .collection(agentTaskEvents)
        .find({ taskId: id }, { sort: { at: 1 }, limit: 500 }),
      this.store
        .collection(agentProposals)
        .find({ taskId: id }, { sort: { createdAt: 1 } }),
      t.dependsOn.length
        ? this.store.collection(agentTasks).find({ id: { $in: t.dependsOn } })
        : Promise.resolve([]),
    ]);
    const names = await this.names(
      [
        t.requestedById,
        ...events.map((e) => e.byId ?? ""),
        ...proposals.map((p) => p.decidedById ?? ""),
      ].filter(Boolean),
    );
    const findings = (t.result?.findings ?? []) as AgentFinding[];
    const requester = await this.membership(org.id, t.requestedById);
    return {
      ...this.summaryOf(t, names),
      request: t.request,
      routedTopics: t.routedTopics,
      resources: t.resources,
      dependsOn: deps.map((d) => ({
        id: d.id,
        reference: ref(d.number),
        title: d.title,
        status: d.status,
        statusLabel: TASK_STATUS_LABEL[d.status],
      })),
      nextAttemptAt: t.nextAttemptAt?.toISOString() ?? null,
      lastError: t.lastError,
      escalation: t.escalation
        ? {
            reason: t.escalation.reason,
            humanTaskId: t.escalation.humanTaskId,
            at: t.escalation.at.toISOString(),
          }
        : null,
      result: t.result
        ? {
            summary: t.result.summary,
            figures: t.result.figures,
            sources: t.result.sources,
            skipped: t.result.skipped,
            findings: findings.map((f) => ({
              key: f.key,
              severity: f.severity,
              severityLabel: AGENT_SEVERITY_LABEL[f.severity],
              title: f.title,
              detail: f.detail,
              amount: f.amount ?? null,
              link: f.link ?? null,
            })),
          }
        : null,
      proposals: proposals.map((p) => ({
        id: p.id,
        findingKey: p.findingKey,
        kind: p.kind,
        kindLabel: ACTION_KINDS[p.kind].label,
        risk: p.risk,
        riskLabel: ACTION_RISK_LABEL[p.risk],
        title: p.title,
        link: p.link,
        amount: p.amount,
        status: p.status,
        gate: p.gate,
        permission: p.permission,
        decidedBy: p.decidedById
          ? (names.get(p.decidedById) ?? "A former member")
          : p.status === "EXECUTED"
            ? "The agent, within its level"
            : null,
        decidedAt: p.decidedAt?.toISOString() ?? null,
        note: p.note,
        outcome: p.outcome,
        canDecide:
          p.status === "PENDING" &&
          hasPermission(org.role, p.permission as Permission),
      })),
      history: events.map((e) => ({
        id: e.id,
        type: e.type,
        message: e.message,
        by: e.byId ? (names.get(e.byId) ?? "A former member") : "The agent",
        data: e.data,
        at: e.at.toISOString(),
      })),
      can: {
        cancel:
          ["WAITING", "QUEUED", "RETRYING"].includes(t.status) &&
          (t.requestedById === requester?.userId ||
            hasPermission(org.role, "org.manage")),
      },
    };
  }

  async cancel(org: OrgContext, actor: Actor, id: string, reason: string) {
    const t = await this.task(id);
    if (!canMoveTask(t.status, "CANCELLED"))
      throw new DomainError(
        "TASK_NOT_CANCELLABLE",
        `A task that is ${TASK_STATUS_LABEL[t.status].toLowerCase()} cannot be cancelled`,
        HttpStatus.CONFLICT,
      );
    if (t.requestedById !== actor.id && !hasPermission(org.role, "org.manage"))
      throw new DomainError(
        "NOT_YOUR_TASK",
        "Only the member who asked, or an owner or admin, can cancel this task",
        HttpStatus.FORBIDDEN,
      );
    const now = new Date();
    const res = await this.store
      .collection(agentTasks)
      .updateOne(
        { id, status: t.status },
        {
          $set: {
            status: "CANCELLED",
            finishedAt: now,
            updatedAt: now,
            leaseUntil: null,
          },
        },
      );
    if (res.matched !== 1)
      throw new DomainError(
        "TASK_CHANGED",
        "The task changed while you looked at it: reload and try again",
        HttpStatus.CONFLICT,
      );
    await this.event(id, "CANCELLED", actor.id, `Cancelled: ${reason}`, {
      reason,
    });
    await this.logAudit(
      org.id,
      actor.id,
      "agent_task.cancelled",
      "agent_task",
      id,
      { number: t.number, reason },
    );
    this.wakeHook?.();
    return this.get(org, id);
  }

  // -------------------------------------------------------------------------------------------
  // Proposals and human approval (AGENT-050, AGENT-059)

  async decide(
    org: OrgContext,
    actor: Actor,
    proposalId: string,
    input: { decision: "APPROVE" | "REJECT"; note: string | null },
  ) {
    const p = await this.store.collection(agentProposals).findById(proposalId);
    if (!p) throw new NotFoundException("No such proposal");
    if (p.status !== "PENDING")
      throw new DomainError(
        "PROPOSAL_DECIDED",
        "This proposal was already decided",
        HttpStatus.CONFLICT,
      );
    if (!hasPermission(org.role, p.permission as Permission)) {
      throw new DomainError(
        "APPROVAL_NOT_ALLOWED",
        `Approving this needs the ${p.permission} permission, which your role does not have`,
        HttpStatus.FORBIDDEN,
      );
    }
    const now = new Date();
    if (input.decision === "REJECT") {
      if (!input.note?.trim())
        throw new DomainError(
          "REASON_NEEDED",
          "Say why you reject it",
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
      const res = await this.store
        .collection(agentProposals)
        .updateOne(
          { id: p.id, status: "PENDING" },
          {
            $set: {
              status: "REJECTED",
              decidedById: actor.id,
              decidedAt: now,
              note: input.note.trim(),
            },
          },
        );
      if (res.matched !== 1)
        throw new DomainError(
          "PROPOSAL_DECIDED",
          "This proposal was already decided",
          HttpStatus.CONFLICT,
        );
      await this.event(
        p.taskId,
        "REJECTED",
        actor.id,
        `Rejected "${p.title}": ${input.note.trim()}`,
        { proposalId: p.id, kind: p.kind, risk: p.risk },
      );
      await this.logAudit(
        org.id,
        actor.id,
        "agent_proposal.rejected",
        "agent_proposal",
        p.id,
        {
          taskId: p.taskId,
          kind: p.kind,
          risk: p.risk,
          title: p.title,
          reason: input.note.trim(),
        },
      );
      return this.get(org, p.taskId);
    }
    const outcome = await this.carryOut(
      org,
      p,
      actor.id,
      input.note?.trim() || null,
    );
    const res = await this.store
      .collection(agentProposals)
      .updateOne(
        { id: p.id, status: "PENDING" },
        {
          $set: {
            status: outcome.ok ? "EXECUTED" : "FAILED",
            decidedById: actor.id,
            decidedAt: now,
            note: input.note?.trim() || null,
            outcome: outcome.outcome,
          },
        },
      );
    if (res.matched !== 1)
      throw new DomainError(
        "PROPOSAL_DECIDED",
        "This proposal was already decided",
        HttpStatus.CONFLICT,
      );
    await this.event(
      p.taskId,
      "APPROVED",
      actor.id,
      `Approved "${p.title}": ${outcome.outcome.message}`,
      {
        proposalId: p.id,
        kind: p.kind,
        risk: p.risk,
        ok: outcome.ok,
        outcome: outcome.outcome,
      },
    );
    await this.logAudit(
      org.id,
      actor.id,
      "agent_proposal.approved",
      "agent_proposal",
      p.id,
      {
        taskId: p.taskId,
        kind: p.kind,
        risk: p.risk,
        title: p.title,
        ok: outcome.ok,
        outcome: outcome.outcome,
      },
    );
    if (!outcome.ok)
      throw new DomainError(
        "PROPOSAL_FAILED",
        outcome.outcome.message,
        HttpStatus.CONFLICT,
      );
    return this.get(org, p.taskId);
  }

  /**
   * Carries a proposal out: a follow-up task, a receipt request, or, for a high-risk one, a task
   * for the approving person to do it themselves. The agent never moves money, posts or writes to
   * a customer or vendor (AGENT-059).
   */
  private async carryOut(
    org: OrgContext,
    p: AgentProposalDoc,
    actorId: string | null,
    note: string | null,
  ): Promise<{
    ok: boolean;
    outcome: { kind: string; id: string | null; message: string };
  }> {
    const agentName = isWorkforceAgent(p.agent)
      ? WORKFORCE_AGENTS[p.agent].name
      : "AI agent";
    const description = [
      `Proposed by the ${agentName.toLowerCase()}.`,
      p.link ? `Open: ${p.link}` : null,
      note,
    ]
      .filter(Boolean)
      .join("\n");
    try {
      if (p.kind === "FOLLOW_UP_TASK") {
        const role = (p.role ?? "ACCOUNTANT") as
          "OWNER" | "ADMIN" | "ACCOUNTANT" | "APPROVER";
        const t = await this.prisma.$transaction((tx) =>
          this.tasks.createInTx(tx, org.id, {
            title: p.title,
            description,
            assignTo: { role },
            dueDate: null,
            createdById: actorId,
            source: "AI_AGENT",
          }),
        );
        return {
          ok: true,
          outcome: {
            kind: "TASK",
            id: t.id,
            message: `Task created for ${role.toLowerCase()}s`,
          },
        };
      }
      if (p.kind === "RECEIPT_REQUEST") {
        if (!actorId || !p.claimId)
          return {
            ok: false,
            outcome: {
              kind: "RECEIPT_REQUEST",
              id: null,
              message: "No member to ask on behalf of",
            },
          };
        const m = await this.membership(org.id, actorId);
        if (!m || !hasPermission(m.role, "expenses.reimburse"))
          return {
            ok: false,
            outcome: {
              kind: "RECEIPT_REQUEST",
              id: null,
              message:
                "The member it would ask for can no longer ask for receipts",
            },
          };
        await this.receipts.ask(
          { ...org, role: m.role },
          { id: actorId },
          p.claimId,
          note ?? `Asked by the ${agentName.toLowerCase()}.`,
        );
        return {
          ok: true,
          outcome: {
            kind: "RECEIPT_REQUEST",
            id: p.claimId,
            message: "Receipt asked for",
          },
        };
      }
      if (!actorId)
        return {
          ok: false,
          outcome: {
            kind: "TASK",
            id: null,
            message: "High-risk actions need a person",
          },
        };
      const t = await this.prisma.$transaction((tx) =>
        this.tasks.createInTx(tx, org.id, {
          title: p.title,
          description,
          assignTo: { userId: actorId },
          dueDate: null,
          createdById: actorId,
          source: "AI_AGENT",
        }),
      );
      return {
        ok: true,
        outcome: {
          kind: "TASK",
          id: t.id,
          message: "Handed to the approver as a task: they do it themselves",
        },
      };
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      return {
        ok: false,
        outcome: { kind: p.kind, id: null, message: message.slice(0, 300) },
      };
    }
  }

  // -------------------------------------------------------------------------------------------
  // The runner

  /** Why no agent may run in this organisation now, if anything: a platform or emergency stop. */
  private async stopped(
    orgId: string,
  ): Promise<{ code: string; message: string } | null> {
    const platform = await this.aiControl.platformShutdown();
    if (platform)
      return {
        code: "AI_SHUTDOWN",
        message: `AI is stopped across Talk2Tax: ${platform.reason}`,
      };
    const s = await this.prisma.copilotSettings.findUnique({
      where: { orgId },
    });
    if (s && !s.enabled && s.offReason)
      return {
        code: "AI_STOPPED",
        message: `AI was stopped for this organisation: ${s.offReason}`,
      };
    return null;
  }

  /**
   * One pass over every organisation: waiting tasks whose dependencies finished are queued (or
   * handed to a person when one of them did not finish); then queued tasks, retries that are due
   * and tasks left by a stopped worker are run one at a time. A task is taken with a lease in one
   * conditional write, and is held back while another running task touches the same thing.
   */
  async runWaiting(max = 20): Promise<number> {
    await this.promoteWaiting();
    let ran = 0;
    const skipped = new Set<string>();
    for (let i = 0; i < max; i++) {
      const now = new Date();
      const due = {
        id: { $nin: [...skipped] },
        $or: [
          { status: "QUEUED" },
          { status: "RETRYING", nextAttemptAt: { $lte: now } },
          { status: "RUNNING", leaseUntil: { $lt: now } },
        ],
      };
      const next = await runAsSystem(() =>
        this.store
          .collection(agentTasks)
          .findOne(due, { sort: { createdAt: 1 } }),
      );
      if (!next) break;
      const held = await runInOrg(next.orgId, async () => {
        const running = await this.store
          .collection(agentTasks)
          .find(
            { status: "RUNNING", leaseUntil: { $gte: now } },
            { projection: { id: 1, number: 1, resources: 1 } },
          );
        const clash = conflictingTasks(next, running);
        if (clash.length) {
          const last = (
            await this.store
              .collection(agentTaskEvents)
              .find({ taskId: next.id }, { sort: { at: -1 }, limit: 1 })
          )[0];
          if (last?.type !== "HELD_FOR_CONFLICT") {
            await this.event(
              next.id,
              "HELD_FOR_CONFLICT",
              null,
              `Held until ${clash.map((c) => ref(c.number)).join(", ")} finishes: it works on the same ${next.resources.filter((r) => clash.some((c) => c.resources.includes(r))).join(", ")}`,
              { with: clash.map((c) => c.id) },
            );
          }
          return true;
        }
        return false;
      });
      if (held) {
        skipped.add(next.id);
        continue;
      }
      const attempts = next.attempts + 1;
      const taken = await runInOrg(next.orgId, () =>
        this.store
          .collection(agentTasks)
          .updateOne(
            { id: next.id, status: next.status, attempts: next.attempts },
            {
              $set: {
                status: "RUNNING",
                attempts,
                leaseUntil: new Date(now.getTime() + LEASE_MS),
                startedAt: next.startedAt ?? now,
                updatedAt: now,
                nextAttemptAt: null,
              },
            },
          ),
      );
      if (taken.matched !== 1) continue;
      await runInOrg(next.orgId, () => this.runOne(next, attempts));
      ran++;
    }
    return ran;
  }

  private async promoteWaiting() {
    const waiting = await runAsSystem(() =>
      this.store
        .collection(agentTasks)
        .find({ status: "WAITING" }, { sort: { createdAt: 1 }, limit: 100 }),
    );
    for (const t of waiting) {
      await runInOrg(t.orgId, async () => {
        const deps = await this.store
          .collection(agentTasks)
          .find(
            { id: { $in: t.dependsOn } },
            { projection: { id: 1, number: 1, status: 1 } },
          );
        const st = dependencyState(
          deps.map((d) => ({ id: d.id, status: d.status })),
        );
        if (st.state === "READY") {
          const res = await this.store
            .collection(agentTasks)
            .updateOne(
              { id: t.id, status: "WAITING" },
              { $set: { status: "QUEUED", updatedAt: new Date() } },
            );
          if (res.matched === 1)
            await this.event(
              t.id,
              "QUEUED",
              null,
              "Every task it waited on is done: queued to run",
              {},
            );
        } else if (st.state === "BLOCKED") {
          const names = deps
            .filter((d) => st.blockedBy.includes(d.id))
            .map((d) => ref(d.number));
          await this.escalate(
            t,
            "WAITING",
            `It waited on ${names.join(", ")}, which did not finish`,
            "DEPENDENCY_BLOCKED",
          );
        }
      });
    }
  }

  /** Runs one task the worker holds, as the member who asked for it (AGENT-044). */
  private async runOne(t: AgentTaskDoc, attempt: number) {
    await this.event(
      t.id,
      "STARTED",
      null,
      `Attempt ${attempt} of ${t.maxAttempts} started`,
      { attempt },
    );
    try {
      if (!isWorkforceAgent(t.agent))
        throw new AgentError("BAD_INPUT", "This agent is no longer available");
      const def = WORKFORCE_AGENTS[t.agent];
      const stop = await this.stopped(t.orgId);
      if (stop) throw new AgentError(stop.code, stop.message);
      const setting = await this.settingOf(t.agent);
      if (!setting.enabled)
        throw new AgentError(
          "AGENT_OFF",
          `The ${def.name.toLowerCase()} was turned off`,
        );
      const m = await this.membership(t.orgId, t.requestedById);
      if (!m)
        throw new AgentError(
          "MEMBER_REMOVED",
          "The member who asked is no longer in the organisation",
        );
      if (!hasPermission(m.role, def.permission as Permission))
        throw new AgentError(
          "PERMISSION_LOST",
          `The member who asked no longer has the ${def.permission} permission`,
        );
      const org = await this.orgContext(t.orgId, m.role);
      enterUser(t.requestedById);
      let report: AgentReport;
      try {
        report = await this.readers.readers[t.agent](org, await this.asUser(t.requestedById));
      } catch (e) {
        if (e instanceof AgentError) throw e;
        const forbidden =
          (e instanceof DomainError && e.status === HttpStatus.FORBIDDEN) ||
          (e as { status?: number })?.status === HttpStatus.FORBIDDEN;
        throw new AgentError(
          forbidden
            ? "PERMISSION_LOST"
            : e instanceof DomainError
              ? e.code
              : "READ_FAILED",
          e instanceof Error ? e.message : String(e),
        );
      }
      const now = new Date();
      const res = await this.store
        .collection(agentTasks)
        .updateOne(
          { id: t.id, status: "RUNNING" },
          {
            $set: {
              status: "DONE",
              result: { ...report, findings: report.findings },
              finishedAt: now,
              updatedAt: now,
              leaseUntil: null,
              lastError: null,
            },
          },
        );
      if (res.matched !== 1) return; // cancelled or taken over meanwhile
      const c = severityCounts(report.findings);
      await this.event(t.id, "FINISHED", null, report.summary, {
        findings: report.findings.length,
        high: c.HIGH,
        medium: c.MEDIUM,
        low: c.LOW,
        sources: report.sources,
        skipped: report.skipped,
      });
      await this.propose(org, t, report.findings, setting.level);
    } catch (e) {
      const code = e instanceof AgentError ? e.code : "READ_FAILED";
      const message = (e instanceof Error ? e.message : String(e)).slice(
        0,
        500,
      );
      await this.fail(t, attempt, code, message);
    }
  }

  private async fail(
    t: AgentTaskDoc,
    attempt: number,
    code: string,
    message: string,
  ) {
    const now = new Date();
    await this.event(
      t.id,
      "FAILED",
      null,
      `Attempt ${attempt} failed: ${message}`,
      { attempt, code },
    );
    const plan = retryPlan(code, attempt, t.maxAttempts, now);
    if (plan.retry) {
      const res = await this.store
        .collection(agentTasks)
        .updateOne(
          { id: t.id, status: "RUNNING" },
          {
            $set: {
              status: "RETRYING",
              nextAttemptAt: plan.at,
              leaseUntil: null,
              lastError: { code, message },
              updatedAt: now,
            },
          },
        );
      if (res.matched === 1)
        await this.event(
          t.id,
          "RETRY_SCHEDULED",
          null,
          `Will try again in ${plan.waitSeconds} seconds`,
          { at: plan.at.toISOString(), waitSeconds: plan.waitSeconds },
        );
      return;
    }
    await this.store
      .collection(agentTasks)
      .updateOne(
        { id: t.id, status: "RUNNING" },
        { $set: { lastError: { code, message }, updatedAt: now } },
      );
    await this.escalate(
      { ...t, status: "RUNNING" },
      "RUNNING",
      `${plan.reason}: ${message}`,
      code,
    );
  }

  /** Hands a task to a person (AGENT-049): a task for owners and admins, and the task marked ESCALATED. */
  private async escalate(
    t: AgentTaskDoc,
    from: AgentTaskStatus,
    reason: string,
    code: string,
  ) {
    const def = isWorkforceAgent(t.agent) ? WORKFORCE_AGENTS[t.agent] : null;
    const human = await this.prisma.$transaction((tx) =>
      this.tasks.createInTx(tx, t.orgId, {
        title: `Agent task ${ref(t.number)} needs a person: ${t.title}`.slice(
          0,
          200,
        ),
        description: `The ${def?.name.toLowerCase() ?? "agent"} could not finish: ${reason}. Open AI workforce to see its history.`,
        assignTo: { role: "ADMIN" },
        dueDate: null,
        createdById: null,
        source: "AI_AGENT",
      }),
    );
    const now = new Date();
    const res = await this.store
      .collection(agentTasks)
      .updateOne(
        { id: t.id, status: from },
        {
          $set: {
            status: "ESCALATED",
            escalation: {
              reason: reason.slice(0, 500),
              humanTaskId: human.id,
              at: now,
            },
            finishedAt: now,
            updatedAt: now,
            leaseUntil: null,
          },
        },
      );
    if (res.matched !== 1) return;
    await this.event(
      t.id,
      "ESCALATED",
      null,
      `Handed to owners and admins: ${reason}`,
      { code, humanTaskId: human.id },
    );
    await this.logAudit(
      t.orgId,
      null,
      "agent_task.escalated",
      "agent_task",
      t.id,
      {
        number: t.number,
        agent: t.agent,
        code,
        reason: reason.slice(0, 500),
        humanTaskId: human.id,
      },
    );
  }

  /**
   * Records what the agent proposes for its findings, each gated by its level (AGENT-055/057/058)
   * and the high-risk rule (AGENT-059). A proposal on something another open or recent proposal
   * already covers is marked as a conflict instead (AGENT-045). Those the gate allows run now.
   */
  private async propose(
    org: OrgContext,
    t: AgentTaskDoc,
    findings: AgentFinding[],
    level: WorkforceLevel,
  ) {
    const today = todayIst();
    const auths = await this.activeAuthorisations(today);
    const since = new Date(Date.now() - REPEAT_DAYS * 86_400_000);
    const dayStart = new Date(`${today}T00:00:00+05:30`);
    for (const f of findings) {
      for (const p of f.proposals ?? []) {
        const k = ACTION_KINDS[p.kind];
        const permission = approvalPermission(p);
        const clash = await this.store.collection(agentProposals).findOne({
          target: p.target,
          kind: p.kind,
          $or: [
            { status: "PENDING" },
            { status: "EXECUTED", createdAt: { $gte: since } },
          ],
        });
        const usedToday =
          p.kind === "RECEIPT_REQUEST"
            ? (
                await this.store
                  .collection(agentProposals)
                  .find(
                    {
                      agent: t.agent,
                      kind: p.kind,
                      status: "EXECUTED",
                      decidedById: null,
                      createdAt: { $gte: dayStart },
                    },
                    { projection: { id: 1 } },
                  )
              ).length
            : 0;
        const gate = gateProposal(p, {
          agent: t.agent,
          level,
          authorisations: auths,
          usedToday,
          today,
        });
        const doc = await this.store.collection(agentProposals).insertOne({
          taskId: t.id,
          agent: t.agent,
          findingKey: f.key,
          kind: p.kind,
          risk: k.risk,
          title: p.title.slice(0, 300),
          target: p.target.slice(0, 300),
          permission,
          claimId: p.claimId ?? null,
          role: p.role ?? null,
          link: p.link ?? null,
          amount: p.amount ?? null,
          confidence: p.confidence ?? null,
          status: clash ? "CONFLICT" : "PENDING",
          gate: { ...gate, level },
          decidedById: null,
          decidedAt: null,
          note: clash
            ? `Already covered by a proposal from another task`
            : null,
          outcome: null,
          createdAt: new Date(),
        });
        if (clash) {
          await this.event(
            t.id,
            "PROPOSAL_CONFLICT",
            null,
            `Not proposed again: "${p.title}" is already covered by another proposal`,
            { proposalId: doc.id, with: clash.id, target: p.target },
          );
          continue;
        }
        await this.event(
          t.id,
          "PROPOSED",
          null,
          `${k.label} (${ACTION_RISK_LABEL[k.risk].toLowerCase()}): ${p.title}. ${gate.rule}`,
          {
            proposalId: doc.id,
            kind: p.kind,
            risk: k.risk,
            decision: gate.decision,
            rule: gate.rule,
            level,
          },
        );
        if (gate.decision !== "EXECUTE") continue;
        await this.executeOnOwn(org, t, doc, auths);
      }
    }
  }

  /** Carries out a proposal the gate allows, without a person's click. Never a high-risk one. */
  private async executeOnOwn(
    org: OrgContext,
    t: AgentTaskDoc,
    p: AgentProposalDoc,
    auths: ActionAuthorisation[],
  ) {
    if (p.risk === "HIGH") return;
    // A receipt request is asked for on behalf of the owner or admin who authorised it.
    let actorId: string | null = null;
    if (p.kind === "RECEIPT_REQUEST") {
      const a = await this.store
        .collection(agentAuthorisations)
        .findOne({
          agent: t.agent,
          kind: "RECEIPT_REQUEST",
          revokedAt: null,
          expiresOn: { $gte: todayIst() },
        });
      if (!a || !auths.length) return;
      actorId = a.grantedById;
    }
    const outcome = await this.carryOut(org, p, actorId, null);
    const res = await this.store
      .collection(agentProposals)
      .updateOne(
        { id: p.id, status: "PENDING" },
        {
          $set: {
            status: outcome.ok ? "EXECUTED" : "FAILED",
            outcome: outcome.outcome,
            decidedAt: new Date(),
          },
        },
      );
    if (res.matched !== 1) return;
    await this.event(
      t.id,
      "EXECUTED",
      null,
      `${outcome.ok ? "Done" : "Could not do it"}: ${p.title}. ${outcome.outcome.message}`,
      {
        proposalId: p.id,
        kind: p.kind,
        ok: outcome.ok,
        outcome: outcome.outcome,
        rule: p.gate.rule,
        onBehalfOf: actorId,
      },
    );
    await this.logAudit(
      t.orgId,
      actorId,
      "agent_proposal.executed",
      "agent_proposal",
      p.id,
      {
        taskId: t.id,
        agent: t.agent,
        kind: p.kind,
        risk: p.risk,
        title: p.title,
        rule: p.gate.rule,
        ok: outcome.ok,
        outcome: outcome.outcome,
      },
    );
  }

  // -------------------------------------------------------------------------------------------
  // Helpers

  private async membership(orgId: string, userId: string) {
    const m = await this.prisma.membership.findFirst({
      where: { orgId, userId },
      select: { role: true, userId: true },
    });
    return m ? { role: m.role as RoleName, userId: m.userId } : null;
  }

  private async orgContext(orgId: string, role: RoleName): Promise<OrgContext> {
    const o = await this.prisma.organization.findUnique({
      where: { id: orgId },
      select: { functionalCurrency: true, fiscalYearStartMonth: true },
    });
    if (!o) throw new AgentError("BAD_INPUT", "The organisation was not found");
    return {
      id: orgId,
      role,
      functionalCurrency: o.functionalCurrency,
      fiscalYearStartMonth: o.fiscalYearStartMonth,
    };
  }

  /** The member who asked, as the modules that need a signed-in person expect them. */
  private async asUser(id: string): Promise<AuthUser> {
    const u = await this.store.collection(users).findOne({ id });
    return { id, email: u?.email ?? "", name: u?.name ?? u?.email ?? "A member", platformRole: null };
  }

  private async names(ids: string[]) {
    const uniq = [...new Set(ids.filter(Boolean))];
    const list = uniq.length
      ? await this.store.collection(users).find({ id: { $in: uniq } })
      : [];
    return new Map(list.map((u) => [u.id, u.name ?? u.email]));
  }

  private async event(
    taskId: string,
    type: AgentTaskEventDoc["type"],
    byId: string | null,
    message: string,
    data: Record<string, unknown>,
  ) {
    await this.store
      .collection(agentTaskEvents)
      .insertOne({
        taskId,
        type,
        byId,
        message: message.slice(0, 1000),
        data,
        at: new Date(),
      });
  }

  private logAudit(
    orgId: string,
    actorId: string | null,
    action: string,
    entityType: string,
    entityId: string,
    data: Record<string, unknown>,
  ) {
    return this.prisma.$transaction((tx) =>
      this.audit.append(tx, {
        orgId,
        actorId,
        action,
        entityType,
        entityId,
        data,
      }),
    );
  }
}

export function ref(n: number) {
  return `AT-${String(n).padStart(4, "0")}`;
}
