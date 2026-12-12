import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import {
  BENEFIT_KIND_LABEL,
  benefitAccrual,
  benefitPlanIssues,
  benefitTotals,
  D,
  gratuityPayableOnExit,
  gratuityProvision,
  GRATUITY_CEILING,
  insuranceShare,
  type BenefitEmployee,
  type BenefitKind,
  type BenefitPlanFacts,
} from "@talk2tax/accounting-engine";
import { hasPermission } from "@talk2tax/security";
import { ChartService } from "../accounts/chart.service";
import { AuditService } from "../audit/audit.service";
import { fromDbDate, todayIso } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService, Tx } from "../common/prisma.service";
import {
  benefitPlans,
  benefitPostings,
  type BenefitPlanDoc,
  type BenefitPostingDoc,
} from "../db/collections/employee-benefits";
import { JournalsService } from "../journals/journals.service";
import type { PayrollOrg } from "./payroll.service";

const ACCOUNTS = {
  expense: {
    code: "6120",
    name: "Employee Benefits",
    type: "EXPENSE" as const,
    subtype: "PAYROLL_EXPENSE",
    parentCode: "6000",
    description:
      "Gratuity, insurance and other employee benefits accrued each month (PAY-015).",
  },
  gratuity: {
    code: "2420",
    name: "Gratuity Provision",
    type: "LIABILITY" as const,
    subtype: "PAYROLL_LIABILITY",
    parentCode: "2000",
    description: "Gratuity provided for employees' service so far (PAY-015).",
  },
  payable: {
    code: "2421",
    name: "Employee Benefits Payable",
    type: "LIABILITY" as const,
    subtype: "PAYROLL_LIABILITY",
    parentCode: "2000",
    description:
      "Monthly employee benefits accrued and not yet paid (PAY-015).",
  },
  prepaid: {
    code: "1410",
    name: "Prepaid Employee Benefits",
    type: "ASSET" as const,
    subtype: "PREPAID",
    parentCode: "1400",
    description:
      "Insurance premiums paid ahead for employees, spread over the cover (PAY-015).",
  },
};
const CREDIT: Record<BenefitKind, keyof typeof ACCOUNTS> = {
  GRATUITY: "gratuity",
  INSURANCE: "prepaid",
  MONTHLY: "payable",
};
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const monthEnd = (ym: string) =>
  new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0))
    .toISOString()
    .slice(0, 10);
const ref = (n: number) => `BEN-${String(n).padStart(4, "0")}`;

export interface BenefitPlanBody {
  name: string;
  kind: BenefitKind;
  amount?: string | null;
  startMonth?: string | null;
  coverMonths?: number | null;
  ceiling?: string | null;
  employeeIds?: string[] | null;
  paidOn?: string | null;
  bankAccountId?: string | null;
}

