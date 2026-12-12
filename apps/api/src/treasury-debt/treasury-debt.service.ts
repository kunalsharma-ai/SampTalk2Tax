import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import {
  compareFinancing,
  COVENANT_KINDS,
  covenantFacts,
  CovenantFacts,
  covenantIssues,
  CovenantKind,
  D,
  FinancingOptionInput,
  LoanMethod,
  LoanRow,
  minorUnits,
  nextCovenantTest,
  refinanceAnalysis,
  testCovenant,
} from "@talk2tax/accounting-engine";
import { hasPermission } from "@talk2tax/security";
import { AuditService } from "../audit/audit.service";
import { OrgContext } from "../auth/decorators";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import {
  DebtCovenantDoc,
  debtCovenants,
} from "../db/collections/debt-covenants";
import { KpisService } from "../kpis/kpis.service";
import { LoansService } from "../loans/loans.service";
import { todayIst } from "../tasks/tasks.service";

export interface CovenantInput {
  loanId: string | null;
  kind: CovenantKind;
  threshold: string;
  warnPercent: number;
  frequency: DebtCovenantDoc["frequency"];
  lender: string | null;
  note: string | null;
}

/**
 * Debt (TRS-018, TRS-019, TRS-024): covenants tested against the books with a record of each test,
 * financing options compared, and refinancing of an existing loan. Analysis only: borrowing and
 * repaying go through Loans and their approvals (TRS-028).
 */
