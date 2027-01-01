import type Anthropic from '@anthropic-ai/sdk';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { checkRecoveryBrief, RECOVERY_BRIEF_PROMPT_VERSION, recoveryBriefFacts, recoveryPlanFingerprint, type RecoveryBriefAction, type RecoveryOption, type RecoveryPlanForecast } from '@talk2tax/accounting-engine';
import { AiControlService } from '../ai-control/ai-control.service';
import { aiProviderError } from '../ai-control/provider-error';
import { AuditService } from '../audit/audit.service';
import { todayIst } from '../cash-flow/cash-flow.service';
import { DocumentStoreService } from '../common/document-store.service';
import { DomainError } from '../common/errors';
import { PrismaService } from '../common/prisma.service';
import { AppConfig, CONFIG } from '../config';
import type { CopilotRequest, CopilotTool } from '../copilot/copilot.model';
import { recoveryAiBriefs, type RecoveryAiBriefDoc } from '../db/collections/recovery-briefs';
import { IntegrationsService } from '../integrations/integrations.service';
import { RecoveryService } from './recovery.service';

type Actor = { id: string };
const MAX_TOKENS = 2000;
const NOT_SET_UP = 'AI is not set up. An owner or admin can add a key in Settings → Integrations.';

/**
 * AI-assisted recovery (RECOV-001): the AI writes a brief on a recovery plan (a summary, the next
 * steps in order and the risks) from the plan's own forecast, actions and remaining options. Parts
 * that quote numbers not in the plan are left out. Advice only: nothing in the plan changes.
 */
@Injectable()
export class RecoveryBriefService {
  private readonly log = new Logger('RecoveryBrief');

  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly recovery: RecoveryService,
    private readonly audit: AuditService,
    private readonly guard: AiControlService,
    private readonly integrations: IntegrationsService,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  private fingerprintOf(actions: { id: string; status: string; ownerId: string | null; dueDate: string | null }[]) {
    return recoveryPlanFingerprint(actions.map((a) => ({ id: a.id, status: a.status as RecoveryBriefAction['status'], owner: a.ownerId, dueDate: a.dueDate })));
  }

  private async view(b: RecoveryAiBriefDoc, fingerprint: string) {
    const by = await this.prisma.user.findFirst({ where: { id: b.createdById }, select: { name: true } });
    return { id: b.id, current: b.fingerprint === fingerprint, summary: b.summary, steps: b.steps, risks: b.risks, issues: b.issues, model: b.model, createdBy: by?.name ?? null, createdAt: b.createdAt.toISOString() };
  }

  /** The latest brief on the plan (null if none), saying whether the plan has changed since. */
  async latest(orgId: string, planId: string) {
    const plan = await this.recovery.get(orgId, planId);
    const b = await this.store.collection(recoveryAiBriefs).findOne({ planId }, { sort: { createdAt: -1 } });
    const ai = await this.integrations.ai(orgId);
    const block = await this.guard.check(orgId, 'COPILOT');
    return { brief: b ? await this.view(b, this.fingerprintOf(plan.actions)) : null, ai: { available: !!ai.model && !block, reason: !ai.model ? NOT_SET_UP : block?.message ?? null } };
  }

