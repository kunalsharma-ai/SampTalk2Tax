import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import {
  D,
  payrollClaimIssues,
  payrollReimbursementTotals,
  payrollTransferDate,
  type Dec,
} from "@talk2tax/accounting-engine";
import { hasPermission } from "@talk2tax/security";
import { periodEnd } from "@talk2tax/tax-engine";
import { AuditService } from "../audit/audit.service";
import { fromDbDate, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService, Tx } from "../common/prisma.service";
import {
  EXPENSE_CLAIMS,
  expenseClaims,
  type ExpenseClaimDoc,
} from "../db/collections/expenses";
import { users } from "../db/collections/identity";
import {
  payrollReimbursements,
  type PayrollReimbursementDoc,
} from "../db/collections/payroll-reimbursements";
import { organizations } from "../db/collections/tenancy";
import { lockRow } from "../db/locks";
import { MovedTables } from "../db/moved-table";
import { JournalsService } from "../journals/journals.service";
import type { PayrollOrg } from "./payroll.service";

const LIVE = ["INCLUDED", "POSTED", "PAID"] as const;

/**
 * Expense claims paid through a pay run (PAY-009). An approved claim of an employee in a draft run
 * is included; posting the run moves it from reimbursements payable into net salaries payable (one
 * journal per claim, so each claim keeps its own record); paying the run's net salaries marks the
 * claim reimbursed with that payment's date and bank. Voiding the run, deleting the draft or taking
 * the claim out releases it, so it can be reimbursed on its own again.
 */
