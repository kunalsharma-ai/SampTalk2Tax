import { HttpStatus, Injectable } from "@nestjs/common";
import {
  bankVisibility,
  BANK_VISIBILITY_FLAGS,
  cashAllocation,
  cashReserve,
  D,
  DEFAULT_TREASURY_POLICY,
  liquidityPosition,
  minorUnits,
  predictShortage,
  shortageLevers,
  TreasuryPolicy,
  treasuryPolicyIssues,
  workingCapital,
  workingCapitalPlan,
} from "@talk2tax/accounting-engine";
import { isDuplicateKeyError } from "@talk2tax/document-db";
import { hasPermission } from "@talk2tax/security";
import { AuditService } from "../audit/audit.service";
import { OrgContext } from "../auth/decorators";
import { fromDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { BankingService } from "../banking/banking.service";
import { CashFlowService } from "../cash-flow/cash-flow.service";
import { bankFeedConnections } from "../db/collections/bank-feeds";
import { journalEntries } from "../db/collections/ledger";
import { treasuryPolicies } from "../db/collections/treasury";
import { KpisService, shiftMonth } from "../kpis/kpis.service";
import { LoansService } from "../loans/loans.service";
import { addDays, todayIst } from "../tasks/tasks.service";

export const LIQUIDITY_HORIZON_DAYS = 90;

/**
 * Treasury liquidity (TRS-003, 005, 006, 020, 021, 025, 026): bank account visibility, the reserve,
 * today's position, the shortage the forecast predicts and what could close it, allocation
 * suggestions and the working capital plan. Read-only: nothing here moves money (TRS-028).
 */
@Injectable()
export class TreasuryLiquidityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
    private readonly kpis: KpisService,
    private readonly cashFlow: CashFlowService,
    private readonly loans: LoansService,
    private readonly banking: BankingService,
  ) {}

  async policy(orgId: string): Promise<TreasuryPolicy & { saved: boolean }> {
    const p = await this.store.collection(treasuryPolicies).findOne({ orgId });
    if (!p) return { ...DEFAULT_TREASURY_POLICY, saved: false };
    return {
      reserveMonths: p.reserveMonths,
      targetDso: p.targetDso,
      targetDpo: p.targetDpo,
      targetDio: p.targetDio,
      staleStatementDays: p.staleStatementDays,
      depositStep: p.depositStep,
      saved: true,
    };
  }

  async policyOut(org: OrgContext) {
    return {
      ...(await this.policy(org.id)),
      currency: org.functionalCurrency,
      can: { manage: hasPermission(org.role, "budgets.manage") },
    };
  }

  async setPolicy(org: OrgContext, actorId: string, input: TreasuryPolicy) {
    const next: TreasuryPolicy = {
      reserveMonths: input.reserveMonths,
      targetDso: input.targetDso,
      targetDpo: input.targetDpo,
      targetDio: input.targetDio,
      staleStatementDays: input.staleStatementDays,
      depositStep: new D(input.depositStep.trim() || "0").toFixed(),
    };
    const issues = treasuryPolicyIssues(next);
    if (issues.length)
      throw new DomainError(
        "INVALID_TREASURY_POLICY",
        issues.join("; "),
        HttpStatus.UNPROCESSABLE_ENTITY,
        { issues },
      );
    const { saved: _s, ...before } = await this.policy(org.id);
    const now = new Date();
    const col = this.store.collection(treasuryPolicies);
    const set = { ...next, updatedById: actorId, updatedAt: now };
    const done = await col.updateOne({ orgId: org.id }, { $set: set });
    if (!done.matched) {
      try {
        await col.insertOne({ orgId: org.id, ...set, createdAt: now });
      } catch (e) {
        if (!isDuplicateKeyError(e)) throw e;
        await col.updateOne({ orgId: org.id }, { $set: set });
      }
    }
    await this.prisma.$transaction((tx) =>
      this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "treasury_policy.changed",
        entityType: "treasury_policy",
        entityId: org.id,
        data: { before, after: next },
      }),
    );
    return this.policyOut(org);
  }

  async liquidity(org: OrgContext, today = todayIst()) {
    const scale = minorUnits(org.functionalCurrency);
    const policy = await this.policy(org.id);

    // Balances today, flows from the three complete months before.
    const month = today.slice(0, 7);
    const figures = await this.kpis.monthFigures(org.id, month, today, 4);
    const now = figures[figures.length - 1];
    const wc = workingCapital(now, figures.slice(0, -1), scale);

    const horizonEnd = addDays(today, LIQUIDITY_HORIZON_DAYS);
    const installments = await this.loans.installmentsDue(
      org,
      horizonEnd,
      today,
    );
    const debtDue90 = installments.reduce((t, i) => t.plus(i.total), new D(0));
    const reserve = cashReserve({
      monthlyCashCosts: wc.monthlyCashCosts,
      reserveMonths: policy.reserveMonths,
      debtDue90,
      scale,
    });

    const forecast = await this.cashFlow.forecast(org.id, {
      horizonDays: LIQUIDITY_HORIZON_DAYS,
    });
    const shortage = predictShortage({
      today,
      days: forecast.days.map((d) => ({
        date: d.date,
        base: d.base,
        low: d.low,
      })),
      reserve: reserve.recommended,
      extraOutflows: installments.map((i) => ({
        date: i.date,
        amount: i.total,
        label: `${i.reference} ${i.name}`,
      })),
      scale,
    });
    const open = (rows: typeof forecast.receivables) =>
      rows.map((r) => ({
        id: r.id,
        number: r.number,
        contactName: r.contactName,
        dueDate: r.dueDate,
        expected: r.expected.base,
        open: r.open,
      }));
    const levers = shortageLevers({
      shortageDate: shortage.belowReserve.base,
      today,
      shortfall: shortage.shortfall,
      receivables: open(forecast.receivables),
      payables: open(forecast.payables),
      scale,
    });

    // Bank accounts: balances, statements, reconciliations and feeds.
    const accounts = await this.banking.listAccounts(org);
    const feeds = await this.store
      .collection(bankFeedConnections)
      .find({ orgId: org.id, live: true });
    const facts = accounts
      .filter((a) => a.isActive || !new D(a.functionalBalance).isZero())
      .map((a) => {
        const f = feeds.find((x) => x.accountId === a.id);
        return {
          id: a.id,
          code: a.code,
          name: a.name,
          kind: (a.subtype === "CASH" ? "CASH" : "BANK") as "BANK" | "CASH",
          currency: a.currency,
          balance: a.ledgerBalance,
          functionalBalance: a.functionalBalance,
          statementLines: a.statementLines,
          unmatchedLines: a.unmatchedLines,
          lastStatementDate: a.lastStatementDate,
          lastReconciledDate: a.lastReconciled?.date ?? null,
          feed: f
            ? {
                status: f.status,
                lastDeliveryAt: f.lastDeliveryAt
                  ? f.lastDeliveryAt.toISOString()
                  : null,
              }
            : null,
        };
      });
    const banks = bankVisibility(
      facts,
      today,
      policy.staleStatementDays,
      scale,
    );

    const cash = banks.total;
    const position = liquidityPosition({
      cash,
      reserve: reserve.recommended,
      monthlyCashCosts: wc.monthlyCashCosts,
      monthlyCashChange: wc.monthlyCashChange,
      belowZero: shortage.belowZero.base,
      belowReserve: shortage.belowReserve.base,
      scale,
    });

    // Net payments over the next 30 days: how far the adjusted forecast falls below today's cash.
    const day30 = addDays(today, 30);
    const lowest30 = shortage.days
      .filter((d) => d.date <= day30)
      .reduce((m, d) => D.min(m, d.base), new D(forecast.opening));
    const needs30 = D.max(new D(forecast.opening).minus(lowest30), 0);
    const lastActivity = new Map<string, string | null>();
    for (const a of facts.filter((x) => x.kind === "BANK")) {
      const e = await this.store
        .collection(journalEntries)
        .findOne(
          { orgId: org.id, status: "POSTED", "lines.accountId": a.id },
          { sort: { date: -1 }, projection: { date: 1 } },
        );
      lastActivity.set(a.id, e ? fromDbDate(e.date) : null);
    }
    const allocation = cashAllocation({
      accounts: facts.map((a) => ({
        id: a.id,
        name: a.name,
        kind: a.kind,
        balance: a.functionalBalance,
        functional: a.currency === org.functionalCurrency,
        lastActivity: lastActivity.get(a.id) ?? null,
      })),
      reserve: reserve.recommended,
      needs30,
      depositStep: policy.depositStep,
      today,
      scale,
    });

    const overdue60 = forecast.receivables.filter(
      (r) => r.dueDate < addDays(today, -60),
    );
    const plan = workingCapitalPlan({
      wc,
      policy,
      receivablesOver60: overdue60.reduce((t, r) => t.plus(r.open), new D(0)),
      over60Count: new Set(overdue60.map((r) => r.contactId)).size,
      scale,
    });

    return {
      asOf: today,
      currency: org.functionalCurrency,
      horizonDays: LIQUIDITY_HORIZON_DAYS,
      policy,
      position,
      reserve,
      banks: { ...banks, flagText: BANK_VISIBILITY_FLAGS },
      workingCapital: wc,
      shortage: { ...shortage, ...levers, installments },
      allocation: { ...allocation, needs30: needs30.toFixed(scale) },
      plan,
      previousMonths: wc.months,
      firstMonth: shiftMonth(month, -3),
      note: "Suggestions only. Talk2Tax never moves money, places deposits or borrows on its own: a person does that through the usual screens and approvals.",
    };
  }
}
