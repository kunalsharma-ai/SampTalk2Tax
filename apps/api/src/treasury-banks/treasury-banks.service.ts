import { randomUUID } from "node:crypto";
import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import {
  bankRelationships as summarise,
  D,
  FACILITY_KINDS,
  Facility,
  facilityIssues,
  minorUnits,
  treasuryRisks,
} from "@talk2tax/accounting-engine";
import { isDuplicateKeyError } from "@talk2tax/document-db";
import { hasPermission } from "@talk2tax/security";
import { AuditService } from "../audit/audit.service";
import { OrgContext } from "../auth/decorators";
import { BankingService } from "../banking/banking.service";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { bankRelationships } from "../db/collections/bank-relationships";
import { FxService } from "../fx/fx.service";
import { LoansService } from "../loans/loans.service";
import { todayIst } from "../tasks/tasks.service";
import { TreasuryDebtService } from "../treasury-debt/treasury-debt.service";

export interface BankInput {
  name: string;
  branch: string | null;
  managerName: string | null;
  managerEmail: string | null;
  managerPhone: string | null;
  accountIds: string[];
  loanIds: string[];
  facilities: Omit<Facility, "id">[];
  annualFees: string;
  notes: string | null;
}

/**
 * Bank relationships (TRS-017) and treasury risk monitoring (TRS-027). Records and monitoring only:
 * drawing on a facility, moving cash or borrowing happen at the bank and in Loans (TRS-028).
 */
