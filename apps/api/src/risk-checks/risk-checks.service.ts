import { Injectable } from "@nestjs/common";
import {
  addDays,
  approvalAnomalies,
  benfordTest,
  D,
  payrollAnomalies,
  roundAmountShare,
  supplierConcentration,
  minorUnits,
  type ApprovalFact,
} from "@talk2tax/accounting-engine";
import { hasPermission } from "@talk2tax/security";
import type { OrgContext } from "../auth/decorators";
import { fromDbDate, todayIso, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { PrismaService } from "../common/prisma.service";
import { approvalPolicies, approvalRequests } from "../db/collections/sales";
import { ReportsService } from "../reports/reports.service";

const KIND_LABEL: Record<string, string> = {
  INVOICE: "Invoice",
  CREDIT_NOTE: "Credit note",
  BILL: "Bill",
  VENDOR_CREDIT: "Vendor credit",
};

/**
 * Risk checks (RISK-006, 009, 010, 011) over the last 12 months: payables amounts against the
 * first-digit law and round amounts, approvals of documents and payment batches, supplier
 * concentration, and payroll anomalies (only for people who can read payroll). Read-only; each
 * finding says what to check and why, never who is to blame.
 */
@Injectable()
export class RiskChecksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly reports: ReportsService,
  ) {}

  async report(org: OrgContext, today = todayIso()) {
    const from = addDays(today, -365);
    const scale = minorUnits(org.functionalCurrency);

    // Transaction patterns: posted bills and vendor payments.
    const bills = await this.prisma.document.findMany({
      where: {
        orgId: org.id,
        kind: "BILL",
        status: "POSTED",
        issueDate: { gte: toDbDate(from), lte: toDbDate(today) },
      },
      select: {
        id: true,
        number: true,
        total: true,
        createdById: true,
        createdAt: true,
      },
    });
    const payments = await this.prisma.payment.findMany({
      where: {
        orgId: org.id,
        kind: "PAYMENT",
        status: "POSTED",
        date: { gte: toDbDate(from), lte: toDbDate(today) },
      },
      select: { amount: true },
    });
    const amounts = [
      ...bills.map((b) => b.total.toFixed()),
      ...payments.map((p) => p.amount.toFixed()),
    ];
    const patterns = {
      benford: benfordTest(amounts),
      round: roundAmountShare(amounts),
      bills: bills.length,
      payments: payments.length,
    };

    // Approvals of documents and of payment batches.
    const policies = await this.store
      .collection(approvalPolicies)
      .find({ isActive: true });
    const thresholds = (kind: string) =>
      policies
        .filter((p) => p.documentKind === kind)
        .flatMap((p) => [
          new D(p.minAmount).toFixed(),
          ...(p.secondApprovalFrom
            ? [new D(p.secondApprovalFrom).toFixed()]
            : []),
        ]);
    const reqs = await this.store
      .collection(approvalRequests)
      .find({ requestedAt: { $gte: toDbDate(from) } });
    const batches = await this.prisma.paymentBatch.findMany({
      where: { orgId: org.id, createdAt: { gte: toDbDate(from) } },
      select: {
        id: true,
        number: true,
        createdById: true,
        createdAt: true,
        approvedById: true,
        approvedAt: true,
        items: { select: { amount: true } },
      },
    });
    const facts: ApprovalFact[] = [
      ...reqs.map((r) => {
        const approvals = r.approvals ?? [];
        const approverIds = approvals.length
          ? approvals.map((a) => a.userId)
          : r.decidedById && r.status === "APPROVED"
            ? [r.decidedById]
            : [];
        return {
          id: r.id,
          label: `${KIND_LABEL[r.documentKind] ?? r.documentKind} for ${r.contactName}`,
          total: new D(r.total).toFixed(),
          requestedById: r.requestedById,
          decidedById: r.decidedById,
          approverIds,
          requestedAt: r.requestedAt.toISOString(),
          decidedAt: r.decidedAt?.toISOString() ?? null,
          status: r.status,
          thresholds: thresholds(r.documentKind),
        };
      }),
      ...batches.map((b) => ({
        id: b.id,
        label: `Payment batch ${b.number}`,
        total: b.items
          .reduce((t, i) => t.plus(i.amount.toString()), new D(0))
          .toFixed(),
        requestedById: b.createdById,
        decidedById: b.approvedById,
        approverIds: b.approvedById ? [b.approvedById] : [],
        requestedAt: b.createdAt.toISOString(),
        decidedAt: b.approvedAt?.toISOString() ?? null,
        status: b.approvedAt ? "APPROVED" : "PENDING",
        thresholds: [],
      })),
      // Posted bills that never needed approval, for totals just under the level that needs it.
      ...bills
        .filter((b) => !reqs.some((r) => r.documentId === b.id))
        .map((b) => ({
          id: b.id,
          label: `Bill ${b.number ?? ""}`.trim(),
          total: b.total.toFixed(),
          requestedById: b.createdById,
          decidedById: null,
          approverIds: [],
          requestedAt: b.createdAt.toISOString(),
          decidedAt: null,
          status: "NOT_REQUIRED",
          thresholds: policies
            .filter((p) => p.documentKind === "BILL")
            .map((p) => new D(p.minAmount).toFixed()),
        })),
    ];
    const approvals = approvalAnomalies(facts);
    const ids = [...new Set(approvals.flatMap((a) => a.people))];
    const users = ids.length
      ? await this.prisma.user.findMany({
          where: { id: { in: ids } },
          select: { id: true, name: true },
        })
      : [];
    const nameOf = new Map(users.map((u) => [u.id, u.name]));
    const batchIds = new Set(batches.map((b) => b.id));

    // Supplier concentration from vendor spending.
    const spend = await this.reports.vendorSpend(org.id, { from, to: today });
    const concentration = supplierConcentration(
      spend.vendors.map((v) => ({ id: v.id, name: v.name, amount: v.amount })),
      scale,
    );

    // Payroll, for people who can read it.
    let payroll: {
      checked: number;
      anomalies: ReturnType<typeof payrollAnomalies>;
    } | null = null;
    if (hasPermission(org.role, "payroll.read")) {
      const runs = await this.prisma.payRun.findMany({
        where: {
          orgId: org.id,
          status: "POSTED",
          period: { gte: from.slice(0, 7), lte: today.slice(0, 7) },
        },
        select: { id: true, period: true },
      });
      const period = new Map(runs.map((r) => [r.id, r.period]));
      const slips = runs.length
        ? await this.prisma.payslip.findMany({
            where: { orgId: org.id, payRunId: { in: runs.map((r) => r.id) } },
            include: {
              employee: {
                select: {
                  id: true,
                  name: true,
                  dateOfJoining: true,
                  dateOfLeaving: true,
                },
              },
            },
          })
        : [];
      const employees = new Map(
        slips.map((s) => [
          s.employee.id,
          {
            id: s.employee.id,
            name: s.employee.name,
            joined: fromDbDate(s.employee.dateOfJoining),
            left: s.employee.dateOfLeaving
              ? fromDbDate(s.employee.dateOfLeaving)
              : null,
          },
        ]),
      );
      payroll = {
        checked: slips.length,
        anomalies: payrollAnomalies(
          slips.map((s) => ({
            employeeId: s.employee.id,
            name: s.employee.name,
            period: period.get(s.payRunId)!,
            gross: s.gross.toString(),
          })),
          [...employees.values()],
        ),
      };
    }

    return {
      asOf: today,
      from,
      currency: org.functionalCurrency,
      patterns,
      approvals: {
        checked: facts.length,
        anomalies: approvals.map((a) => ({
          ...a,
          source: !a.requestId
            ? null
            : batchIds.has(a.requestId)
              ? "PAYMENT_BATCH"
              : "DOCUMENT",
          people: a.people.map((p) => nameOf.get(p) ?? "A former member"),
        })),
      },
      concentration,
      payroll,
      note: "These are patterns to look at, not findings of wrongdoing: most have an ordinary explanation. Payment fraud signs, unusual expenses, bank activity, separation of duties and sign-in alerts are on their own pages.",
    };
  }
}
