import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { D, employeeLoanIssues, employeeLoanOutstanding, employeeLoanSchedule, planLoanRecoveries, type Dec, type EmployeeLoanKind } from '@talk2tax/accounting-engine';
import { hasPermission } from '@talk2tax/security';
import { ChartService } from '../accounts/chart.service';
import { AuditService } from '../audit/audit.service';
import { todayIso } from '../common/dates';
import { DocumentStoreService } from '../common/document-store.service';
import { DomainError } from '../common/errors';
import { PrismaService, Tx } from '../common/prisma.service';
import { employeeLoans, type EmployeeLoanDoc } from '../db/collections/employee-loans';
import { JournalsService } from '../journals/journals.service';
import type { PayrollOrg } from './payroll.service';

const LOANS_ACCOUNT = { loans: { code: '1470', name: 'Employee Loans and Advances', type: 'ASSET' as const, subtype: null, parentCode: '1100', description: 'Advances and loans to employees, recovered through payroll (PAY-013, PAY-014).' } };
const ref = (n: number) => `EL-${String(n).padStart(4, '0')}`;
const nextMonth = (ym: string) => {
  const [y, m] = ym.split('-').map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
};

export interface LoanBody {
  employeeId: string;
  kind: EmployeeLoanKind;
  principal: string;
  monthlyInstalment: string;
  firstRecoveryMonth: string;
  issuedOn: string;
  bankAccountId: string;
  note?: string | null;
}

export interface PlannedRecoveries {
  total: Dec;
  byEmployee: Map<string, Dec>;
  accountId: string | null;
  rows: { loanId: string; employeeId: string; amount: Dec; short: boolean }[];
}

/**
 * Employee advances and loans (PAY-013, PAY-014): paid out from a bank account, recovered from
 * net pay by pay runs (oldest first, within net pay), or repaid directly.
 */