@Injectable()
export class TreasuryBanksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
    private readonly banking: BankingService,
    private readonly loans: LoansService,
    private readonly fx: FxService,
    private readonly debt: TreasuryDebtService,
  ) {}

  private invalid(issues: string[], code = "INVALID_BANK"): never {
    throw new DomainError(
      code,
      issues.join("; "),
      HttpStatus.UNPROCESSABLE_ENTITY,
      { issues },
    );
  }

  private async position(org: OrgContext, today: string) {
    const accounts = await this.banking.listAccounts(org);
    const loanList = await this.loans.list(org);
    const docs = await this.store
      .collection(bankRelationships)
      .find({ orgId: org.id }, { sort: { name: 1 } });
    const active = docs.filter((d) => d.active);
    const summary = summarise({
      banks: active.map((d) => ({
        id: d.id,
        name: d.name,
        facilities: d.facilities,
        accountIds: d.accountIds,
        loanIds: d.loanIds,
        annualFees: d.annualFees,
      })),
      balances: new Map(accounts.map((a) => [a.id, a.functionalBalance])),
      loans: new Map(
        loanList.loans
          .filter((l) => l.status === "ACTIVE")
          .map((l) => [l.id, l.balance]),
      ),
      today,
      scale: minorUnits(org.functionalCurrency),
    });
    return { accounts, loanList, docs, summary };
  }

  async list(org: OrgContext) {
    const today = todayIst();
    const { accounts, loanList, docs, summary } = await this.position(
      org,
      today,
    );
    const accountRef = (id: string) => accounts.find((a) => a.id === id);
    const loanRef = (id: string) => loanList.loans.find((l) => l.id === id);
    return {
      asOf: today,
      currency: org.functionalCurrency,
      banks: docs.map((d) => {
        const s = summary.banks.find((b) => b.id === d.id) ?? null;
        return {
          id: d.id,
          name: d.name,
          branch: d.branch,
          manager: {
            name: d.managerName,
            email: d.managerEmail,
            phone: d.managerPhone,
          },
          notes: d.notes,
          active: d.active,
          accounts: d.accountIds.map((id) => ({
            id,
            code: accountRef(id)?.code ?? null,
            name: accountRef(id)?.name ?? null,
          })),
          loans: d.loanIds.map((id) => ({
            id,
            reference: loanRef(id)?.reference ?? null,
            name: loanRef(id)?.name ?? null,
          })),
          position: s,
        };
      }),
      totals: summary.totals,
      choices: {
        accounts: accounts.map((a) => ({
          id: a.id,
          code: a.code,
          name: a.name,
        })),
        loans: loanList.loans
          .filter((l) => l.status === "ACTIVE")
          .map((l) => ({
            id: l.id,
            reference: l.reference,
            name: l.name,
            lender: l.lender,
          })),
        facilityKinds: FACILITY_KINDS,
      },
      can: { manage: hasPermission(org.role, "loans.manage") },
    };
  }

  private async clean(org: OrgContext, input: BankInput, exceptId?: string) {
    const t = (s: string | null) => s?.trim() || null;
    const c = {
      name: input.name.trim(),
      branch: t(input.branch),
      managerName: t(input.managerName),
      managerEmail: t(input.managerEmail),
      managerPhone: t(input.managerPhone),
      accountIds: [...new Set(input.accountIds)],
      loanIds: [...new Set(input.loanIds)],
      facilities: input.facilities.map((f) => ({
        id: randomUUID(),
        kind: f.kind,
        limit: f.limit.trim(),
        drawn:
          FACILITY_KINDS[f.kind]?.drawnFrom === "ENTERED"
            ? f.drawn.trim() || "0"
            : "0",
        annualRate: t(f.annualRate),
        renewalDate: t(f.renewalDate),
      })),
      annualFees: input.annualFees.trim() || "0",
      notes: t(input.notes),
    };
    const issues: string[] = [];
    if (!c.name) issues.push("Name the bank.");
    if (!/^\d{1,15}(\.\d{1,2})?$/.test(c.annualFees))
      issues.push("Fees must be an amount.");
    c.facilities.forEach((f, i) =>
      facilityIssues(f).forEach((x) => issues.push(`Facility ${i + 1}: ${x}`)),
    );
    const bankAccounts = await this.banking.listAccounts(org);
    if (c.accountIds.some((id) => !bankAccounts.some((a) => a.id === id)))
      issues.push("Link bank or cash accounts of this organisation only.");
    if (
      c.loanIds.length &&
      (await this.prisma.loan.count({
        where: { orgId: org.id, id: { in: c.loanIds } },
      })) !== c.loanIds.length
    )
      issues.push("Link loans of this organisation only.");
    // An account or loan belongs to one bank.
    const others = (
      await this.store
        .collection(bankRelationships)
        .find({ orgId: org.id, active: true })
    ).filter((d) => d.id !== exceptId);
    const taken = c.accountIds.filter((id) =>
      others.some((o) => o.accountIds.includes(id)),
    );
    if (taken.length)
      issues.push("An account is already linked to another bank.");
    if (c.loanIds.some((id) => others.some((o) => o.loanIds.includes(id))))
      issues.push("A loan is already linked to another bank.");
    if (issues.length) this.invalid(issues);
    return c;
  }

  private async get(orgId: string, id: string) {
    const d = await this.store
      .collection(bankRelationships)
      .findOne({ id, orgId });
    if (!d)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Bank not found",
      });
    return d;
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
        entityType: "bank_relationship",
        entityId: id,
        data,
      }),
    );
  }

  private duplicate(e: unknown): never {
    if (isDuplicateKeyError(e))
      throw new DomainError(
        "DUPLICATE",
        "There is already a bank with that name",
        HttpStatus.CONFLICT,
      );
    throw e;
  }

  async create(org: OrgContext, actorId: string, input: BankInput) {
    const c = await this.clean(org, input);
    const now = new Date();
    const doc = await this.store
      .collection(bankRelationships)
      .insertOne({
        orgId: org.id,
        ...c,
        active: true,
        createdById: actorId,
        createdAt: now,
        updatedAt: now,
      })
      .catch((e) => this.duplicate(e));
    await this.log(org, actorId, "bank_relationship.created", doc.id, {
      name: c.name,
      facilities: c.facilities.length,
    });
    return { id: doc.id };
  }

  async update(org: OrgContext, actorId: string, id: string, input: BankInput) {
    const before = await this.get(org.id, id);
    if (!before.active)
      this.invalid(["An archived bank cannot be changed."], "BANK_ARCHIVED");
    const c = await this.clean(org, input, id);
    await this.store
      .collection(bankRelationships)
      .updateOne(
        { id, orgId: org.id },
        { $set: { ...c, updatedAt: new Date() } },
      )
      .catch((e) => this.duplicate(e));
    await this.log(org, actorId, "bank_relationship.changed", id, {
      name: c.name,
      facilities: c.facilities.map((f) => ({
        kind: f.kind,
        limit: f.limit,
        renewalDate: f.renewalDate,
      })),
    });
    return { id };
  }

  async archive(org: OrgContext, actorId: string, id: string) {
    const d = await this.get(org.id, id);
    if (!d.active)
      this.invalid(["The bank is already archived."], "BANK_ARCHIVED");
    await this.store
      .collection(bankRelationships)
      .updateOne(
        { id, orgId: org.id },
        { $set: { active: false, updatedAt: new Date() } },
      );
    await this.log(org, actorId, "bank_relationship.archived", id, {
      name: d.name,
    });
    return { id };
  }

  /** Treasury risk monitoring (TRS-027). */
  async risks(org: OrgContext) {
    const today = todayIst();
    const scale = minorUnits(org.functionalCurrency);
    const { loanList, summary } = await this.position(org, today);
    const debt = await this.debt.overview(org);
    const exposure = await this.fx.exposure(org, today);
    const net = new Map<string, InstanceType<typeof D>>();
    for (const l of exposure.lines)
      net.set(l.currency, (net.get(l.currency) ?? new D(0)).plus(l.carried));
    const fxRows = [...net.entries()].map(([currency, v]) => ({
      currency,
      net: v.toFixed(scale),
    }));
    const banks = summary.banks.filter((b) => new D(b.cash).greaterThan(0));
    const largest =
      banks.length > 1
        ? banks.reduce((w, b) =>
            new D(b.cashShare).greaterThan(w.cashShare) ? b : w,
          )
        : null;
    const facilities = summary.banks.flatMap((b) => b.facilities);
    const active = loanList.loans.filter((l) => l.status === "ACTIVE");
    const result = treasuryRisks({
      largestBankShare: largest
        ? { name: largest.name, share: largest.cashShare }
        : null,
      facilities: {
        limit: summary.totals.limit,
        drawn: summary.totals.drawn,
        overdue: facilities.filter((f) => f.renewal === "OVERDUE").length,
        due: facilities.filter((f) => f.renewal === "DUE").length,
      },
      covenants: {
        breached: debt.summary.breached,
        atRisk: debt.summary.atRisk,
        active: debt.summary.active,
      },
      debt: {
        total: debt.facts.totalDebt,
        dueWithinYear: active
          .reduce((t, l) => t.plus(l.maturity.current), new D(0))
          .toFixed(scale),
        cash: debt.facts.cash,
      },
      fx: fxRows,
      netWorth: debt.facts.netWorth,
      scale,
    });
    return {
      asOf: today,
      currency: org.functionalCurrency,
      ...result,
      fx: fxRows,
      note: "Monitoring only: Talk2Tax never borrows, invests, draws on a facility or buys currency by itself.",
    };
  }
}