@Injectable()
export class TreasuryDebtService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
    private readonly kpis: KpisService,
    private readonly loans: LoansService,
  ) {}

  private invalid(issues: string[], code = "INVALID_COVENANT"): never {
    throw new DomainError(
      code,
      issues.join("; "),
      HttpStatus.UNPROCESSABLE_ENTITY,
      { issues },
    );
  }

  /** The figures covenants are tested on, today. */
  async facts(org: OrgContext, today = todayIst()): Promise<CovenantFacts> {
    const months = await this.kpis.monthFigures(
      org.id,
      today.slice(0, 7),
      today,
      12,
    );
    const t = await this.loans.treasury(org);
    const debtService = t.byMonth.reduce((s, m) => s.plus(m.total), new D(0));
    return covenantFacts(
      months,
      { totalDebt: t.borrowings.balance, debtService },
      minorUnits(org.functionalCurrency),
    );
  }

  private async loanRefs(orgId: string) {
    const loans = await this.prisma.loan.findMany({
      where: { orgId },
      orderBy: { number: "asc" },
    });
    return loans.map((l) => ({
      id: l.id,
      reference: `LN-${String(l.number).padStart(4, "0")}`,
      name: l.name,
      lender: l.lender,
      status: l.status as string,
    }));
  }

  async overview(org: OrgContext) {
    const today = todayIst();
    const scale = minorUnits(org.functionalCurrency);
    const facts = await this.facts(org, today);
    const refs = await this.loanRefs(org.id);
    const docs = await this.store
      .collection(debtCovenants)
      .find({ orgId: org.id }, { sort: { createdAt: 1 } });
    const covenants = docs.map((c) => {
      const test = testCovenant({
        kind: c.kind,
        threshold: c.threshold,
        facts,
        warnPercent: c.warnPercent,
        scale,
      });
      const last = c.tests.at(-1) ?? null;
      return {
        id: c.id,
        loan: c.loanId ? (refs.find((l) => l.id === c.loanId) ?? null) : null,
        kind: c.kind,
        label: COVENANT_KINDS[c.kind].label,
        unit: COVENANT_KINDS[c.kind].unit,
        threshold: c.threshold,
        warnPercent: c.warnPercent,
        frequency: c.frequency,
        lender: c.lender,
        note: c.note,
        active: c.active,
        test,
        nextTest: c.active
          ? nextCovenantTest(
              c.frequency,
              last?.asOf ?? today,
              org.fiscalYearStartMonth,
            )
          : null,
        lastTest: last
          ? { ...last, recordedAt: last.recordedAt.toISOString() }
          : null,
        tests: c.tests
          .map((x) => ({ ...x, recordedAt: x.recordedAt.toISOString() }))
          .reverse(),
      };
    });
    const active = covenants.filter((c) => c.active);
    return {
      asOf: today,
      currency: org.functionalCurrency,
      facts,
      covenants,
      summary: {
        active: active.length,
        breached: active.filter((c) => c.test.status === "BREACHED").length,
        atRisk: active.filter((c) => c.test.status === "AT_RISK").length,
      },
      loans: refs.filter((l) => l.status === "ACTIVE"),
      kinds: COVENANT_KINDS,
      can: { manage: hasPermission(org.role, "loans.manage") },
      note: "Covenant definitions differ by lender: the facility letter wins. Analysis only: nothing here borrows or repays.",
    };
  }

  private async clean(org: OrgContext, input: CovenantInput) {
    const c = {
      ...input,
      threshold: input.threshold.trim(),
      lender: input.lender?.trim() || null,
      note: input.note?.trim() || null,
    };
    const issues = covenantIssues(c);
    if (
      c.loanId &&
      !(await this.prisma.loan.findFirst({
        where: { id: c.loanId, orgId: org.id },
      }))
    )
      issues.push("That loan is not in this organisation.");
    if (issues.length) this.invalid(issues);
    return c;
  }

  private async get(orgId: string, id: string) {
    const c = await this.store.collection(debtCovenants).findOne({ id, orgId });
    if (!c)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Covenant not found",
      });
    return c;
  }

  private log(
    org: OrgContext,
    actorId: string,
    action: string,
    id: string,
    data: Record<string, unknown>,
  ) {
    return this.prisma.$transaction((tx) =>
      this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action,
        entityType: "debt_covenant",
        entityId: id,
        data,
      }),
    );
  }

  async create(org: OrgContext, actorId: string, input: CovenantInput) {
    const c = await this.clean(org, input);
    const now = new Date();
    const doc = await this.store
      .collection(debtCovenants)
      .insertOne({
        orgId: org.id,
        ...c,
        active: true,
        tests: [],
        createdById: actorId,
        createdAt: now,
        updatedAt: now,
      });
    await this.log(org, actorId, "debt_covenant.created", doc.id, c);
    return { id: doc.id };
  }

  async update(
    org: OrgContext,
    actorId: string,
    id: string,
    input: CovenantInput,
  ) {
    const before = await this.get(org.id, id);
    if (!before.active)
      this.invalid(
        ["A retired covenant cannot be changed."],
        "COVENANT_RETIRED",
      );
    const c = await this.clean(org, input);
    await this.store
      .collection(debtCovenants)
      .updateOne(
        { id, orgId: org.id },
        { $set: { ...c, updatedAt: new Date() } },
      );
    await this.log(org, actorId, "debt_covenant.changed", id, {
      before: {
        kind: before.kind,
        threshold: before.threshold,
        loanId: before.loanId,
        frequency: before.frequency,
      },
      after: c,
    });
    return { id };
  }

  async retire(org: OrgContext, actorId: string, id: string) {
    const c = await this.get(org.id, id);
    if (!c.active)
      this.invalid(["The covenant is already retired."], "COVENANT_RETIRED");
    await this.store
      .collection(debtCovenants)
      .updateOne(
        { id, orgId: org.id },
        { $set: { active: false, updatedAt: new Date() } },
      );
    await this.log(org, actorId, "debt_covenant.retired", id, { kind: c.kind });
    return { id };
  }

  /** Records today's result as the test for the period, kept for the lender. */
  async recordTest(
    org: OrgContext,
    actorId: string,
    id: string,
    note: string | null,
  ) {
    const c = await this.get(org.id, id);
    if (!c.active)
      this.invalid(
        ["A retired covenant is no longer tested."],
        "COVENANT_RETIRED",
      );
    const today = todayIst();
    const t = testCovenant({
      kind: c.kind,
      threshold: c.threshold,
      facts: await this.facts(org, today),
      warnPercent: c.warnPercent,
      scale: minorUnits(org.functionalCurrency),
    });
    if (t.status === "NO_VALUE") this.invalid([t.reason], "COVENANT_NO_VALUE");
    const record = {
      asOf: today,
      value: t.value,
      status: t.status as "MET" | "AT_RISK" | "BREACHED",
      headroom: t.headroom,
      note: note?.trim() || null,
      recordedById: actorId,
      recordedAt: new Date(),
    };
    await this.store
      .collection(debtCovenants)
      .updateOne(
        { id, orgId: org.id },
        { $push: { tests: record }, $set: { updatedAt: new Date() } },
      );
    await this.log(org, actorId, "debt_covenant.tested", id, {
      asOf: today,
      value: t.value,
      status: t.status,
    });
    return { ...record, recordedAt: record.recordedAt.toISOString() };
  }

  async financing(org: OrgContext, options: FinancingOptionInput[]) {
    const today = todayIst();
    return {
      asOf: today,
      currency: org.functionalCurrency,
      ...compareFinancing({
        options,
        start: today,
        facts: await this.facts(org, today),
        scale: minorUnits(org.functionalCurrency),
      }),
    };
  }

  async refinancing(
    org: OrgContext,
    input: {
      loanId: string;
      newRate: string;
      newMonths: number;
      method: LoanMethod;
      prepaymentPercent: string;
      fees: string;
    },
  ) {
    const loan = (await this.loans.get(org, input.loanId)) as {
      reference: string;
      name: string;
      status: string;
      balance: string;
      annualRate: string;
      rows: LoanRow[];
    };
    if (loan.status !== "ACTIVE")
      this.invalid(
        ["Only an active loan can be refinanced."],
        "LOAN_NOT_ACTIVE",
      );
    const r = refinanceAnalysis(
      {
        remaining: loan.rows,
        balance: loan.balance,
        newRate: input.newRate,
        newMonths: input.newMonths,
        method: input.method,
        prepaymentPercent: input.prepaymentPercent,
        fees: input.fees,
        start: todayIst(),
      },
      minorUnits(org.functionalCurrency),
    );
    if (r.issues.length) this.invalid(r.issues, "INVALID_REFINANCING");
    return {
      loan: {
        id: input.loanId,
        reference: loan.reference,
        name: loan.name,
        balance: loan.balance,
        annualRate: loan.annualRate,
      },
      currency: org.functionalCurrency,
      ...r,
    };
  }
}