@Injectable()
export class EmployeeLoansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
    private readonly journals: JournalsService,
    private readonly chart: ChartService,
  ) {}

  private view(l: EmployeeLoanDoc, employee?: { code: string; name: string } | null) {
    const outstanding = employeeLoanOutstanding(l);
    const recoveredSoFar = l.recoveries.filter((r) => !r.reversed).map((r) => r.period).sort();
    const from = recoveredSoFar.length ? nextMonth(recoveredSoFar[recoveredSoFar.length - 1]!) : l.firstRecoveryMonth;
    return {
      id: l.id,
      reference: ref(l.number),
      employeeId: l.employeeId,
      employee: employee ?? null,
      kind: l.kind,
      principal: new D(l.principal).toFixed(2),
      monthlyInstalment: new D(l.monthlyInstalment).toFixed(2),
      firstRecoveryMonth: l.firstRecoveryMonth,
      issuedOn: l.issuedOn,
      note: l.note,
      status: l.status,
      outstanding: outstanding.toFixed(2),
      recovered: l.recoveries.filter((r) => !r.reversed).reduce((a, r) => a.plus(r.amount), new D(0)).toFixed(2),
      repaid: l.repayments.filter((r) => !r.reversed).reduce((a, r) => a.plus(r.amount), new D(0)).toFixed(2),
      recoveries: l.recoveries.map((r) => ({ payRunId: r.payRunId, period: r.period, amount: r.amount, reversed: r.reversed })),
      repayments: l.repayments.map((r) => ({ date: r.date, amount: r.amount, reference: r.reference, journalEntryId: r.journalEntryId, reversed: r.reversed })),
      schedule: l.status === 'ACTIVE' ? employeeLoanSchedule(outstanding, l.monthlyInstalment, from) : [],
      issueJournalEntryId: l.issueJournalEntryId,
    };
  }

  async list(orgId: string, employeeId?: string) {
    const rows = await this.store.collection(employeeLoans).find(employeeId ? { employeeId } : {});
    const employees = await this.prisma.employee.findMany({ where: { orgId, id: { in: [...new Set(rows.map((r) => r.employeeId))] } }, select: { id: true, code: true, name: true } });
    const emp = new Map(employees.map((e) => [e.id, { code: e.code, name: e.name }]));
    const loans = rows.sort((a, b) => b.number - a.number).map((l) => this.view(l, emp.get(l.employeeId)));
    const active = loans.filter((l) => l.status === 'ACTIVE');
    const current = await this.prisma.employee.findMany({ where: { orgId, dateOfLeaving: null }, select: { id: true, code: true, name: true }, orderBy: { code: 'asc' } });
    return { loans, outstanding: active.reduce((a, l) => a.plus(l.outstanding), new D(0)).toFixed(2), active: active.length, employees: current };
  }

  async get(orgId: string, id: string) {
    const l = await this.store.collection(employeeLoans).findById(id);
    if (!l) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Loan not found' });
    const e = await this.prisma.employee.findFirst({ where: { orgId, id: l.employeeId }, select: { code: true, name: true } });
    return this.view(l, e);
  }

  private async bank(tx: Tx, orgId: string, id: string) {
    const b = await tx.account.findFirst({ where: { id, orgId } });
    if (!b || !b.isPostable || !b.isActive || !['BANK', 'CASH'].includes(b.subtype ?? '')) throw new DomainError('INVALID_BANK_ACCOUNT', 'Choose an active bank or cash account');
    return b;
  }

  /** Pay an advance or loan out: Dr employee loans and advances, Cr bank. */
  async issue(org: PayrollOrg, actor: { id: string }, body: LoanBody) {
    if (!hasPermission(org.role, 'journals.post')) throw new DomainError('FORBIDDEN', `Your role (${org.role}) cannot post the payment; it needs journals.post`, HttpStatus.FORBIDDEN);
    const issues = employeeLoanIssues(body);
    if (issues.length) throw new DomainError('INVALID_LOAN', issues.join('; '), HttpStatus.UNPROCESSABLE_ENTITY, { issues });
    const e = await this.prisma.employee.findFirst({ where: { orgId: org.id, id: body.employeeId } });
    if (!e) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Employee not found' });
    if (e.dateOfLeaving && e.dateOfLeaving.toISOString().slice(0, 10) < body.issuedOn) throw new DomainError('EMPLOYEE_LEFT', `${e.name} has left`, HttpStatus.UNPROCESSABLE_ENTITY);
    const id = await this.prisma.$transaction(async (tx) => {
      const bank = await this.bank(tx, org.id, body.bankAccountId);
      const { loans } = await this.chart.ensure(tx, org.id, actor.id, LOANS_ACCOUNT, 'Employee loans');
      const number = await this.store.nextTenantSequence('employee_loan');
      const label = `${ref(number)} · ${body.kind === 'LOAN' ? 'Loan' : 'Advance'} to ${e.name} (${e.code})`;
      const c = org.functionalCurrency;
      const amount = new D(body.principal).toFixed(2);
      const je = await this.journals.postSystemEntry(tx, org, actor, {
        date: body.issuedOn,
        source: 'PAYROLL',
        memo: label,
        reference: ref(number),
        lines: [
          { accountId: loans, currency: c, debit: amount, description: label },
          { accountId: bank.id, currency: c, credit: amount, description: label },
        ],
      });
      const doc = await this.store.collection(employeeLoans).insertOne({
        number,
        employeeId: e.id,
        kind: body.kind,
        principal: amount,
        monthlyInstalment: new D(body.monthlyInstalment).toFixed(2),
        firstRecoveryMonth: body.firstRecoveryMonth,
        issuedOn: body.issuedOn,
        note: body.note?.trim() ?? '',
        accountId: loans,
        bankAccountId: bank.id,
        issueJournalEntryId: je.id,
        status: 'ACTIVE',
        recoveries: [],
        repayments: [],
        voidJournalEntryId: null,
        createdById: actor.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as never);
      await this.audit.append(tx, { orgId: org.id, actorId: actor.id, action: 'payroll.loan_issued', entityType: 'employee', entityId: e.id, data: { reference: ref(number), kind: body.kind, principal: amount, monthlyInstalment: body.monthlyInstalment, firstRecoveryMonth: body.firstRecoveryMonth, journalEntryId: je.id } });
      return (doc as unknown as EmployeeLoanDoc).id;
    });
    return this.get(org.id, id);
  }

  /** The employee pays back directly: Dr bank, Cr employee loans and advances. */
  async repay(org: PayrollOrg, actor: { id: string }, id: string, body: { date: string; amount: string; bankAccountId: string; reference: string }) {
    if (!hasPermission(org.role, 'journals.post')) throw new DomainError('FORBIDDEN', `Your role (${org.role}) cannot post the repayment; it needs journals.post`, HttpStatus.FORBIDDEN);
    await this.prisma.$transaction(async (tx) => {
      const l = await this.store.collection(employeeLoans).findById(id);
      if (!l) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Loan not found' });
      if (l.status !== 'ACTIVE') throw new DomainError('LOAN_NOT_ACTIVE', `${ref(l.number)} is ${l.status.toLowerCase()}`, HttpStatus.CONFLICT);
      const amount = new D(body.amount);
      const owed = employeeLoanOutstanding(l);
      if (amount.lte(0) || amount.gt(owed)) throw new DomainError('INVALID_REPAYMENT', `The repayment must be more than 0 and at most ${owed.toFixed(2)} still owed`, HttpStatus.UNPROCESSABLE_ENTITY);
      if (body.date < l.issuedOn) throw new DomainError('INVALID_DATE', 'The repayment cannot be before the loan was paid');
      const bank = await this.bank(tx, org.id, body.bankAccountId);
      const c = org.functionalCurrency;
      const memo = `${ref(l.number)} · repaid · ${body.reference.trim()}`;
      const je = await this.journals.postSystemEntry(tx, org, actor, {
        date: body.date,
        source: 'PAYROLL',
        memo,
        reference: ref(l.number),
        lines: [
          { accountId: bank.id, currency: c, debit: amount.toFixed(2), description: memo },
          { accountId: l.accountId, currency: c, credit: amount.toFixed(2), description: memo },
        ],
      });
      const repayments = [...l.repayments, { date: body.date, amount: amount.toFixed(2), bankAccountId: bank.id, reference: body.reference.trim(), journalEntryId: je.id, at: new Date(), reversed: false }];
      const closed = employeeLoanOutstanding({ ...l, repayments }).lte(0);
      await this.store.collection(employeeLoans).updateOne({ id }, { $set: { repayments, status: closed ? 'CLOSED' : 'ACTIVE', updatedAt: new Date() } });
      await this.audit.append(tx, { orgId: org.id, actorId: actor.id, action: 'payroll.loan_repaid', entityType: 'employee', entityId: l.employeeId, data: { reference: ref(l.number), amount: amount.toFixed(2), journalEntryId: je.id } });
    });
    return this.get(org.id, id);
  }

  /** Cancel a loan paid by mistake, before anything was recovered or repaid: the payment journal is reversed. */
  async void(org: PayrollOrg, actor: { id: string }, id: string, input: { date: string; reason: string }) {
    if (!hasPermission(org.role, 'journals.reverse')) throw new DomainError('FORBIDDEN', `Your role (${org.role}) cannot void it; it needs journals.reverse`, HttpStatus.FORBIDDEN);
    await this.prisma.$transaction(async (tx) => {
      const l = await this.store.collection(employeeLoans).findById(id);
      if (!l) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Loan not found' });
      if (l.status === 'VOID') throw new DomainError('ALREADY_VOID', `${ref(l.number)} is already void`, HttpStatus.CONFLICT);
      if (l.recoveries.some((r) => !r.reversed) || l.repayments.some((r) => !r.reversed)) throw new DomainError('LOAN_IN_USE', `${ref(l.number)} has recoveries or repayments; it cannot be voided`, HttpStatus.CONFLICT);
      const rev = await this.journals.reverseSystemEntry(tx, org, actor, l.issueJournalEntryId, { date: input.date, memo: `Void ${ref(l.number)}: ${input.reason}` });
      await this.store.collection(employeeLoans).updateOne({ id }, { $set: { status: 'VOID', voidJournalEntryId: rev.id, updatedAt: new Date() } });
      await this.audit.append(tx, { orgId: org.id, actorId: actor.id, action: 'payroll.loan_voided', entityType: 'employee', entityId: l.employeeId, data: { reference: ref(l.number), reason: input.reason, journalEntryId: rev.id } });
    });
    return this.get(org.id, id);
  }

  // ------------------------------------------------------------------ pay runs

  /** What a month's pay run would recover, given each employee's net pay. */
  async plan(period: string, netByEmployee: ReadonlyMap<string, string>): Promise<PlannedRecoveries> {
    const active = await this.store.collection(employeeLoans).find({ status: 'ACTIVE', employeeId: { $in: [...netByEmployee.keys()] } });
    const rows = planLoanRecoveries(
      active.map((l) => ({ id: l.id, employeeId: l.employeeId, outstanding: employeeLoanOutstanding(l).toFixed(2), monthlyInstalment: l.monthlyInstalment, firstRecoveryMonth: l.firstRecoveryMonth, issuedOn: l.issuedOn })),
      period,
      netByEmployee,
    );
    const byEmployee = new Map<string, Dec>();
    for (const r of rows) byEmployee.set(r.employeeId, (byEmployee.get(r.employeeId) ?? new D(0)).plus(r.amount));
    const accountId = active.find((l) => rows.some((r) => r.loanId === l.id))?.accountId ?? null;
    return { total: rows.reduce((a, r) => a.plus(r.amount), new D(0)), byEmployee, accountId, rows };
  }

  /** Inside the posting transaction: record the recoveries on each loan, closing loans paid off. */
  async recordInTx(_tx: Tx, planned: PlannedRecoveries, runId: string, period: string) {
    for (const r of planned.rows) {
      if (r.amount.lte(0)) continue;
      const l = await this.store.collection(employeeLoans).findById(r.loanId);
      if (!l) continue;
      const recoveries = [...l.recoveries, { payRunId: runId, period, amount: r.amount.toFixed(2), at: new Date(), reversed: false }];
      const closed = employeeLoanOutstanding({ ...l, recoveries }).lte(0);
      await this.store.collection(employeeLoans).updateOne({ id: l.id }, { $set: { recoveries, status: closed ? 'CLOSED' : 'ACTIVE', updatedAt: new Date() } });
    }
  }

  /** Inside the void transaction: the run's recoveries no longer count; closed loans reopen. */
  async releaseInTx(_tx: Tx, runId: string) {
    const rows = await this.store.collection(employeeLoans).find({ 'recoveries.payRunId': runId });
    for (const l of rows) {
      const recoveries = l.recoveries.map((r) => (r.payRunId === runId ? { ...r, reversed: true } : r));
      if (employeeLoanOutstanding({ ...l, recoveries }).lt(0)) throw new DomainError('LOAN_REPAID_SINCE', `${ref(l.number)} was repaid in full directly after this run, so the run's recovery cannot be undone`, HttpStatus.CONFLICT);
      await this.store.collection(employeeLoans).updateOne({ id: l.id }, { $set: { recoveries, status: l.status === 'CLOSED' ? 'ACTIVE' : l.status, updatedAt: new Date() } });
    }
  }

  /** What a posted run recovered, by employee. */
  async recovered(runId: string): Promise<{ total: Dec; byEmployee: Map<string, Dec> }> {
    const rows = await this.store.collection(employeeLoans).find({ 'recoveries.payRunId': runId });
    const byEmployee = new Map<string, Dec>();
    for (const l of rows) for (const r of l.recoveries) if (r.payRunId === runId && !r.reversed) byEmployee.set(l.employeeId, (byEmployee.get(l.employeeId) ?? new D(0)).plus(r.amount));
    return { total: [...byEmployee.values()].reduce((a, x) => a.plus(x), new D(0)), byEmployee };
  }

  today() {
    return todayIso();
  }
}