/** Employee benefits accounting (PAY-015): gratuity provision, insurance premiums and monthly benefits accrued each month. */
@Injectable()
export class EmployeeBenefitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
    private readonly journals: JournalsService,
    private readonly chart: ChartService,
  ) {}

  /** Everyone on the payroll at some point, with monthly wages (WAGES components) in force at a date. */
  private async employees(
    orgId: string,
    asOf: string,
  ): Promise<(BenefitEmployee & { code: string; name: string })[]> {
    const rows = await this.prisma.employee.findMany({
      where: { orgId },
      include: {
        structures: {
          include: { components: true },
          orderBy: { effectiveFrom: "asc" },
        },
      },
      orderBy: { code: "asc" },
    });
    return rows.map((e) => {
      const s =
        [...e.structures]
          .reverse()
          .find((x) => fromDbDate(x.effectiveFrom) <= asOf) ?? e.structures[0];
      const wages = (s?.components ?? [])
        .filter((c) => c.kind === "WAGES")
        .reduce((a, c) => a.plus(c.monthlyAmount.toString()), new D(0));
      return {
        id: e.id,
        code: e.code,
        name: e.name,
        joined: fromDbDate(e.dateOfJoining),
        left: e.dateOfLeaving ? fromDbDate(e.dateOfLeaving) : null,
        wages: wages.toFixed(2),
      };
    });
  }

  private facts(p: BenefitPlanDoc): BenefitPlanFacts {
    return {
      id: p.id,
      kind: p.kind,
      amount: p.amount,
      startMonth: p.startMonth,
      coverMonths: p.coverMonths,
      ceiling: p.ceiling,
      endMonth: p.endMonth,
      employeeIds: p.employeeIds,
    };
  }

  private async posted(): Promise<BenefitPostingDoc[]> {
    return (
      await this.store.collection(benefitPostings).find({ status: "POSTED" })
    ).sort((a, b) => a.period.localeCompare(b.period));
  }

  /** Gratuity already provided, by employee, from posted months. */
  private provided(postings: readonly BenefitPostingDoc[]) {
    const m = new Map<string, string>();
    for (const p of postings)
      for (const l of p.lines)
        if (l.kind === "GRATUITY" && l.employeeId)
          m.set(
            l.employeeId,
            new D(m.get(l.employeeId) ?? 0).plus(l.amount).toFixed(2),
          );
    return m;
  }

  private async accrual(orgId: string, period: string) {
    // One at a time: queries inside a transaction share its session.
    const plans = await this.store.collection(benefitPlans).find({});
    const postings = await this.posted();
    const employees = await this.employees(orgId, monthEnd(period));
    const lines = benefitAccrual(
      plans.map((p) => this.facts(p)),
      employees,
      period,
      this.provided(postings.filter((p) => p.period < period)),
    );
    return { plans, postings, employees, lines, totals: benefitTotals(lines) };
  }

  async overview(orgId: string, period: string) {
    if (!MONTH.test(period))
      throw new DomainError(
        "INVALID_PERIOD",
        "Expected a month like 2027-04",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    const { plans, postings, employees, lines, totals } = await this.accrual(
      orgId,
      period,
    );
    const name = new Map(employees.map((e) => [e.id, `${e.name} (${e.code})`]));
    const all = await this.store.collection(benefitPostings).find({});
    const thisMonth = postings.find((p) => p.period === period) ?? null;
    const end = monthEnd(period);
    const gratuity =
      plans.find((p) => p.kind === "GRATUITY" && p.status === "ACTIVE") ?? null;
    const provided = this.provided(postings);
    return {
      period,
      plans: plans
        .sort((a, b) => a.number - b.number)
        .map((p) => ({
          id: p.id,
          reference: ref(p.number),
          name: p.name,
          kind: p.kind,
          kindLabel: BENEFIT_KIND_LABEL[p.kind],
          amount: p.amount,
          startMonth: p.startMonth,
          coverMonths: p.coverMonths,
          ceiling: p.ceiling,
          employees: p.employeeIds
            ? p.employeeIds.map((id) => name.get(id) ?? "Removed employee")
            : null,
          paidOn: p.paidOn,
          paymentJournalEntryId: p.paymentJournalEntryId,
          status: p.status,
          endMonth: p.endMonth,
          thisMonth:
            p.kind === "INSURANCE" && p.amount && p.startMonth
              ? insuranceShare(
                  p.amount,
                  p.startMonth,
                  p.coverMonths ?? 12,
                  period,
                ).toFixed(2)
              : null,
        })),
      preview: thisMonth
        ? null
        : {
            total: totals.total.toFixed(2),
            byKind: {
              GRATUITY: totals.GRATUITY.toFixed(2),
              INSURANCE: totals.INSURANCE.toFixed(2),
              MONTHLY: totals.MONTHLY.toFixed(2),
            },
            lines: lines.map((l) => ({
              planId: l.planId,
              kind: l.kind,
              employee: l.employeeId
                ? (name.get(l.employeeId) ?? "Removed employee")
                : null,
              amount: l.amount.toFixed(2),
            })),
          },
      posting: thisMonth
        ? {
            id: thisMonth.id,
            total: thisMonth.total,
            journalEntryId: thisMonth.journalEntryId,
          }
        : null,
      gratuity: gratuity
        ? employees
            .filter((e) => e.joined <= end && (!e.left || e.left >= end))
            .map((e) => {
              const exit = gratuityPayableOnExit(
                e.wages,
                e.joined,
                end,
                gratuity.ceiling ?? GRATUITY_CEILING,
              );
              return {
                employeeId: e.id,
                employee: `${e.name} (${e.code})`,
                joined: e.joined,
                wages: e.wages,
                provision: gratuityProvision(
                  e.wages,
                  e.joined,
                  end,
                  gratuity.ceiling ?? GRATUITY_CEILING,
                ).toFixed(2),
                providedSoFar: provided.get(e.id) ?? "0.00",
                payableIfLeft: exit.amount.toFixed(2),
                eligible: exit.eligible,
                years: exit.years,
              };
            })
        : [],
      postings: all
        .sort((a, b) => b.period.localeCompare(a.period))
        .map((p) => ({
          id: p.id,
          period: p.period,
          status: p.status,
          total: p.total,
          journalEntryId: p.journalEntryId,
          voidJournalEntryId: p.voidJournalEntryId,
        })),
    };
  }

  private async bank(tx: Tx, orgId: string, id: string) {
    const b = await tx.account.findFirst({ where: { id, orgId } });
    if (
      !b ||
      !b.isPostable ||
      !b.isActive ||
      !["BANK", "CASH"].includes(b.subtype ?? "")
    )
      throw new DomainError(
        "INVALID_BANK_ACCOUNT",
        "Choose an active bank or cash account",
      );
    return b;
  }

  async createPlan(
    org: PayrollOrg,
    actor: { id: string },
    body: BenefitPlanBody,
  ) {
    const issues = benefitPlanIssues(body);
    if (body.kind === "INSURANCE" && (!body.paidOn || !body.bankAccountId))
      issues.push("Enter when the premium was paid and from which account");
    if (issues.length)
      throw new DomainError(
        "INVALID_BENEFIT",
        issues.join("; "),
        HttpStatus.UNPROCESSABLE_ENTITY,
        { issues },
      );
    if (body.kind === "INSURANCE" && !hasPermission(org.role, "journals.post"))
      throw new DomainError(
        "FORBIDDEN",
        `Your role (${org.role}) cannot post the premium; it needs journals.post`,
        HttpStatus.FORBIDDEN,
      );
    if (
      body.kind === "GRATUITY" &&
      (await this.store
        .collection(benefitPlans)
        .findOne({ kind: "GRATUITY", status: "ACTIVE" }))
    )
      throw new DomainError(
        "GRATUITY_EXISTS",
        "There is already a gratuity provision",
        HttpStatus.CONFLICT,
      );
    if (body.employeeIds?.length) {
      const n = await this.prisma.employee.count({
        where: { orgId: org.id, id: { in: body.employeeIds } },
      });
      if (n !== new Set(body.employeeIds).size)
        throw new DomainError(
          "INVALID_EMPLOYEES",
          "Some employees were not found",
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
    }
    const id = await this.prisma.$transaction(async (tx) => {
      const number = await this.store.nextTenantSequence("benefit_plan");
      let paymentJournalEntryId: string | null = null;
      if (body.kind === "INSURANCE") {
        const bank = await this.bank(tx, org.id, body.bankAccountId!);
        const { prepaid } = await this.chart.ensure(
          tx,
          org.id,
          actor.id,
          { prepaid: ACCOUNTS.prepaid },
          "Employee benefits",
        );
        const memo = `${ref(number)} · ${body.name.trim()} premium`;
        const amount = new D(body.amount!).toFixed(2);
        const je = await this.journals.postSystemEntry(tx, org, actor, {
          date: body.paidOn!,
          source: "PAYROLL",
          memo,
          reference: ref(number),
          lines: [
            {
              accountId: prepaid,
              currency: org.functionalCurrency,
              debit: amount,
              description: memo,
            },
            {
              accountId: bank.id,
              currency: org.functionalCurrency,
              credit: amount,
              description: memo,
            },
          ],
        });
        paymentJournalEntryId = je.id;
      }
      const doc = (await this.store.collection(benefitPlans).insertOne({
        number,
        name: body.name.trim(),
        kind: body.kind,
        amount:
          body.kind === "GRATUITY" ? null : new D(body.amount!).toFixed(2),
        startMonth: body.kind === "GRATUITY" ? null : body.startMonth!,
        coverMonths: body.kind === "INSURANCE" ? body.coverMonths! : null,
        ceiling:
          body.kind === "GRATUITY"
            ? new D(body.ceiling ?? GRATUITY_CEILING).toFixed(2)
            : null,
        employeeIds: body.employeeIds?.length
          ? [...new Set(body.employeeIds)]
          : null,
        paidOn: body.kind === "INSURANCE" ? body.paidOn! : null,
        bankAccountId: body.kind === "INSURANCE" ? body.bankAccountId! : null,
        paymentJournalEntryId,
        status: "ACTIVE",
        endMonth: null,
        createdById: actor.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as never)) as unknown as BenefitPlanDoc;
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: "payroll.benefit_plan_created",
        entityType: "benefit_plan",
        entityId: doc.id,
        data: {
          reference: ref(number),
          name: doc.name,
          kind: doc.kind,
          amount: doc.amount,
          paymentJournalEntryId,
        },
      });
      return doc.id;
    });
    return { id };
  }

  /** Stop accruing a plan after a month (insurance stops by itself when its cover ends). */
  async endPlan(
    orgId: string,
    actor: { id: string },
    id: string,
    endMonth: string,
  ) {
    if (!MONTH.test(endMonth))
      throw new DomainError(
        "INVALID_PERIOD",
        "Expected a month like 2027-04",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    const p = await this.store.collection(benefitPlans).findById(id);
    if (!p)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Benefit not found",
      });
    if (p.status === "ENDED")
      throw new DomainError(
        "ALREADY_ENDED",
        `${p.name} has already ended`,
        HttpStatus.CONFLICT,
      );
    const later = (await this.posted()).find(
      (x) => x.period > endMonth && x.lines.some((l) => l.planId === id),
    );
    if (later)
      throw new DomainError(
        "POSTED_AFTER",
        `${later.period} is already posted with this benefit; void it first`,
        HttpStatus.CONFLICT,
      );
    await this.prisma.$transaction(async (tx) => {
      await this.store
        .collection(benefitPlans)
        .updateOne(
          { id },
          { $set: { status: "ENDED", endMonth, updatedAt: new Date() } },
        );
      await this.audit.append(tx, {
        orgId,
        actorId: actor.id,
        action: "payroll.benefit_plan_ended",
        entityType: "benefit_plan",
        entityId: id,
        data: { name: p.name, endMonth },
      });
    });
    return { ended: true };
  }

  /** Post a month's benefits in one journal: Dr employee benefits, Cr gratuity provision / prepaid benefits / benefits payable. */
  async post(org: PayrollOrg, actor: { id: string }, period: string) {
    if (!hasPermission(org.role, "journals.post"))
      throw new DomainError(
        "FORBIDDEN",
        `Your role (${org.role}) cannot post; it needs journals.post`,
        HttpStatus.FORBIDDEN,
      );
    if (!MONTH.test(period))
      throw new DomainError(
        "INVALID_PERIOD",
        "Expected a month like 2027-04",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    const id = await this.prisma.$transaction(async (tx) => {
      const { postings, lines, totals } = await this.accrual(org.id, period);
      if (postings.some((p) => p.period === period))
        throw new DomainError(
          "ALREADY_POSTED",
          `Benefits for ${period} are already posted`,
          HttpStatus.CONFLICT,
        );
      const later = postings.find((p) => p.period > period);
      if (later)
        throw new DomainError(
          "LATER_MONTH_POSTED",
          `${later.period} is already posted; months are posted in order`,
          HttpStatus.CONFLICT,
        );
      if (!lines.length)
        throw new DomainError(
          "NOTHING_TO_POST",
          `No benefits to accrue for ${period}`,
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
      const acc = await this.chart.ensure(
        tx,
        org.id,
        actor.id,
        ACCOUNTS,
        "Employee benefits",
      );
      const c = org.functionalCurrency;
      const memo = `Employee benefits for ${period}`;
      const journal: {
        accountId: string;
        currency: string;
        debit?: string;
        credit?: string;
        description: string;
      }[] = [];
      for (const kind of ["GRATUITY", "INSURANCE", "MONTHLY"] as const) {
        const amt = totals[kind];
        if (amt.isZero()) continue;
        const label = BENEFIT_KIND_LABEL[kind];
        const pos = amt.gt(0);
        journal.push({
          accountId: acc.expense,
          currency: c,
          description: label,
          ...(pos
            ? { debit: amt.toFixed(2) }
            : { credit: amt.abs().toFixed(2) }),
        });
        journal.push({
          accountId: acc[CREDIT[kind]],
          currency: c,
          description: label,
          ...(pos
            ? { credit: amt.toFixed(2) }
            : { debit: amt.abs().toFixed(2) }),
        });
      }
      const je = await this.journals.postSystemEntry(tx, org, actor, {
        date: monthEnd(period),
        source: "PAYROLL",
        memo,
        reference: `BEN-${period}`,
        lines: journal,
      });
      const doc = (await this.store.collection(benefitPostings).insertOne({
        period,
        status: "POSTED",
        lines: lines.map((l) => ({
          planId: l.planId,
          kind: l.kind,
          employeeId: l.employeeId,
          amount: l.amount.toFixed(2),
        })),
        total: totals.total.toFixed(2),
        journalEntryId: je.id,
        voidJournalEntryId: null,
        createdById: actor.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as never)) as unknown as BenefitPostingDoc;
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: "payroll.benefits_posted",
        entityType: "benefit_posting",
        entityId: doc.id,
        data: { period, total: doc.total, journalEntryId: je.id },
      });
      return doc.id;
    });
    return { id, ...(await this.overview(org.id, period)) };
  }

  /** Void the latest posted month; its journal is reversed. */
  async void(
    org: PayrollOrg,
    actor: { id: string },
    id: string,
    input: { date: string; reason: string },
  ) {
    if (!hasPermission(org.role, "journals.reverse"))
      throw new DomainError(
        "FORBIDDEN",
        `Your role (${org.role}) cannot void it; it needs journals.reverse`,
        HttpStatus.FORBIDDEN,
      );
    await this.prisma.$transaction(async (tx) => {
      const p = await this.store.collection(benefitPostings).findById(id);
      if (!p)
        throw new NotFoundException({
          error: "NOT_FOUND",
          message: "Posting not found",
        });
      if (p.status === "VOID")
        throw new DomainError(
          "ALREADY_VOID",
          "Already void",
          HttpStatus.CONFLICT,
        );
      const later = (await this.posted()).find((x) => x.period > p.period);
      if (later)
        throw new DomainError(
          "LATER_MONTH_POSTED",
          `Void ${later.period} first`,
          HttpStatus.CONFLICT,
        );
      const rev = await this.journals.reverseSystemEntry(
        tx,
        org,
        actor,
        p.journalEntryId,
        {
          date: input.date,
          memo: `Void employee benefits for ${p.period}: ${input.reason}`,
        },
      );
      await this.store
        .collection(benefitPostings)
        .updateOne(
          { id },
          {
            $set: {
              status: "VOID",
              voidJournalEntryId: rev.id,
              updatedAt: new Date(),
            },
          },
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: "payroll.benefits_voided",
        entityType: "benefit_posting",
        entityId: id,
        data: {
          period: p.period,
          reason: input.reason,
          journalEntryId: rev.id,
        },
      });
    });
    return { voided: true };
  }

  today() {
    return todayIso();
  }
}