  /** Asks the AI for a brief on the plan as it stands, against today's books. */
  async write(orgId: string, actor: Actor, planId: string) {
    const plan = await this.recovery.get(orgId, planId);
    await this.guard.assert(orgId, 'COPILOT');
    const ai = await this.integrations.ai(orgId);
    if (!ai.model) throw new DomainError('AI_NOT_CONFIGURED', NOT_SET_UP, HttpStatus.SERVICE_UNAVAILABLE);
    // The model sees short references (A1, A2…), not database ids.
    const refs = plan.actions.map((a, i) => ({ ref: `A${i + 1}`, id: a.id }));
    const refOf = new Map(refs.map((r) => [r.id, r.ref]));
    const idOf = new Map(refs.map((r) => [r.ref, r.id]));
    const options = plan.options as RecoveryOption[];
    const facts = recoveryBriefFacts({
      planName: plan.plan.name,
      currency: plan.currency,
      firstMonth: plan.firstMonth,
      horizonMonths: plan.plan.horizonMonths,
      forecast: plan.forecast as RecoveryPlanForecast,
      actions: plan.actions.map((a) => ({ id: refOf.get(a.id)!, optionKey: a.optionKey, title: a.title, status: a.status as RecoveryBriefAction['status'], owner: a.ownerId ? plan.owners[a.ownerId] ?? 'a former member' : null, dueDate: a.dueDate, needsDecision: a.needsDecision, risks: a.risks })),
      options,
      today: todayIst(),
    });
    const system = [
      'You advise the owners and managers of a business working through a cash recovery plan. Plain, direct sentences; no headings, lists or markdown inside the texts; no greetings.',
      'Use only the facts below. Quote figures exactly as they appear there; never calculate new figures such as percentages, sums or differences, never estimate or round. Projected figures are hypothetical: do not present them as certain.',
      'Give the next steps in the order you would take them: actions already in the plan that are late, have no owner or need a decision, and options not yet in the plan that would help most. Give an action reference (such as A1) in actionId, or an option key in optionKey, when a step is about one.',
      'Never suggest letting people go, defaulting on debts or anything unlawful. Where borrowing, contracts or people are involved, say a decision is needed and suggest checking with an adviser.',
      '',
      'Facts:',
      facts,
      '',
      'Answer only by calling write_recovery_brief.',
    ].join('\n');
    const tool = {
      name: 'write_recovery_brief',
      description: 'A brief on the recovery plan: a summary, up to five next steps in order, and up to four risks.',
      input_schema: {
        type: 'object',
        properties: {
          summary: { type: 'string', description: 'Where cash stands with no action and with the plan, in at most 100 words.' },
          steps: { type: 'array', maxItems: 5, items: { type: 'object', properties: { text: { type: 'string' }, actionId: { type: ['string', 'null'] }, optionKey: { type: ['string', 'null'] } }, required: ['text'] } },
          risks: { type: 'array', maxItems: 4, items: { type: 'string' } },
        },
        required: ['summary', 'steps', 'risks'],
      },
    } as CopilotTool;
    let res: Anthropic.Beta.Messages.BetaMessage;
    try {
      res = await ai.model.send(
        { model: ai.modelName, metadata: { user_id: actor.id }, max_tokens: MAX_TOKENS, system, tools: [tool], tool_choice: { type: 'tool', name: 'write_recovery_brief' }, messages: [{ role: 'user', content: [{ type: 'text', text: 'Write the brief on this recovery plan.' }] }] } as CopilotRequest,
        { signal: AbortSignal.timeout(this.config.COPILOT_TURN_TIMEOUT_SECONDS * 1000) },
      );
    } catch (e) {
      const err = aiProviderError(e, this.log, 'Recovery brief');
      await this.failed(orgId, actor, planId, err.code, ai.modelName);
      throw new DomainError(err.code, err.message, HttpStatus.BAD_GATEWAY);
    }
    const use = res.content.find((b): b is Anthropic.Beta.Messages.BetaToolUseBlock => b.type === 'tool_use' && b.name === 'write_recovery_brief');
    if (res.stop_reason === 'refusal' || !use) {
      const code = res.stop_reason === 'refusal' ? 'REFUSED' : 'NO_PROPOSAL';
      await this.failed(orgId, actor, planId, code, res.model);
      throw new DomainError(code, code === 'REFUSED' ? 'The AI model declined this request.' : 'The AI model did not answer in the expected form. Try again.', HttpStatus.UNPROCESSABLE_ENTITY);
    }
    const checked = checkRecoveryBrief(use.input as Record<string, unknown>, facts, { actionIds: refs.map((r) => r.ref), optionKeys: options.map((o) => o.key) });
    if (!checked.summary && !checked.steps.length && !checked.risks.length) {
      await this.failed(orgId, actor, planId, 'UNUSABLE', res.model);
      throw new DomainError('BRIEF_UNUSABLE', `The AI's brief could not be used: ${checked.issues.join('; ')}. Ask again.`, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    const steps = checked.steps.map((s) => ({ ...s, actionId: s.actionId ? idOf.get(s.actionId) ?? null : null }));
    const fingerprint = this.fingerprintOf(plan.actions);
    const doc = await this.prisma.$transaction(async (tx) => {
      const d = await this.store.collection(recoveryAiBriefs).insertOne({ planId, fingerprint, summary: checked.summary, steps, risks: checked.risks, issues: checked.issues, model: res.model, promptVersion: RECOVERY_BRIEF_PROMPT_VERSION, createdById: actor.id, createdAt: new Date() });
      await this.audit.append(tx, { orgId, actorId: actor.id, action: 'recovery_plan.brief_written', entityType: 'recovery_plan', entityId: planId, data: { briefId: d.id, model: res.model, promptVersion: RECOVERY_BRIEF_PROMPT_VERSION, leftOut: checked.issues.length } });
      return d;
    });
    return { brief: await this.view(doc, fingerprint) };
  }

  private async failed(orgId: string, actor: Actor, planId: string, code: string, model: string) {
    await this.prisma.$transaction(async (tx) => {
      await this.audit.append(tx, { orgId, actorId: actor.id, action: 'recovery_plan.brief_failed', entityType: 'recovery_plan', entityId: planId, data: { errorCode: code, model, promptVersion: RECOVERY_BRIEF_PROMPT_VERSION } });
    });
  }
}
