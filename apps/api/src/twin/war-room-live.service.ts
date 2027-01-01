import type Anthropic from "@anthropic-ai/sdk";
import { HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import {
  checkScenarioBrief,
  presentPeople,
  roomFingerprint,
  SCENARIO_BRIEF_PROMPT_VERSION,
  scenarioBriefFacts,
  type RoomState,
  type TwinInsights,
  type TwinResult,
} from "@talk2tax/accounting-engine";
import { AiControlService } from "../ai-control/ai-control.service";
import { aiProviderError } from "../ai-control/provider-error";
import { AuditService } from "../audit/audit.service";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { AppConfig, CONFIG } from "../config";
import type { CopilotRequest, CopilotTool } from "../copilot/copilot.model";
import {
  twinAiBriefs,
  twinPresence,
  type TwinAiBriefDoc,
} from "../db/collections/war-room";
import { IntegrationsService } from "../integrations/integrations.service";
import { TwinService } from "./twin.service";

type Actor = { id: string };
const MAX_TOKENS = 2000;

/**
 * The war room, live (WAR-001): who has a scenario open and who is editing, and the room's state
 * so each page can tell what others changed since it loaded. And written briefs (WAR-016): the AI
 * writes a summary, recommendations and risks from the scenario's own figures and tested
 * suggestions; parts that quote other numbers are left out.
 */
@Injectable()
export class WarRoomLiveService {
  private readonly log = new Logger("WarRoomLive");

  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly twin: TwinService,
    private readonly audit: AuditService,
    private readonly guard: AiControlService,
    private readonly integrations: IntegrationsService,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  private async scenario(orgId: string, id: string) {
    const s = await this.prisma.twinScenario.findFirst({
      where: { id, orgId },
    });
    if (!s)
      throw new DomainError(
        "NOT_FOUND",
        "Scenario not found",
        HttpStatus.NOT_FOUND,
      );
    return s;
  }

  private async names(ids: string[]) {
    const list = [...new Set(ids)];
    const users = list.length
      ? await this.prisma.user.findMany({
          where: { id: { in: list } },
          select: { id: true, name: true },
        })
      : [];
    return Object.fromEntries(users.map((u) => [u.id, u.name])) as Record<
      string,
      string
    >;
  }

  /** The room's state as others could see it: version, status and notes. */
  async state(orgId: string, id: string) {
    const s = await this.scenario(orgId, id);
    const notes = await this.prisma.twinScenarioNote.findMany({
      where: { orgId, scenarioId: id },
      select: { id: true, authorId: true, resolvedAt: true },
    });
    const state: RoomState = {
      version: s.version,
      status: s.status as RoomState["status"],
      updatedById: s.updatedById,
      notes: notes.map((n) => ({
        id: n.id,
        authorId: n.authorId,
        resolved: !!n.resolvedAt,
      })),
    };
    return {
      ...state,
      fingerprint: roomFingerprint(state),
      updatedAt: s.updatedAt.toISOString(),
    };
  }

  /** Says "I am here" (and whether this page holds unsaved edits); answers who else is, and the room's state. */
  async heartbeat(orgId: string, actor: Actor, id: string, editing: boolean) {
    const state = await this.state(orgId, id);
    const now = new Date();
    await this.store
      .collection(twinPresence)
      .updateOne(
        { scenarioId: id, userId: actor.id },
        { $set: { editing, seenAt: now }, $setOnInsert: { since: now } },
        { upsert: true },
      );
    return this.room(orgId, actor, id, state, now);
  }

  /** Who has the scenario open, without saying "I am here". */
  async presence(orgId: string, actor: Actor, id: string) {
    return this.room(orgId, actor, id, await this.state(orgId, id), new Date());
  }

  private async room(
    orgId: string,
    actor: Actor,
    id: string,
    state: Awaited<ReturnType<WarRoomLiveService["state"]>>,
    now: Date,
  ) {
    const marks = await this.store
      .collection(twinPresence)
      .find({ scenarioId: id });
    const names = await this.names([
      ...marks.map((m) => m.userId),
      state.updatedById,
      ...state.notes.map((n) => n.authorId),
    ]);
    return {
      people: presentPeople(marks, names, now, actor.id),
      state,
      names,
      pollSeconds: 5,
    };
  }

  /** Leaving the page: this person no longer counts as present. */
  async leave(orgId: string, actor: Actor, id: string) {
    await this.scenario(orgId, id);
    await this.store
      .collection(twinPresence)
      .deleteOne({ scenarioId: id, userId: actor.id });
    return { left: true };
  }

  // -------------------------------------------------------------------------------------------
  // Written briefs

  private briefView(
    b: TwinAiBriefDoc,
    version: number,
    names: Record<string, string>,
  ) {
    return {
      id: b.id,
      version: b.version,
      current: b.version === version,
      summary: b.summary,
      recommendations: b.recommendations,
      risks: b.risks,
      issues: b.issues,
      model: b.model,
      createdBy: names[b.createdById] ?? null,
      createdAt: b.createdAt.toISOString(),
    };
  }

  /** The latest brief on the scenario (null if none), saying whether it describes the current version. */
  async latestBrief(orgId: string, id: string) {
    const s = await this.scenario(orgId, id);
    const b = await this.store
      .collection(twinAiBriefs)
      .findOne({ scenarioId: id }, { sort: { createdAt: -1 } });
    const ai = await this.integrations.ai(orgId);
    const block = await this.guard.check(orgId, "COPILOT");
    const available = !!ai.model && !block;
    const reason = !ai.model
      ? "AI is not set up. An owner or admin can add a key in Settings → Integrations."
      : (block?.message ?? null);
    return {
      brief: b
        ? this.briefView(b, s.version, await this.names([b.createdById]))
        : null,
      ai: { available, reason },
    };
  }

  /** Asks the AI for a brief on the scenario as saved, re-run against today's actuals. */
  async writeBrief(orgId: string, actor: Actor, id: string) {
    const s = await this.scenario(orgId, id);
    await this.guard.assert(orgId, "COPILOT");
    const ai = await this.integrations.ai(orgId);
    if (!ai.model)
      throw new DomainError(
        "AI_NOT_CONFIGURED",
        "AI is not set up. An owner or admin can add a key in Settings → Integrations.",
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    const full = await this.twin.get(orgId, id);
    const result = full.result as unknown as TwinResult & {
      insights?: TwinInsights;
      currency: string;
    };
    const base = full.baseline
      .projection as unknown as TwinResult["projection"];
    const changes = full.scenario.drivers.length
      ? result.assumptions.slice(-full.scenario.drivers.length)
      : [];
    const facts = scenarioBriefFacts({
      name: full.scenario.name,
      description: full.scenario.description ?? null,
      currency: result.currency,
      horizonMonths: full.scenario.horizonMonths,
      result,
      baseline: {
        netProfit: base.totals.netProfit,
        closingCash: base.closingCash,
      },
      changes,
    });
    const codes = (result.insights?.suggestions ?? []).map((x) => x.code);
    const system = [
      "You brief the owners and managers of a business on a what-if scenario from its financial digital twin, to help them decide. Plain, direct sentences; no headings, lists or markdown inside the texts; no greetings.",
      "Use only the facts below. Quote figures exactly as they appear there; never calculate new figures such as percentages, differences or growth rates, never estimate or round. Every figure is hypothetical: do not present any as certain.",
      "Recommend only moves that follow from the facts. When a recommendation is one of the suggested next moves, give its code (such as FUND_GAP) in suggestion; the suggested moves were tested by re-running the model, other ideas were not, so say so for those.",
      "Do not give tax, legal or investment advice beyond what the facts say; suggest checking with an adviser where it matters.",
      "",
      "Facts:",
      facts,
      "",
      "Answer only by calling write_brief.",
    ].join("\n");
    const tool = {
      name: "write_brief",
      description:
        "A brief on the scenario: a summary, up to four recommendations and up to four risks.",
      input_schema: {
        type: "object",
        properties: {
          summary: {
            type: "string",
            description:
              "What the scenario does to profit and cash, in at most 100 words.",
          },
          recommendations: {
            type: "array",
            maxItems: 4,
            items: {
              type: "object",
              properties: {
                text: { type: "string" },
                suggestion: {
                  type: ["string", "null"],
                  description:
                    "The code of the suggested next move this is, or null",
                },
              },
              required: ["text"],
            },
          },
          risks: { type: "array", maxItems: 4, items: { type: "string" } },
        },
        required: ["summary", "recommendations", "risks"],
      },
    } as CopilotTool;
    const asked = `Brief on scenario ${s.name}, version ${s.version}`;
    let res: Anthropic.Beta.Messages.BetaMessage;
    try {
      res = await ai.model.send(
        {
          model: ai.modelName,
          metadata: { user_id: actor.id },
          max_tokens: MAX_TOKENS,
          system,
          tools: [tool],
          tool_choice: { type: "tool", name: "write_brief" },
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: "Write the brief on this scenario." },
              ],
            },
          ],
        } as CopilotRequest,
        {
          signal: AbortSignal.timeout(
            this.config.COPILOT_TURN_TIMEOUT_SECONDS * 1000,
          ),
        },
      );
    } catch (e) {
      const err = aiProviderError(e, this.log, "War room brief");
      await this.auditFailure(
        orgId,
        actor,
        id,
        s.version,
        err.code,
        ai.modelName,
      );
      throw new DomainError(err.code, err.message, HttpStatus.BAD_GATEWAY);
    }
    const use = res.content.find(
      (b): b is Anthropic.Beta.Messages.BetaToolUseBlock =>
        b.type === "tool_use" && b.name === "write_brief",
    );
    if (res.stop_reason === "refusal" || !use) {
      const code = res.stop_reason === "refusal" ? "REFUSED" : "NO_PROPOSAL";
      await this.auditFailure(orgId, actor, id, s.version, code, res.model);
      throw new DomainError(
        code,
        code === "REFUSED"
          ? "The AI model declined this request."
          : "The AI model did not answer in the expected form. Try again.",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    const checked = checkScenarioBrief(
      use.input as Record<string, unknown>,
      facts,
      codes,
    );
    if (
      !checked.summary &&
      !checked.recommendations.length &&
      !checked.risks.length
    ) {
      await this.auditFailure(
        orgId,
        actor,
        id,
        s.version,
        "UNUSABLE",
        res.model,
      );
      throw new DomainError(
        "BRIEF_UNUSABLE",
        `The AI's brief could not be used: ${checked.issues.join("; ")}. Ask again.`,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    const doc = await this.prisma.$transaction(async (tx) => {
      const d = await this.store
        .collection(twinAiBriefs)
        .insertOne({
          scenarioId: id,
          version: s.version,
          ...checked,
          model: res.model,
          promptVersion: SCENARIO_BRIEF_PROMPT_VERSION,
          createdById: actor.id,
          createdAt: new Date(),
        });
      await this.audit.append(tx, {
        orgId,
        actorId: actor.id,
        action: "twin_scenario.brief_written",
        entityType: "twin_scenario",
        entityId: id,
        data: {
          briefId: d.id,
          version: s.version,
          model: res.model,
          promptVersion: SCENARIO_BRIEF_PROMPT_VERSION,
          leftOut: checked.issues.length,
          asked,
        },
      });
      return d;
    });
    return {
      brief: this.briefView(doc, s.version, await this.names([actor.id])),
    };
  }

  private async auditFailure(
    orgId: string,
    actor: Actor,
    id: string,
    version: number,
    code: string,
    model: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      await this.audit.append(tx, {
        orgId,
        actorId: actor.id,
        action: "twin_scenario.brief_failed",
        entityType: "twin_scenario",
        entityId: id,
        data: {
          version,
          errorCode: code,
          model,
          promptVersion: SCENARIO_BRIEF_PROMPT_VERSION,
        },
      });
    });
  }
}