@Injectable()
export class PayrollReimbursementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
    private readonly journals: JournalsService,
    private readonly moved: MovedTables,
  ) {}

  /** The claims in a run and, for a draft, the approved claims that could join it with why others cannot. */
  async forRun(org: PayrollOrg, runId: string) {
    const run = await this.prisma.payRun.findFirst({
      where: { id: runId, orgId: org.id },
    });
    if (!run)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Pay run not found",
      });
    const rows = await this.store
      .collection(payrollReimbursements)
      .find(
        { payRunId: runId, status: { $in: [...LIVE] } },
        { sort: { claimNumber: 1 } },
      );
    const employees = await this.prisma.employee.findMany({
      where: { orgId: org.id },
      select: { id: true, name: true, code: true, email: true },
    });
    const employee = new Map(employees.map((e) => [e.id, e]));
    const included = rows.map((r) => ({
      claimId: r.claimId,
      number: r.claimNumber,
      employee: employee.has(r.employeeId)
        ? {
            id: r.employeeId,
            name: employee.get(r.employeeId)!.name,
            code: employee.get(r.employeeId)!.code,
          }
        : { id: r.employeeId, name: "Former employee", code: "" },
      amount: new D(r.amount).toFixed(2),
      status: r.status,
      journalEntryId: r.journalEntryId,
    }));
    const totals = payrollReimbursementTotals(rows);
    if (run.status !== "DRAFT")
      return {
        runStatus: run.status,
        total: totals.total.toFixed(2),
        included,
        available: [],
        unavailable: [],
      };

    const slips = await this.prisma.payslip.findMany({
      where: { payRunId: runId },
      select: { employeeId: true },
    });
    const claims = await this.store
      .collection(expenseClaims)
      .find({ status: "APPROVED" }, { sort: { number: 1 } });
    const facts = await this.facts(org, claims, employees);
    const ctx = {
      runId,
      currency: org.functionalCurrency,
      employeeIds: new Set(slips.map((s) => s.employeeId)),
    };
    const available: unknown[] = [];
    const unavailable: unknown[] = [];
    for (const f of facts) {
      if (f.fact.inRun?.id === runId) continue;
      const issues = payrollClaimIssues(f.fact, ctx);
      const row = {
        claimId: f.claim.id,
        number: f.claim.number,
        title: f.claim.title,
        claimant: f.claimant,
        employee: f.fact.employeeId
          ? {
              id: f.fact.employeeId,
              name: employee.get(f.fact.employeeId)?.name ?? "",
            }
          : null,
        amount: new D(f.claim.total).toFixed(2),
        currency: f.claim.currency,
        approvedOn: f.fact.approvedOn,
      };
      if (issues.length) unavailable.push({ ...row, issues });
      else available.push(row);
    }
    return {
      runStatus: run.status,
      total: totals.total.toFixed(2),
      included,
      available,
      unavailable,
    };
  }

  /** Add approved claims to a draft run. */
  async include(
    org: PayrollOrg,
    actor: { id: string },
    runId: string,
    claimIds: string[],
  ) {
    return this.prisma.$transaction(async (tx) => {
      const run = await this.lockDraft(tx, org, runId);
      const slips = await tx.payslip.findMany({
        where: { payRunId: runId },
        select: { employeeId: true },
      });
      const employees = await tx.employee.findMany({
        where: { orgId: org.id },
        select: { id: true, name: true, code: true, email: true },
      });
      const ctx = {
        runId,
        currency: org.functionalCurrency,
        employeeIds: new Set(slips.map((s) => s.employeeId)),
      };
      const added: string[] = [];
      for (const id of [...new Set(claimIds)]) {
        await lockRow(tx, "expense_claims", id, org.id);
        const claim = await this.store.collection(expenseClaims).findById(id);
        if (!claim)
          throw new NotFoundException({
            error: "NOT_FOUND",
            message: "Expense claim not found",
          });
        const [f] = await this.facts(org, [claim], employees);
        const issues = payrollClaimIssues(f.fact, ctx);
        if (issues.length)
          throw new DomainError(
            "CLAIM_NOT_PAYABLE_BY_PAYROLL",
            `${claim.number} cannot be paid through ${run.number}: ${issues.join("; ")}`,
            HttpStatus.CONFLICT,
            { issues },
          );
        await this.store.collection(payrollReimbursements).insertOne({
          payRunId: runId,
          claimId: claim.id,
          claimNumber: claim.number,
          employeeId: f.fact.employeeId!,
          amount: new D(claim.total).toFixed(2),
          status: "INCLUDED",
          journalEntryId: null,
          voidJournalEntryId: null,
          remittanceId: null,
          createdById: actor.id,
          createdAt: new Date(),
          updatedAt: new Date(),
        } as never);
        added.push(claim.number);
      }
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: "payroll.claims_included",
        entityType: "pay_run",
        entityId: runId,
        data: { payRun: run.number, claims: added },
      });
      return { included: added };
    });
  }

  /** Take a claim out of a draft run. */
  async remove(
    org: PayrollOrg,
    actor: { id: string },
    runId: string,
    claimId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const run = await this.lockDraft(tx, org, runId);
      const row = (
        await this.store
          .collection(payrollReimbursements)
          .find({ payRunId: runId, claimId, status: "INCLUDED" })
      )[0];
      if (!row)
        throw new NotFoundException({
          error: "NOT_FOUND",
          message: "That claim is not in this pay run",
        });
      await this.store
        .collection(payrollReimbursements)
        .updateOne(
          { id: row.id },
          { $set: { status: "RELEASED", updatedAt: new Date() } },
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: "payroll.claim_removed",
        entityType: "pay_run",
        entityId: runId,
        data: { payRun: run.number, claim: row.claimNumber },
      });
      return { removed: row.claimNumber };
    });
  }

  /** What the run pays back: included for a draft, posted or paid once posted. */
  async totals(
    runId: string,
  ): Promise<{ total: Dec; byEmployee: Map<string, Dec> }> {
    const rows = await this.store
      .collection(payrollReimbursements)
      .find({ payRunId: runId, status: { $in: [...LIVE] } });
    return payrollReimbursementTotals(rows);
  }

  /**
   * Inside the posting transaction: each included claim is still approved and its employee is in
   * the run, then one journal moves it into net salaries payable.
   */
  async postInTx(
    tx: Tx,
    org: PayrollOrg,
    actor: { id: string },
    run: { id: string; number: string; period: string },
    employeeIds: ReadonlySet<string>,
    netPayAccountId: string,
  ) {
    const rows = await this.store
      .collection(payrollReimbursements)
      .find({ payRunId: run.id, status: "INCLUDED" });
    if (!rows.length) return;
    const claimsAccountId =
      (await this.store.collection(organizations).findById(org.id))
        ?.claimsAccountId ?? null;
    if (!claimsAccountId)
      throw new DomainError(
        "NO_CLAIMS_ACCOUNT",
        "The organisation has no employee reimbursements account",
        HttpStatus.CONFLICT,
      );
    const problems: string[] = [];
    for (const r of rows) {
      await lockRow(tx, "expense_claims", r.claimId, org.id);
      const claim = await this.store
        .collection(expenseClaims)
        .findById(r.claimId);
      if (!claim || claim.status !== "APPROVED")
        problems.push(`${r.claimNumber}: it is no longer approved and unpaid`);
      else if (!new D(claim.total).eq(r.amount))
        problems.push(`${r.claimNumber}: its total has changed`);
      else if (!employeeIds.has(r.employeeId))
        problems.push(
          `${r.claimNumber}: the claimant has no payslip in this run`,
        );
    }
    if (problems.length)
      throw new DomainError(
        "PAYROLL_CLAIMS_CHANGED",
        `Take these claims out of ${run.number} before posting`,
        HttpStatus.CONFLICT,
        { issues: problems },
      );
    for (const r of rows) {
      const claim = (await this.store
        .collection(expenseClaims)
        .findById(r.claimId))!;
      const date = payrollTransferDate(
        periodEnd(run.period),
        fromDbDate(claim.postingDate!),
      );
      const je = await this.journals.postSystemEntry(tx, org, actor, {
        date,
        source: "PAYROLL",
        memo: `${claim.number} paid with salaries (${run.number})`,
        reference: claim.number,
        lines: [
          {
            accountId: claimsAccountId,
            currency: org.functionalCurrency,
            debit: r.amount,
            description: `Expense claim ${claim.number}`,
          },
          {
            accountId: netPayAccountId,
            currency: org.functionalCurrency,
            credit: r.amount,
            description: `Expense claim ${claim.number} added to net pay`,
          },
        ],
      });
      await this.store
        .collection(payrollReimbursements)
        .updateOne(
          { id: r.id },
          {
            $set: {
              status: "POSTED",
              journalEntryId: je.id,
              updatedAt: new Date(),
            },
          },
        );
    }
  }

  /** Inside the void transaction (posted run) or delete (draft): the claims go back to being owed on their own. */
  async releaseInTx(
    tx: Tx,
    org: PayrollOrg,
    actor: { id: string },
    runId: string,
    voiding?: { date: string; number: string; reason: string },
  ) {
    const rows = await this.store
      .collection(payrollReimbursements)
      .find({ payRunId: runId, status: { $in: ["INCLUDED", "POSTED"] } });
    for (const r of rows) {
      let voidJournalEntryId: string | null = null;
      if (r.status === "POSTED" && r.journalEntryId) {
        if (!voiding)
          throw new DomainError(
            "PAY_RUN_POSTED",
            "A posted run's claims are released by voiding the run",
            HttpStatus.CONFLICT,
          );
        voidJournalEntryId = (
          await this.journals.reverseSystemEntry(
            tx,
            org,
            actor,
            r.journalEntryId,
            {
              date: voiding.date,
              memo: `Void ${voiding.number}: ${voiding.reason} (${r.claimNumber})`,
            },
          )
        ).id;
      }
      await this.store
        .collection(payrollReimbursements)
        .updateOne(
          { id: r.id },
          {
            $set: {
              status: "RELEASED",
              voidJournalEntryId,
              updatedAt: new Date(),
            },
          },
        );
    }
  }

  /** Inside the NET_PAY payment: every posted claim of the run is reimbursed by that payment. */
  async paidInTx(
    tx: Tx,
    org: PayrollOrg,
    actor: { id: string },
    runId: string,
    payment: {
      id: string;
      number: string;
      date: string;
      bankAccountId: string;
      reference: string;
    },
  ) {
    const rows = await this.store
      .collection(payrollReimbursements)
      .find({ payRunId: runId, status: "POSTED" });
    for (const r of rows) {
      await lockRow(tx, "expense_claims", r.claimId, org.id);
      await this.moved.update(tx, EXPENSE_CLAIMS, org.id, r.claimId, {
        status: "REIMBURSED",
        reimbursementJournalEntryId: r.journalEntryId,
        reimbursedOn: toDbDate(payment.date),
        reimbursedById: actor.id,
        bankAccountId: payment.bankAccountId,
        reimbursementReference:
          `${payment.number} · ${payment.reference}`.slice(0, 200),
        updatedAt: new Date(),
      });
      await this.store
        .collection(payrollReimbursements)
        .updateOne(
          { id: r.id },
          {
            $set: {
              status: "PAID",
              remittanceId: payment.id,
              updatedAt: new Date(),
            },
          },
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: "expense_claim.reimbursed",
        entityType: "expense_claim",
        entityId: r.claimId,
        data: {
          number: r.claimNumber,
          throughPayroll: payment.number,
          journalEntryId: r.journalEntryId,
          bankAccountId: payment.bankAccountId,
          date: payment.date,
        },
      });
    }
  }

  /** A NET_PAY payment that reimbursed claims cannot be voided: the claims are settled for good. */
  async assertPaymentMayBeVoided(remittanceId: string) {
    const rows = await this.store
      .collection(payrollReimbursements)
      .find({ remittanceId, status: "PAID" });
    if (rows.length)
      throw new DomainError(
        "PAYMENT_REIMBURSED_CLAIMS",
        `This payment also reimbursed expense claims (${rows.map((r) => r.claimNumber).join(", ")}), which are settled for good. Record a correction instead of voiding it`,
        HttpStatus.CONFLICT,
      );
  }

  private async lockDraft(tx: Tx, org: PayrollOrg, runId: string) {
    if (!hasPermission(org.role, "expenses.reimburse"))
      throw new DomainError(
        "FORBIDDEN",
        `Your role (${org.role}) cannot pay expense claims; it needs expenses.reimburse`,
        HttpStatus.FORBIDDEN,
      );
    const locked = await lockRow(tx, "pay_runs", runId, org.id);
    if (!locked.length)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Pay run not found",
      });
    const run = await tx.payRun.findUniqueOrThrow({ where: { id: runId } });
    if (run.status !== "DRAFT")
      throw new DomainError(
        "PAY_RUN_POSTED",
        `${run.number} is ${run.status.toLowerCase()}; claims can only be added to or taken out of a draft`,
        HttpStatus.CONFLICT,
      );
    return run;
  }

  private async facts(
    org: PayrollOrg,
    claims: ExpenseClaimDoc[],
    employees: { id: string; email: string | null }[],
  ) {
    const people = claims.length
      ? await this.store
          .collection(users)
          .find({ id: { $in: [...new Set(claims.map((c) => c.claimantId))] } })
      : [];
    const email = new Map(people.map((p) => [p.id, p.email.toLowerCase()]));
    const name = new Map(people.map((p) => [p.id, p.name || p.email]));
    const live: PayrollReimbursementDoc[] = claims.length
      ? await this.store
          .collection(payrollReimbursements)
          .find({
            claimId: { $in: claims.map((c) => c.id) },
            status: { $in: [...LIVE] },
          })
      : [];
    const runIds = [...new Set(live.map((l) => l.payRunId))];
    const runs = runIds.length
      ? await this.prisma.payRun.findMany({
          where: { id: { in: runIds }, orgId: org.id },
          select: { id: true, number: true },
        })
      : [];
    const runNumber = new Map(runs.map((r) => [r.id, r.number]));
    return claims.map((c) => {
      const mail = email.get(c.claimantId);
      const e = mail
        ? employees.find((x) => x.email && x.email.toLowerCase() === mail)
        : undefined;
      const inRun = live.find((l) => l.claimId === c.id);
      return {
        claim: c,
        claimant: name.get(c.claimantId) ?? "Former member",
        fact: {
          id: c.id,
          number: c.number,
          status: c.status,
          currency: c.currency,
          total: new D(c.total).toFixed(2),
          approvedOn: c.postingDate ? fromDbDate(c.postingDate) : null,
          employeeId: e?.id ?? null,
          inRun: inRun
            ? {
                id: inRun.payRunId,
                number: runNumber.get(inRun.payRunId) ?? "another pay run",
              }
            : null,
        },
      };
    });
  }
}
