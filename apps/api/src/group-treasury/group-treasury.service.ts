import { HttpStatus, Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import {
  cashPool,
  D,
  icInterestDue,
  icLoanBalance,
  icLoanEventIssues,
  icLoanFlags,
  icLoanIssues,
  minorUnits,
  poolPolicyIssues,
  type IcLoanEvent,
  type IcLoanEventKind,
  type JournalLineInput,
} from "@talk2tax/accounting-engine";
import {
  hasPermission,
  type Permission,
  type RoleName,
} from "@talk2tax/security";
import { AuditService } from "../audit/audit.service";
import type { OrgContext } from "../auth/decorators";
import { fromDbDate, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService, useOrgInTx } from "../common/prisma.service";
import { currentTenantContext, tenantStorage } from "../common/tenant-context";
import {
  cashPoolSettings,
  intercompanyLoans,
  type IcLoanEventDoc,
  type IntercompanyLoanDoc,
} from "../db/collections/group-treasury";
import { nextCounter } from "../db/counters";
import { holdLock } from "../db/locks";
import { JournalsService } from "../journals/journals.service";
import { ReportsService } from "../reports/reports.service";
import { todayIst } from "../tasks/tasks.service";

type Actor = { id: string };

export interface LoanInput {
  lenderOrgId: string;
  borrowerOrgId: string;
  principal: string;
  ratePercent: string;
  startDate: string;
  maturityDate: string;
  description: string;
  accounts: IntercompanyLoanDoc["accounts"];
}

export interface LoanEventInput {
  kind: IcLoanEventKind;
  date: string;
  /** Interest is worked out to the date when left out. */
  amount?: string | null;
}

export interface PoolSettingsInput {
  creditRate: string;
  debitRate: string;
  targets: Record<string, string>;
}

/** What each loan account must be, in the company that uses it. */
const LOAN_ACCOUNTS: Record<
  keyof IntercompanyLoanDoc["accounts"],
  { side: "lender" | "borrower"; type: string; bank?: boolean; label: string }
> = {
  lenderLoan: { side: "lender", type: "ASSET", label: "loan receivable" },
  lenderBank: {
    side: "lender",
    type: "ASSET",
    bank: true,
    label: "bank account the loan is paid from",
  },
  lenderIncome: { side: "lender", type: "REVENUE", label: "interest income" },
  borrowerLoan: { side: "borrower", type: "LIABILITY", label: "loan payable" },
  borrowerBank: {
    side: "borrower",
    type: "ASSET",
    bank: true,
    label: "bank account the loan is paid into",
  },
  borrowerExpense: {
    side: "borrower",
    type: "EXPENSE",
    label: "interest expense",
  },
};

const ref = (n: number) => `ICL-${String(n).padStart(4, "0")}`;
const DEFAULT_POOL = { creditRate: "3", debitRate: "10" };

/**
 * Group treasury for a consolidation group owned by this organisation: intercompany loans
 * (TRS-008), each advance, interest charge and repayment posted in both companies in one database
 * transaction and eliminated exactly in the consolidation; and cash pooling analysis (TRS-007).
 * Posting needs journals.post in both companies; reading needs journals.read (loans) or
 * reports.read (pool) in every company involved. Talk2Tax records movements of money that
 * happened; it never moves money between bank accounts.
 */
@Injectable()
export class GroupTreasuryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
    private readonly journals: JournalsService,
    private readonly reports: ReportsService,
  ) {}

  private asOrg<T>(orgId: string, fn: () => Promise<T>): Promise<T> {
    return tenantStorage.run(
      { ...currentTenantContext(), orgId, inTx: false },
      async () => await fn(),
    );
  }

  private async group(org: OrgContext, id: string) {
    const g = await this.prisma.consolidationGroup.findFirst({
      where: { id, orgId: org.id },
      include: {
        members: { orderBy: { createdAt: "asc" } },
        rates: { orderBy: [{ periodEnd: "desc" }] },
        rules: true,
      },
    });
    if (!g)
      throw new DomainError(
        "NOT_FOUND",
        "Group not found",
        HttpStatus.NOT_FOUND,
      );
    return g;
  }

  private async roles(userId: string) {
    const ms = await this.prisma.membership.findMany({
      where: { userId },
      select: { orgId: true, role: true },
    });
    return new Map(ms.map((m) => [m.orgId, m.role as RoleName]));
  }

  private async orgs(ids: string[]) {
    const os = await this.prisma.organization.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, functionalCurrency: true },
    });
    return new Map(os.map((o) => [o.id, o]));
  }

  private can(roles: Map<string, RoleName>, orgId: string, perm: Permission) {
    const r = roles.get(orgId);
    return !!r && hasPermission(r, perm);
  }

  // ------------------------------------------------------------------ loans (TRS-008)

  private view(
    l: IntercompanyLoanDoc,
    names: Map<string, { name: string }>,
    today: string,
  ) {
    const scale = minorUnits(l.currency);
    const terms = this.terms(l);
    const events = this.events(l);
    return {
      id: l.id,
      number: l.number,
      reference: ref(l.number),
      description: l.description,
      lender: {
        orgId: l.lenderOrgId,
        name: names.get(l.lenderOrgId)?.name ?? null,
      },
      borrower: {
        orgId: l.borrowerOrgId,
        name: names.get(l.borrowerOrgId)?.name ?? null,
      },
      currency: l.currency,
      principal: new D(l.principal).toFixed(scale),
      ratePercent: new D(l.ratePercent).toFixed(),
      startDate: terms.startDate,
      maturityDate: terms.maturityDate,
      accounts: l.accounts,
      balance: icLoanBalance(events, today, scale),
      interestDue: icInterestDue(terms, events, today, scale),
      flags: icLoanFlags(terms, events, today, undefined, scale),
      events: l.events.map((e) => ({
        id: e.id,
        kind: e.kind,
        date: fromDbDate(e.date),
        amount: new D(e.amount).toFixed(scale),
        lenderEntryId: e.lenderEntryId,
        borrowerEntryId: e.borrowerEntryId,
        reversedOn: e.reversedOn ? fromDbDate(e.reversedOn) : null,
      })),
      createdAt: l.createdAt.toISOString(),
    };
  }

  private terms(l: IntercompanyLoanDoc) {
    return {
      lenderOrgId: l.lenderOrgId,
      borrowerOrgId: l.borrowerOrgId,
      principal: new D(l.principal).toFixed(),
      ratePercent: new D(l.ratePercent).toFixed(),
      startDate: fromDbDate(l.startDate),
      maturityDate: fromDbDate(l.maturityDate),
    };
  }

  private events(l: IntercompanyLoanDoc): IcLoanEvent[] {
    return l.events.map((e) => ({
      id: e.id,
      kind: e.kind,
      date: fromDbDate(e.date),
      amount: new D(e.amount).toFixed(),
      reversedOn: e.reversedOn ? fromDbDate(e.reversedOn) : null,
    }));
  }

  async loans(
    org: OrgContext,
    userId: string,
    groupId: string,
    today = todayIst(),
  ) {
    const g = await this.group(org, groupId);
    const roles = await this.roles(userId);
    const all = await this.store
      .collection(intercompanyLoans)
      .find({ groupId }, { sort: { number: -1 } });
    const visible = all.filter(
      (l) =>
        this.can(roles, l.lenderOrgId, "journals.read") &&
        this.can(roles, l.borrowerOrgId, "journals.read"),
    );
    const names = await this.orgs(g.members.map((m) => m.memberOrgId));
    const items = visible.map((l) => this.view(l, names, today));
    // What each company lends and borrows across the group, in its own currency.
    const byCompany = g.members
      .filter(
        (m) =>
          names.has(m.memberOrgId) &&
          this.can(roles, m.memberOrgId, "journals.read"),
      )
      .map((m) => {
        const cur = names.get(m.memberOrgId)!.functionalCurrency;
        const lent = items
          .filter((i) => i.lender.orgId === m.memberOrgId)
          .reduce((t, i) => t.plus(i.balance.outstanding), new D(0));
        const borrowed = items
          .filter((i) => i.borrower.orgId === m.memberOrgId)
          .reduce((t, i) => t.plus(i.balance.outstanding), new D(0));
        const scale = minorUnits(cur);
        return {
          orgId: m.memberOrgId,
          name: names.get(m.memberOrgId)!.name,
          currency: cur,
          lent: lent.toFixed(scale),
          borrowed: borrowed.toFixed(scale),
          net: lent.minus(borrowed).toFixed(scale),
        };
      });
    return {
      asOf: today,
      group: { id: g.id, name: g.name },
      items,
      hidden: all.length - visible.length,
      byCompany,
    };
  }

  async createLoan(
    org: OrgContext,
    actor: Actor,
    groupId: string,
    input: LoanInput,
    today = todayIst(),
  ) {
    const g = await this.group(org, groupId);
    if (
      !g.members.some((m) => m.memberOrgId === input.lenderOrgId) ||
      !g.members.some((m) => m.memberOrgId === input.borrowerOrgId)
    )
      throw new DomainError(
        "VALIDATION_FAILED",
        "Both companies must be in the group",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    const roles = await this.roles(actor.id);
    const orgs = await this.orgs([input.lenderOrgId, input.borrowerOrgId]);
    const label = (oid: string) =>
      orgs.get(oid)?.name ?? "a company you are not a member of";
    const denied = [input.lenderOrgId, input.borrowerOrgId]
      .filter((oid) => !this.can(roles, oid, "journals.post"))
      .map((oid) => `You need journals.post in ${label(oid)}`);
    if (denied.length)
      throw new DomainError(
        "FORBIDDEN",
        "You need to be able to post journals in both companies",
        HttpStatus.FORBIDDEN,
        { issues: denied },
      );
    const lender = orgs.get(input.lenderOrgId)!;
    const borrower = orgs.get(input.borrowerOrgId)!;
    if (lender.functionalCurrency !== borrower.functionalCurrency)
      throw new DomainError(
        "VALIDATION_FAILED",
        `${lender.name} keeps its books in ${lender.functionalCurrency} and ${borrower.name} in ${borrower.functionalCurrency}: loans between companies in different currencies are not supported yet`,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    const currency = lender.functionalCurrency;
    const issues = icLoanIssues(input, minorUnits(currency));
    if (!input.description.trim()) issues.push("Describe the loan");
    issues.push(
      ...(await this.accountIssues(input, lender.name, borrower.name)),
    );
    for (const r of g.rules) {
      const used =
        (r.leftOrgId === input.lenderOrgId &&
          [input.accounts.lenderLoan, input.accounts.lenderIncome].includes(
            r.leftCode,
          )) ||
        (r.rightOrgId === input.borrowerOrgId &&
          [
            input.accounts.borrowerLoan,
            input.accounts.borrowerExpense,
          ].includes(r.rightCode)) ||
        (r.leftOrgId === input.borrowerOrgId &&
          [
            input.accounts.borrowerLoan,
            input.accounts.borrowerExpense,
          ].includes(r.leftCode)) ||
        (r.rightOrgId === input.lenderOrgId &&
          [input.accounts.lenderLoan, input.accounts.lenderIncome].includes(
            r.rightCode,
          ));
      if (used)
        issues.push(
          `Elimination rule "${r.name}" already uses one of the loan accounts; loans are eliminated by their exact amounts, so delete the rule or use other accounts`,
        );
    }
    if (issues.length)
      throw new DomainError(
        "VALIDATION_FAILED",
        issues[0]!,
        HttpStatus.UNPROCESSABLE_ENTITY,
        { issues },
      );
    const loan = await this.prisma.$transaction(async (tx) => {
      const number = await nextCounter(tx, org.id, "intercompany_loan");
      const doc = await this.store.collection(intercompanyLoans).insertOne({
        groupId,
        number,
        lenderOrgId: lender.id,
        borrowerOrgId: borrower.id,
        currency,
        principal: new D(input.principal).toFixed(minorUnits(currency)),
        ratePercent: new D(input.ratePercent).toFixed(),
        startDate: toDbDate(input.startDate),
        maturityDate: toDbDate(input.maturityDate),
        description: input.description.trim(),
        accounts: input.accounts,
        events: [],
        createdById: actor.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: "intercompany_loan.created",
        entityType: "intercompany_loan",
        entityId: doc.id,
        data: {
          groupId,
          reference: ref(number),
          lenderOrgId: lender.id,
          borrowerOrgId: borrower.id,
          currency,
          principal: doc.principal,
          ratePercent: doc.ratePercent,
          startDate: input.startDate,
          maturityDate: input.maturityDate,
        },
      });
      return doc;
    });
    return this.view(loan, orgs, today);
  }

  private async accountIssues(
    input: LoanInput,
    lenderName: string,
    borrowerName: string,
  ) {
    const issues: string[] = [];
    for (const [key, spec] of Object.entries(LOAN_ACCOUNTS) as [
      keyof LoanInput["accounts"],
      (typeof LOAN_ACCOUNTS)[keyof LoanInput["accounts"]],
    ][]) {
      const oid =
        spec.side === "lender" ? input.lenderOrgId : input.borrowerOrgId;
      const who = spec.side === "lender" ? lenderName : borrowerName;
      const code = input.accounts[key];
      const acc = await this.asOrg(
        oid,
        async () =>
          await this.prisma.account.findFirst({ where: { orgId: oid, code } }),
      );
      if (!acc)
        issues.push(`${who} has no account ${code} for the ${spec.label}`);
      else if (
        acc.type !== spec.type ||
        (spec.bank && !["BANK", "CASH"].includes(acc.subtype ?? "")) ||
        (!spec.bank &&
          spec.type === "ASSET" &&
          ["BANK", "CASH"].includes(acc.subtype ?? ""))
      )
        issues.push(`${who}: ${code} ${acc.name} cannot be the ${spec.label}`);
      else if (!acc.isActive || !acc.isPostable)
        issues.push(
          `${who}: ${code} ${acc.name} is not an active posting account`,
        );
    }
    return issues;
  }

  private async loan(org: OrgContext, groupId: string, loanId: string) {
    await this.group(org, groupId);
    const l = await this.store
      .collection(intercompanyLoans)
      .findOne({ id: loanId, groupId });
    if (!l)
      throw new DomainError(
        "NOT_FOUND",
        "Loan not found",
        HttpStatus.NOT_FOUND,
      );
    return l;
  }

  async recordEvent(
    org: OrgContext,
    actor: Actor,
    groupId: string,
    loanId: string,
    input: LoanEventInput,
    today = todayIst(),
  ) {
    const found = await this.loan(org, groupId, loanId);
    const roles = await this.roles(actor.id);
    const orgs = await this.orgs([found.lenderOrgId, found.borrowerOrgId]);
    const label = (oid: string) =>
      orgs.get(oid)?.name ?? "a company you are not a member of";
    const denied = [found.lenderOrgId, found.borrowerOrgId]
      .filter((oid) => !this.can(roles, oid, "journals.post"))
      .map((oid) => `You need journals.post in ${label(oid)}`);
    if (denied.length)
      throw new DomainError(
        "FORBIDDEN",
        "You need to be able to post journals in both companies",
        HttpStatus.FORBIDDEN,
        { issues: denied },
      );
    if (input.date > today)
      throw new DomainError(
        "VALIDATION_FAILED",
        "Record what has happened: the date cannot be in the future",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    const lender = orgs.get(found.lenderOrgId)!;
    const borrower = orgs.get(found.borrowerOrgId)!;
    const scale = minorUnits(found.currency);
    const updated = await this.prisma.$transaction(async (tx) => {
      await holdLock(`intercompany_loans:${found.id}`);
      const l = (await this.store
        .collection(intercompanyLoans)
        .findById(found.id))!;
      const terms = this.terms(l);
      const events = this.events(l);
      let amount = input.amount?.trim() || null;
      if (input.kind === "INTEREST" && !amount)
        amount = icInterestDue(terms, events, input.date, scale).amount;
      if (input.kind === "INTEREST" && amount && new D(amount).isZero())
        throw new DomainError(
          "NOTHING_DUE",
          "No interest is due for that period",
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
      const issues = icLoanEventIssues(
        terms,
        events,
        { kind: input.kind, date: input.date, amount: amount ?? "" },
        scale,
      );
      if (issues.length)
        throw new DomainError(
          "VALIDATION_FAILED",
          issues[0]!,
          HttpStatus.UNPROCESSABLE_ENTITY,
          { issues },
        );
      const amt = new D(amount!).toFixed(scale);
      const lines = await this.lines(
        l,
        input.kind,
        amt,
        lender.name,
        borrower.name,
      );
      const reference = ref(l.number);
      const what = {
        ADVANCE: "Intercompany loan advanced",
        INTEREST: "Interest on intercompany loan",
        REPAYMENT: "Intercompany loan repaid",
      }[input.kind];
      await useOrgInTx(tx, lender.id);
      const le = await this.journals.postSystemEntry(
        tx,
        { id: lender.id, functionalCurrency: l.currency },
        actor,
        {
          date: input.date,
          memo: `${what} ${input.kind === "REPAYMENT" ? "by" : "to"} ${borrower.name}: ${l.description}`,
          reference,
          source: "INTERCOMPANY",
          lines: lines.lender,
        },
      );
      await useOrgInTx(tx, borrower.id);
      const be = await this.journals.postSystemEntry(
        tx,
        { id: borrower.id, functionalCurrency: l.currency },
        actor,
        {
          date: input.date,
          memo: `${what} ${input.kind === "REPAYMENT" ? "to" : "from"} ${lender.name}: ${l.description}`,
          reference,
          source: "INTERCOMPANY",
          lines: lines.borrower,
        },
      );
      await useOrgInTx(tx, org.id);
      const event: IcLoanEventDoc = {
        id: randomUUID(),
        kind: input.kind,
        date: toDbDate(input.date),
        amount: amt,
        lenderEntryId: le.id,
        borrowerEntryId: be.id,
        reversedOn: null,
        lenderReversalId: null,
        borrowerReversalId: null,
        createdById: actor.id,
        createdAt: new Date(),
      };
      await this.store
        .collection(intercompanyLoans)
        .updateOne(
          { id: l.id },
          { $push: { events: event }, $set: { updatedAt: new Date() } },
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: "intercompany_loan.event_posted",
        entityType: "intercompany_loan",
        entityId: l.id,
        data: {
          groupId,
          reference,
          kind: input.kind,
          date: input.date,
          amount: amt,
          lenderEntry: le.entryNumber,
          borrowerEntry: be.entryNumber,
        },
      });
      return (await this.store.collection(intercompanyLoans).findById(l.id))!;
    });
    return this.view(updated, orgs, today);
  }

  /** Both companies' journal lines for an event, checked against each company's chart. */
  private async lines(
    l: IntercompanyLoanDoc,
    kind: IcLoanEventKind,
    amount: string,
    lenderName: string,
    borrowerName: string,
  ) {
    const ids = async (oid: string, codes: string[]) => {
      const list = await this.asOrg(
        oid,
        async () =>
          await this.prisma.account.findMany({
            where: { orgId: oid, code: { in: codes } },
          }),
      );
      return new Map(list.map((a) => [a.code, a.id]));
    };
    const a = l.accounts;
    const lend = await ids(l.lenderOrgId, [
      a.lenderLoan,
      a.lenderBank,
      a.lenderIncome,
    ]);
    const borr = await ids(l.borrowerOrgId, [
      a.borrowerLoan,
      a.borrowerBank,
      a.borrowerExpense,
    ]);
    const L = (code: string) => lend.get(code) ?? "";
    const B = (code: string) => borr.get(code) ?? "";
    const lender: JournalLineInput[] =
      kind === "ADVANCE"
        ? [
            {
              accountId: L(a.lenderLoan),
              debit: amount,
              description: `Loan to ${borrowerName}`,
            },
            {
              accountId: L(a.lenderBank),
              credit: amount,
              description: `Paid to ${borrowerName}`,
            },
          ]
        : kind === "INTEREST"
          ? [
              {
                accountId: L(a.lenderLoan),
                debit: amount,
                description: `Interest due from ${borrowerName}`,
              },
              {
                accountId: L(a.lenderIncome),
                credit: amount,
                description: `Interest on loan to ${borrowerName}`,
              },
            ]
          : [
              {
                accountId: L(a.lenderBank),
                debit: amount,
                description: `Received from ${borrowerName}`,
              },
              {
                accountId: L(a.lenderLoan),
                credit: amount,
                description: `Repaid by ${borrowerName}`,
              },
            ];
    const borrower: JournalLineInput[] =
      kind === "ADVANCE"
        ? [
            {
              accountId: B(a.borrowerBank),
              debit: amount,
              description: `Received from ${lenderName}`,
            },
            {
              accountId: B(a.borrowerLoan),
              credit: amount,
              description: `Loan from ${lenderName}`,
            },
          ]
        : kind === "INTEREST"
          ? [
              {
                accountId: B(a.borrowerExpense),
                debit: amount,
                description: `Interest on loan from ${lenderName}`,
              },
              {
                accountId: B(a.borrowerLoan),
                credit: amount,
                description: `Interest due to ${lenderName}`,
              },
            ]
          : [
              {
                accountId: B(a.borrowerLoan),
                debit: amount,
                description: `Repaid to ${lenderName}`,
              },
              {
                accountId: B(a.borrowerBank),
                credit: amount,
                description: `Paid to ${lenderName}`,
              },
            ];
    if ([...lender, ...borrower].some((x) => !x.accountId))
      throw new DomainError(
        "VALIDATION_FAILED",
        "One of the loan accounts no longer exists in its company",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    return { lender, borrower };
  }

  /** Reverses the latest event still in force, in both companies (journals.reverse in both). */
  async reverseEvent(
    org: OrgContext,
    actor: Actor,
    groupId: string,
    loanId: string,
    eventId: string,
    input: { date: string },
    today = todayIst(),
  ) {
    const found = await this.loan(org, groupId, loanId);
    const roles = await this.roles(actor.id);
    const orgs = await this.orgs([found.lenderOrgId, found.borrowerOrgId]);
    const label = (oid: string) =>
      orgs.get(oid)?.name ?? "a company you are not a member of";
    const denied = [found.lenderOrgId, found.borrowerOrgId]
      .filter((oid) => !this.can(roles, oid, "journals.reverse"))
      .map((oid) => `You need journals.reverse in ${label(oid)}`);
    if (denied.length)
      throw new DomainError(
        "FORBIDDEN",
        "You need to be able to reverse journals in both companies",
        HttpStatus.FORBIDDEN,
        { issues: denied },
      );
    const lender = orgs.get(found.lenderOrgId)!;
    const borrower = orgs.get(found.borrowerOrgId)!;
    const updated = await this.prisma.$transaction(async (tx) => {
      await holdLock(`intercompany_loans:${found.id}`);
      const l = (await this.store
        .collection(intercompanyLoans)
        .findById(found.id))!;
      const live = l.events.filter((e) => !e.reversedOn);
      const e = live.find((x) => x.id === eventId);
      if (!e)
        throw new DomainError(
          l.events.some((x) => x.id === eventId)
            ? "ALREADY_REVERSED"
            : "NOT_FOUND",
          l.events.some((x) => x.id === eventId)
            ? "This event is already reversed"
            : "Event not found",
          l.events.some((x) => x.id === eventId)
            ? HttpStatus.CONFLICT
            : HttpStatus.NOT_FOUND,
        );
      const latest = [...live]
        .sort(
          (a, b) =>
            fromDbDate(a.date).localeCompare(fromDbDate(b.date)) ||
            a.createdAt.getTime() - b.createdAt.getTime(),
        )
        .pop()!;
      if (latest.id !== e.id)
        throw new DomainError(
          "NOT_LATEST",
          "Reverse the later events first: only the latest event can be reversed",
          HttpStatus.CONFLICT,
        );
      if (input.date < fromDbDate(e.date))
        throw new DomainError(
          "VALIDATION_FAILED",
          "The reversal cannot be dated before the event",
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
      const reference = ref(l.number);
      await useOrgInTx(tx, lender.id);
      const lr = await this.journals.reverseSystemEntry(
        tx,
        { id: lender.id, functionalCurrency: l.currency },
        actor,
        e.lenderEntryId,
        { date: input.date, memo: `Reversal of ${reference}` },
      );
      await useOrgInTx(tx, borrower.id);
      const br = await this.journals.reverseSystemEntry(
        tx,
        { id: borrower.id, functionalCurrency: l.currency },
        actor,
        e.borrowerEntryId,
        { date: input.date, memo: `Reversal of ${reference}` },
      );
      await useOrgInTx(tx, org.id);
      const events = l.events.map((x) =>
        x.id === e.id
          ? {
              ...x,
              reversedOn: toDbDate(input.date),
              lenderReversalId: lr.id,
              borrowerReversalId: br.id,
            }
          : x,
      );
      await this.store
        .collection(intercompanyLoans)
        .updateOne({ id: l.id }, { $set: { events, updatedAt: new Date() } });
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: "intercompany_loan.event_reversed",
        entityType: "intercompany_loan",
        entityId: l.id,
        data: {
          groupId,
          reference,
          eventId: e.id,
          kind: e.kind,
          date: input.date,
          lenderReversal: lr.entryNumber,
          borrowerReversal: br.entryNumber,
        },
      });
      return (await this.store.collection(intercompanyLoans).findById(l.id))!;
    });
    return this.view(updated, orgs, today);
  }

  // ------------------------------------------------------------------ cash pooling (TRS-007)

  async pool(
    org: OrgContext,
    userId: string,
    groupId: string,
    today = todayIst(),
  ) {
    const g = await this.group(org, groupId);
    const roles = await this.roles(userId);
    const names = await this.orgs(g.members.map((m) => m.memberOrgId));
    const blocked = g.members.filter(
      (m) => !this.can(roles, m.memberOrgId, "reports.read"),
    );
    if (blocked.length)
      throw new DomainError(
        "FORBIDDEN",
        "You need report access in every organisation of the group",
        HttpStatus.FORBIDDEN,
        {
          issues: blocked.map(
            (m) =>
              `No report access in ${names.get(m.memberOrgId)?.name ?? "an organisation you are not a member of"}`,
          ),
        },
      );
    const settings = await this.store
      .collection(cashPoolSettings)
      .findOne({ groupId });
    const policy = settings
      ? {
          creditRate: new D(settings.creditRate).toFixed(),
          debitRate: new D(settings.debitRate).toFixed(),
        }
      : DEFAULT_POOL;
    const targets = settings?.targets ?? {};
    const members = [];
    const rateDates: Record<string, string | null> = {};
    for (const m of g.members) {
      const oid = m.memberOrgId;
      const tb = await this.asOrg(
        oid,
        async () => await this.reports.trialBalance(oid, { asOf: today }),
      );
      const cur = names.get(oid)?.functionalCurrency ?? tb.currency;
      const rate = g.rates.find(
        (r) => r.memberOrgId === oid && fromDbDate(r.periodEnd) <= today,
      );
      rateDates[oid] = rate ? fromDbDate(rate.periodEnd) : null;
      members.push({
        entityId: oid,
        name: names.get(oid)?.name ?? oid,
        currency: cur,
        accounts: tb.rows
          .filter(
            (r) =>
              r.type === "ASSET" && ["BANK", "CASH"].includes(r.subtype ?? ""),
          )
          .map((r) => ({
            code: r.code,
            name: r.name,
            balance: new D(r.netDebit).minus(r.netCredit).toFixed(),
          })),
        target: targets[oid] ?? "0",
        rate: rate ? rate.closing.toFixed() : null,
      });
    }
    const scale = minorUnits(g.currency);
    const result = cashPool(g.currency, members, policy, scale);
    return {
      asOf: today,
      group: { id: g.id, name: g.name },
      policy,
      targets,
      rateDates,
      accounts: Object.fromEntries(
        members.map((m) => [m.entityId, m.accounts]),
      ),
      ...result,
      note: "Bank and cash balances are from each company's posted journals. Sweeps are suggestions: Talk2Tax never moves money. Record a transfer between companies as an intercompany loan.",
    };
  }

  async setPool(
    org: OrgContext,
    actor: Actor,
    groupId: string,
    input: PoolSettingsInput,
  ) {
    const g = await this.group(org, groupId);
    const unknown = Object.keys(input.targets).filter(
      (k) => !g.members.some((m) => m.memberOrgId === k),
    );
    const issues = poolPolicyIssues(input);
    if (unknown.length)
      issues.push("Every balance to keep must be for a company in the group");
    if (issues.length)
      throw new DomainError(
        "VALIDATION_FAILED",
        issues[0]!,
        HttpStatus.UNPROCESSABLE_ENTITY,
        { issues },
      );
    const before = await this.store
      .collection(cashPoolSettings)
      .findOne({ groupId });
    await this.prisma.$transaction(async (tx) => {
      await this.store
        .collection(cashPoolSettings)
        .updateOne(
          { groupId },
          {
            $set: {
              creditRate: input.creditRate,
              debitRate: input.debitRate,
              targets: input.targets,
              updatedById: actor.id,
              updatedAt: new Date(),
            },
          },
          { upsert: true },
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: "cash_pool.settings_changed",
        entityType: "consolidation_group",
        entityId: groupId,
        data: {
          before: before
            ? {
                creditRate: new D(before.creditRate).toFixed(),
                debitRate: new D(before.debitRate).toFixed(),
                targets: before.targets,
              }
            : null,
          after: { ...input },
        },
      });
    });
    return this.pool(org, actor.id, groupId);
  }
}
