import { Injectable, NotFoundException } from "@nestjs/common";
import {
  addDays,
  BILL_PIPELINE_STEPS,
  billPipeline,
  billPipelineBoard,
  D,
  minorUnits,
  purchaseOrderRef,
  type BillPipelineFacts,
  type BillPipelineIssue,
  type BillPipelineStep,
} from "@talk2tax/accounting-engine";
import type { OrgContext } from "../auth/decorators";
import { BillChecksService } from "../bill-checks/bill-checks.service";
import { fromDbDate, todayIso, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { PrismaService } from "../common/prisma.service";
import { billReadings } from "../db/collections/bill-readings";
import {
  approvalPolicies,
  approvalRequests,
  contacts,
  DocumentDoc,
  documents,
} from "../db/collections/sales";
import { matchDocument } from "../purchase-orders/matching";
import { SupplierTaxService } from "../supplier-tax/supplier-tax.service";

/** How far back the board looks. Older bills still open show on their own page. */
const BOARD_DAYS = 120;
/** GST findings about particular bills; the rest are about the vendor. */
const BILL_TAX_CODES = new Set([
  "BILL_GSTIN_CHANGED",
  "BILL_WITHOUT_GSTIN",
  "COMPOSITION_CHARGED_GST",
  "GST_WITHOUT_GSTIN",
  "WRONG_TAX_HEAD",
  "TDS_NO_PAN",
]);

/**
 * The bill pipeline (WFLOW-020). MongoDB only, read only: for each bill it gathers what the
 * features that do each step already know (bill reading, supplier checks, unusual bill checks,
 * purchase order matching, GST checks, approvals, posting, payment schedule) and says where the
 * bill stands. Each step links to the page that does it.
 */
@Injectable()
export class BillPipelineService {
  constructor(
    private readonly store: DocumentStoreService,
    private readonly prisma: PrismaService,
    private readonly checks: BillChecksService,
    private readonly supplierTax: SupplierTaxService,
  ) {}

  private async evaluate(org: OrgContext, bills: DocumentDoc[]) {
    if (!bills.length) return [];
    const ids = bills.map((b) => b.id);
    const vendorIds = [...new Set(bills.map((b) => b.contactId))];
    const [
      readings,
      vendors,
      policies,
      requests,
      plans,
      paidAgg,
      checked,
      tax,
    ] = await Promise.all([
      this.store
        .collection(billReadings)
        .find(
          { documentId: { $in: ids } },
          { projection: { id: 1, number: 1, status: 1, documentId: 1 } },
        ),
      this.store
        .collection(contacts)
        .find(
          { id: { $in: vendorIds } },
          { projection: { id: 1, name: 1, gstin: 1 } },
        ),
      this.store
        .collection(approvalPolicies)
        .find({ documentKind: "BILL", isActive: true }),
      this.store
        .collection(approvalRequests)
        .find({ documentId: { $in: ids } }, { sort: { requestedAt: -1 } }),
      this.prisma.billPaymentPlan.findMany({
        where: { orgId: org.id, documentId: { in: ids } },
      }),
      this.prisma.allocation.groupBy({
        by: ["targetId"],
        where: { targetId: { in: ids }, removedOn: null },
        _sum: { amount: true },
      }),
      this.checks.evaluateBills(
        org,
        bills.filter((b) => b.status !== "VOID"),
      ),
      this.supplierTax.report(org),
    ]);
    const matches = new Map<
      string,
      Awaited<ReturnType<typeof matchDocument>>
    >();
    for (const b of bills)
      if (b.purchaseOrderId && b.status !== "VOID")
        matches.set(b.id, await matchDocument(this.prisma, org.id, b.id));
    const orderNos = new Map(
      (
        await this.prisma.purchaseOrder.findMany({
          where: {
            orgId: org.id,
            id: {
              in: [
                ...new Set(
                  bills
                    .map((b) => b.purchaseOrderId)
                    .filter((x): x is string => !!x),
                ),
              ],
            },
          },
          select: { id: true, number: true },
        })
      ).map((o) => [o.id, purchaseOrderRef(o.number)]),
    );
    const reading = new Map(readings.map((r) => [r.documentId!, r]));
    const vendor = new Map(vendors.map((v) => [v.id, v]));
    const policy = policies[0] ?? null;
    const request = new Map<string, (typeof requests)[number]>();
    for (const r of requests)
      if (
        r.documentId &&
        !request.has(r.documentId) &&
        r.status !== "CANCELLED"
      )
        request.set(r.documentId, r);
    const plan = new Map(
      plans.map((p) => [p.documentId, fromDbDate(p.payDate)]),
    );
    const paid = new Map(
      paidAgg.map((a) => [a.targetId, new D((a._sum.amount ?? 0).toString())]),
    );
    const check = new Map(checked.map((c) => [c.documentId, c]));
    const taxByVendor = new Map(tax.vendors.map((v) => [v.id, v]));

    return bills.map((b) => {
      const v = vendor.get(b.contactId);
      const t = taxByVendor.get(b.contactId);
      const issues = (t?.issues ?? []) as {
        code: string;
        severity: BillPipelineIssue["severity"];
        message: string;
        bills?: { number: string }[];
      }[];
      const vendorIssues = issues
        .filter((i) => !BILL_TAX_CODES.has(i.code))
        .map(({ severity, message }) => ({ severity, message }));
      const billIssues = issues
        .filter(
          (i) =>
            BILL_TAX_CODES.has(i.code) &&
            (!i.bills ||
              (b.number !== null &&
                i.bills.some((x) => x.number === b.number))),
        )
        .map(({ severity, message }) => ({ severity, message }));
      const c = check.get(b.id);
      const finding = (f: {
        severity: BillPipelineIssue["severity"];
        label: string;
        detail: string;
      }) => ({ severity: f.severity, message: `${f.label}: ${f.detail}` });
      const m = matches.get(b.id);
      const needs =
        policy !== null && new D(b.total).gte(new D(policy.minAmount));
      const r = request.get(b.id);
      const total = new D(b.total);
      const facts: BillPipelineFacts = {
        status: b.status,
        reading: reading.get(b.id)
          ? {
              number: `BR-${String(reading.get(b.id)!.number).padStart(4, "0")}`,
              status: reading.get(b.id)!.status,
            }
          : null,
        supplier: { registered: !!v?.gstin, issues: vendorIssues },
        checks: {
          duplicate: (c?.findings ?? [])
            .filter((f) => f.code === "SAME_VENDOR_REFERENCE")
            .map(finding),
          other: (c?.findings ?? [])
            .filter((f) => f.code !== "SAME_VENDOR_REFERENCE")
            .map(finding),
          reviewed: !!c?.review?.current,
        },
        order:
          b.purchaseOrderId && m
            ? {
                reference: orderNos.get(b.purchaseOrderId) ?? "Purchase order",
                acceptable: m.status !== "EXCEPTION" || !!m.accepted,
                differences: m.lines.flatMap((l) =>
                  l.exceptions.map((e) => e.message),
                ),
              }
            : null,
        tax: billIssues,
        approval: needs
          ? {
              status:
                r && (r.status !== "APPROVED" || new D(r.total).eq(total))
                  ? (r.status as "PENDING" | "APPROVED" | "REJECTED")
                  : "NONE",
            }
          : null,
        payment: {
          due: fromDbDate(b.dueDate ?? b.issueDate),
          paid:
            b.status === "POSTED" && total.minus(paid.get(b.id) ?? 0).lte(0),
          plannedFor: plan.get(b.id) ?? null,
        },
      };
      const result = billPipeline(facts);
      return {
        id: b.id,
        number: b.number,
        reference: b.reference,
        status: b.status,
        vendor: { id: b.contactId, name: v?.name ?? "" },
        issueDate: fromDbDate(b.issueDate),
        currency: b.currency,
        total: total.toFixed(minorUnits(b.currency)),
        readingId: reading.get(b.id)?.id ?? null,
        purchaseOrderId: b.purchaseOrderId,
        ...result,
      };
    });
  }

  /** Draft and posted bills dated in the last 120 days, with where each stands, most stuck first. */
  async board(org: OrgContext, q: { step?: BillPipelineStep | "THROUGH" }) {
    const since = toDbDate(addDays(todayIso(), -BOARD_DAYS));
    const bills = await this.store
      .collection(documents)
      .find(
        {
          kind: "BILL",
          status: { $in: ["DRAFT", "POSTED"] },
          issueDate: { $gte: since },
        },
        { sort: { issueDate: -1 } },
      );
    const rows = await this.evaluate(org, bills);
    const order = new Map<string, number>(
      [...BILL_PIPELINE_STEPS, "THROUGH"].map((s, i) => [s, i]),
    );
    const rank = { ATTENTION: 0, IN_PROGRESS: 1, DONE: 2, VOID: 3 } as const;
    rows.sort(
      (a, b) =>
        rank[a.overall] - rank[b.overall] ||
        order.get(a.current ?? "THROUGH")! -
          order.get(b.current ?? "THROUGH")! ||
        b.issueDate.localeCompare(a.issueDate),
    );
    return {
      since: fromDbDate(since),
      board: billPipelineBoard(rows),
      summary: {
        bills: rows.length,
        attention: rows.filter((r) => r.overall === "ATTENTION").length,
        through: rows.filter((r) => r.overall === "DONE").length,
      },
      items: q.step
        ? rows.filter((r) => (r.current ?? "THROUGH") === q.step)
        : rows,
    };
  }

  async forBill(org: OrgContext, id: string) {
    const d = await this.store.collection(documents).findById(id);
    if (!d || d.kind !== "BILL")
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Bill not found",
      });
    return (await this.evaluate(org, [d]))[0]!;
  }
}
