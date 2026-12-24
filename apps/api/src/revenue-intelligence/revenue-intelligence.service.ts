import {
  ForbiddenException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  addDays,
  D,
  duplicateDiscounts,
  expiredPricing,
  FREQUENCY_MONTHS,
  incorrectRates,
  LEAK_CATEGORIES,
  LEAK_CATEGORY_LABEL,
  LEAK_CONFIDENCE_LABEL,
  leakFindingIssues,
  leakStillClosed,
  leakTotals,
  lowMarginCustomers,
  minorUnits,
  recognitionMismatches,
  sortLeaks,
  uncollectedCharges,
  underpricedContracts,
  unprofitableProjects,
  unrecoveredExpenses,
  UNBILLED_SOURCE_LABEL,
  type ContractFact,
  type ContractFrequency,
  type DiscountDocument,
  type LeakCategory,
  type LeakFinding,
  type LeakReviewAction,
  type PricedLine,
  type ProjectCostLine,
  type RecognitionLine,
  type PeriodRevenueLine,
  type ShortPaidInvoice,
} from "@talk2tax/accounting-engine";
import { hasPermission } from "@talk2tax/security";
import { randomUUID } from "node:crypto";
import type { OrgContext } from "../auth/decorators";
import { AuditService } from "../audit/audit.service";
import { DomainError } from "../common/errors";
import { fromDbDate, todayIso, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { PrismaService } from "../common/prisma.service";
import { CustomerInsightsService } from "../crm/customer-insights.service";
import {
  revenueLeakReviews,
  type RevenueLeakReviewDoc,
} from "../db/collections/revenue-intelligence";
import { lineSums, postedBetween } from "../db/ledger-queries";
import { JobCostingService } from "../job-costing/job-costing.service";
import { ProjectFinanceService } from "../job-costing/project-finance.service";
import { RevenueRecognitionService } from "../revenue-recognition/revenue-recognition.service";
import { UnbilledRevenueService } from "../unbilled-revenue/unbilled-revenue.service";
import { VendorContractsService } from "../vendor-contracts/vendor-contracts.service";

/** How far back invoices are read for prices and discounts. */
const LOOKBACK_DAYS = 548;
const RATE_TOLERANCE_PERCENT = "5";
const PRICE_GAP_PERCENT = "10";
const MIN_MARKET_INVOICES = 3;
const QUIET_DAYS = 60;
const EXPENSE_GRACE_DAYS = 30;
export const DEFAULT_TARGET_MARGIN = "20";

export interface LeakSettings {
  targetMarginPercent: string;
}

type Actor = { id: string };

/** A part that could not be checked, and why (the reader lacks a permission it needs). */
interface Skipped {
  categories: LeakCategory[];
  reason: string;
}

/**
 * Revenue intelligence (LEAK-001..015): one engine over the books for money earned but not
 * billed, billed too low, given away twice or not collected, with the records each finding rests
 * on, its assumptions and an estimated recoverable value. Existing checks (unbilled revenue,
 * project leakage, vendor contract compliance, customer profitability) are read through their
 * services, so a figure here is the same figure shown on their pages.
 */
@Injectable()
export class RevenueIntelligenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
    private readonly unbilled: UnbilledRevenueService,
    private readonly jobs: JobCostingService,
    private readonly projectFinance: ProjectFinanceService,
    private readonly vendorContracts: VendorContractsService,
    private readonly insights: CustomerInsightsService,
    private readonly recognition: RevenueRecognitionService,
  ) {}

  private scale(org: OrgContext) {
    return minorUnits(org.functionalCurrency);
  }

  /** Every finding, with reviews applied, totals and what could not be checked. */
  async report(
    org: OrgContext,
    opts: { targetMarginPercent?: string } = {},
    today = todayIso(),
  ) {
    const target = opts.targetMarginPercent ?? DEFAULT_TARGET_MARGIN;
    const { findings, skipped } = await this.findings(org, target, today);
    const reviews = await this.latestReviews();
    const users = await this.userNames(
      [...reviews.values()].map((r) => r.byId),
    );
    const rows = findings.map((f) => {
      const r = reviews.get(f.key) ?? null;
      const closed = leakStillClosed(
        f,
        r
          ? { action: r.action as LeakReviewAction, affected: r.affected }
          : null,
      );
      return {
        ...f,
        categoryLabel: LEAK_CATEGORY_LABEL[f.category],
        confidenceLabel: LEAK_CONFIDENCE_LABEL[f.confidence],
        review:
          closed && r
            ? {
                action: r.action,
                reason: r.reason,
                by: users.get(r.byId) ?? null,
                at: r.createdAt.toISOString(),
                affected: r.affected,
              }
            : null,
      };
    });
    const open = rows.filter((r) => !r.review);
    const scaleOf = (c: string) => minorUnits(c);
    return {
      asOf: today,
      currency: org.functionalCurrency,
      settings: {
        targetMarginPercent: target,
        lookbackDays: LOOKBACK_DAYS,
        rateTolerancePercent: RATE_TOLERANCE_PERCENT,
        priceGapPercent: PRICE_GAP_PERCENT,
        quietDays: QUIET_DAYS,
        expenseGraceDays: EXPENSE_GRACE_DAYS,
      },
      categories: LEAK_CATEGORIES.map((c) => ({
        category: c,
        label: LEAK_CATEGORY_LABEL[c],
        checked: !skipped.some((s) => s.categories.includes(c)),
        open: open.filter((r) => r.category === c).length,
      })),
      skipped: skipped.map((s) => ({
        categories: s.categories,
        labels: s.categories.map((c) => LEAK_CATEGORY_LABEL[c]),
        reason: s.reason,
      })),
      totals: leakTotals(open, scaleOf),
      counts: { open: open.length, reviewed: rows.length - open.length },
      findings: rows,
      can: {
        review:
          hasPermission(org.role, "reports.read") &&
          hasPermission(org.role, "sales.manage"),
      },
    };
  }

  /** One finding with everything it rests on. */
  async get(org: OrgContext, key: string, today = todayIso()) {
    const report = await this.report(org, {}, today);
    const f = report.findings.find((x) => x.key === key);
    if (!f)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "No such finding today",
      });
    const history = await this.store
      .collection(revenueLeakReviews)
      .find({ key }, { sort: { createdAt: -1 } });
    const users = await this.userNames(history.map((h) => h.byId));
    return {
      finding: f,
      history: history.map((h) => ({
        action: h.action,
        reason: h.reason,
        affected: h.affected,
        by: users.get(h.byId) ?? null,
        at: h.createdAt.toISOString(),
      })),
    };
  }

  /** Dismiss a finding, mark it recovered, or reopen it, with a reason. */
  async review(
    org: OrgContext,
    actor: Actor,
    input: { key: string; action: LeakReviewAction; reason: string },
    today = todayIso(),
  ) {
    if (!hasPermission(org.role, "sales.manage"))
      throw new ForbiddenException({
        error: "FORBIDDEN",
        message: "Reviewing revenue leakage needs sales.manage",
      });
    const reason = input.reason?.trim() ?? "";
    if (reason.length < 3)
      throw new DomainError(
        "REASON_REQUIRED",
        "Say why, in a few words",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    const report = await this.report(org, {}, today);
    const f = report.findings.find((x) => x.key === input.key);
    if (!f)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "No such finding today",
      });
    if (input.action === "REOPEN" && !f.review)
      throw new DomainError(
        "NOT_REVIEWED",
        "This finding is already open",
        HttpStatus.CONFLICT,
      );
    if (input.action !== "REOPEN" && f.review)
      throw new DomainError(
        "ALREADY_REVIEWED",
        "This finding has already been reviewed",
        HttpStatus.CONFLICT,
      );
    const doc: RevenueLeakReviewDoc = {
      id: randomUUID(),
      orgId: org.id,
      key: f.key,
      category: f.category,
      action: input.action,
      reason,
      affected: f.affected,
      byId: actor.id,
      createdAt: new Date(),
    };
    await this.prisma.$transaction(async (tx) => {
      await this.store.collection(revenueLeakReviews).insertOne(doc);
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: `revenue_leak.${input.action.toLowerCase()}`,
        entityType: "revenue_leak",
        entityId: doc.id,
        data: {
          key: f.key,
          category: f.category,
          affected: f.affected,
          recoverable: f.recoverable,
          reason,
        },
      });
    });
    return { key: f.key, action: input.action, reason };
  }

  private async latestReviews() {
    const all = await this.store
      .collection(revenueLeakReviews)
      .find({}, { sort: { createdAt: -1 } });
    const latest = new Map<string, RevenueLeakReviewDoc>();
    for (const r of all) if (!latest.has(r.key)) latest.set(r.key, r);
    return latest;
  }

  private async userNames(ids: string[]) {
    const unique = [...new Set(ids)];
    if (!unique.length) return new Map<string, string>();
    const users = await this.prisma.user.findMany({
      where: { id: { in: unique } },
      select: { id: true, name: true },
    });
    return new Map(users.map((u) => [u.id, u.name]));
  }

  /** Run a part; a part the reader may not see is skipped with the reason instead of failing all. */
  private async part(
    skipped: Skipped[],
    categories: LeakCategory[],
    run: () => Promise<LeakFinding[]>,
  ): Promise<LeakFinding[]> {
    try {
      return await run();
    } catch (e) {
      const status = (e as { getStatus?: () => number }).getStatus?.();
      if (status === HttpStatus.FORBIDDEN) {
        skipped.push({
          categories,
          reason: (e as Error).message || "Needs a permission you do not have",
        });
        return [];
      }
      throw e;
    }
  }

  private async findings(org: OrgContext, target: string, today: string) {
    const skipped: Skipped[] = [];
    const s = this.scale(org);
    const lines = await this.invoiceLines(org, today);
    const contracts = await this.contracts(org);
    const parts: LeakFinding[][] = [];
    parts.push(
      await this.part(skipped, ["UNBILLED_WORK", "MISSED_MILESTONE"], () =>
        this.fromUnbilled(org),
      ),
    );
    parts.push(
      await this.part(
        skipped,
        ["UNBILLED_WORK", "MISSED_MILESTONE", "UNPROFITABLE_PROJECT"],
        () => this.fromProjects(org),
      ),
    );
    parts.push(
      underpricedContracts(contracts, lines, {
        gapPercent: PRICE_GAP_PERCENT,
        minInvoices: MIN_MARKET_INVOICES,
        scale: s,
      }),
    );
    parts.push(
      expiredPricing(contracts, lines, {
        gapPercent: PRICE_GAP_PERCENT,
        minInvoices: MIN_MARKET_INVOICES,
        scale: s,
      }),
    );
    parts.push(
      incorrectRates(lines, {
        tolerancePercent: RATE_TOLERANCE_PERCENT,
        scale: s,
      }),
    );
    parts.push(duplicateDiscounts(await this.discountDocuments(org, today), s));
    parts.push(
      uncollectedCharges(await this.shortPaid(org), {
        asOf: today,
        quietDays: QUIET_DAYS,
        scale: s,
      }),
    );
    parts.push(
      await this.part(skipped, ["UNRECOVERED_EXPENSE"], () =>
        this.projectCosts(org, today),
      ),
    );
    parts.push(
      await this.part(skipped, ["SUPPLIER_OVERRUN"], () =>
        this.fromVendorContracts(org, today),
      ),
    );
    parts.push(
      await this.part(skipped, ["LOW_MARGIN_CUSTOMER"], () =>
        this.fromCustomers(org, target, today),
      ),
    );
    parts.push(
      await this.part(skipped, ["RECOGNITION_MISMATCH"], () =>
        this.fromRecognition(org, today),
      ),
    );
    const all = parts.flat();
    // LEAK-015: a finding without its records and assumptions is a bug, never shown.
    for (const f of all) {
      const issues = leakFindingIssues(f);
      if (issues.length)
        throw new Error(
          `Revenue leakage finding ${f.key} ${issues.join(", ")}`,
        );
    }
    const unique = [...new Map(all.map((f) => [f.key, f])).values()];
    return { findings: sortLeaks(unique), skipped };
  }

  // Existing checks, read through their services.

  /** The permission the page that shows these findings needs, so nothing is seen here that is hidden there. */
  private need(
    org: OrgContext,
    permission: Parameters<typeof hasPermission>[1],
    what: string,
  ) {
    if (!hasPermission(org.role, permission))
      throw new ForbiddenException({
        error: "FORBIDDEN",
        message: `${what} needs ${permission}`,
      });
  }

  private async fromUnbilled(org: OrgContext): Promise<LeakFinding[]> {
    this.need(org, "sales.read", "Unbilled revenue");
    const r = await this.unbilled.report(org.id);
    return r.findings
      .filter((f) => !f.dismissed && f.amount !== null && new D(f.amount).gt(0))
      .map((f) => {
        const amount = new D(f.amount!).toFixed(minorUnits(f.currency));
        const kind =
          f.source === "CONTRACT_PERIOD"
            ? "SALES_CONTRACT"
            : f.source === "REGULAR_CUSTOMER"
              ? "CUSTOMER"
              : f.source === "DRAFT_INVOICE" || f.source === "PRO_FORMA"
                ? "INVOICE"
                : "ORDER";
        const certain = f.confidence === "CERTAIN";
        return {
          category:
            f.source === "MILESTONE" ? "MISSED_MILESTONE" : "UNBILLED_WORK",
          key: `UNBILLED:${f.fingerprint}`,
          title: `${f.customer || "Customer"}: ${UNBILLED_SOURCE_LABEL[f.source].toLowerCase()}`,
          detail: f.detail,
          currency: f.currency,
          affected: amount,
          recoverable:
            f.confidence === "POSSIBLE"
              ? new D(0).toFixed(minorUnits(f.currency))
              : amount,
          confidence: certain
            ? "HIGH"
            : f.confidence === "LIKELY"
              ? "MEDIUM"
              : "LOW",
          sources: [
            {
              kind,
              id: f.refId,
              label: `${UNBILLED_SOURCE_LABEL[f.source]} for ${f.customer || "the customer"}`,
              date: f.since,
              amount,
              path: f.path,
            },
          ],
          assumptions: [
            `Billable since ${f.since}, as the unbilled revenue check found it.`,
            f.confidence === "POSSIBLE"
              ? "Only a pattern in past billing: nothing is counted as recoverable until someone confirms work was done."
              : "Recoverable by raising the invoice; amounts are before tax.",
          ],
        } satisfies LeakFinding;
      });
  }

  private async fromProjects(org: OrgContext): Promise<LeakFinding[]> {
    this.need(org, "journals.read", "Project finance");
    const s = this.scale(org);
    const list = await this.jobs.list(org);
    const out: LeakFinding[] = [];
    out.push(
      ...unprofitableProjects(
        list.sheets
          .filter((x) => x.status !== "CLOSED")
          .map((x) => ({
            sheetId: x.id,
            projectId: x.project.id,
            name:
              [x.project.code, x.project.name].filter(Boolean).join(" ") ||
              "Project",
            kind: x.kind,
            status: x.status,
            revenue: x.revenue,
            cost: x.cost,
          })),
        { currency: org.functionalCurrency, scale: s },
      ),
    );
    for (const sheet of list.sheets) {
      const detail = await this.projectFinance.get(org, sheet.id);
      const name =
        [sheet.project.code, sheet.project.name].filter(Boolean).join(" ") ||
        "Project";
      for (const l of detail.leakage) {
        if (l.kind === "COST_NOT_RECOVERED") continue; // counted as an unprofitable project or unrecovered costs
        const amount = new D(l.amount).toFixed(s);
        if (!new D(amount).gt(0)) continue;
        const time = l.kind === "UNBILLED_TIME";
        out.push({
          category: time ? "UNBILLED_WORK" : "MISSED_MILESTONE",
          key: `PROJECT:${sheet.id}:${l.kind}:${l.detail}`,
          title: `${name}: ${l.detail.charAt(0).toLowerCase()}${l.detail.slice(1)}`,
          detail: l.detail,
          currency: org.functionalCurrency,
          affected: amount,
          recoverable:
            l.kind === "MILESTONE_OVERDUE" ? new D(0).toFixed(s) : amount,
          confidence:
            time || l.kind === "MILESTONE_NOT_INVOICED" ? "HIGH" : "MEDIUM",
          sources: [{ kind: "PROJECT", id: sheet.id, label: name, amount }],
          assumptions: time
            ? [
                "Billable time is priced at each entry's bill rate.",
                "Time older than 30 days that is on no invoice is counted.",
              ]
            : l.kind === "MILESTONE_OVERDUE"
              ? [
                  "The milestone's due date has passed but it is not marked reached: confirm the work before billing, so nothing is counted as recoverable yet.",
                ]
              : ["The milestone amount is billable as agreed on the project."],
        });
      }
    }
    return out;
  }

  private async fromVendorContracts(
    org: OrgContext,
    today: string,
  ): Promise<LeakFinding[]> {
    this.need(org, "purchases.read", "Vendor contracts");
    const r = await this.vendorContracts.list(org, today);
    const s = this.scale(org);
    return r.issues
      .filter(
        (i) =>
          (i.code === "PRICE_ABOVE" || i.code === "OVER_CAP") &&
          i.amount &&
          new D(i.amount).gt(0),
      )
      .map((i) => {
        const amount = new D(i.amount!).toFixed(s);
        return {
          category: "SUPPLIER_OVERRUN",
          key: `SUPPLIER_OVERRUN:${i.billId}:${i.code}:${i.contract.id}`,
          title: `${i.billNumber} (${i.vendor}): ${i.code === "PRICE_ABOVE" ? "charged above the contract price" : "over the contract's cap"}`,
          detail: i.detail,
          currency: org.functionalCurrency,
          affected: amount,
          recoverable: amount,
          confidence: "HIGH",
          sources: [
            {
              kind: "BILL",
              id: i.billId,
              label: i.billNumber,
              date: i.date,
              amount,
            },
            {
              kind: "VENDOR_CONTRACT",
              id: i.contract.id,
              label: i.contract.reference,
            },
          ],
          assumptions: [
            "The vendor contract's prices and cap were in force on the bill date.",
            "Recoverable by asking the vendor for a credit note for the difference.",
          ],
        } satisfies LeakFinding;
      });
  }

  private async fromCustomers(
    org: OrgContext,
    target: string,
    today: string,
  ): Promise<LeakFinding[]> {
    const r = await this.insights.list(org, today);
    return lowMarginCustomers(
      r.customers.map((c) => ({
        contactId: c.contactId,
        name: c.name,
        revenue: c.revenue,
        cost: c.cost,
        trailingRevenue: c.trailingRevenue,
      })),
      {
        targetPercent: target,
        currency: org.functionalCurrency,
        scale: this.scale(org),
      },
    );
  }

  private async fromRecognition(
    org: OrgContext,
    today: string,
  ): Promise<LeakFinding[]> {
    this.need(org, "sales.read", "Revenue recognition");
    const s = this.scale(org);
    const o = await this.recognition.overview(org);
    const scheduled: RecognitionLine[] = o.lines.map((l) => ({
      documentId: l.documentId,
      invoice: l.invoice ?? "Invoice",
      invoiceStatus: l.invoiceStatus,
      issueDate: l.issueDate,
      lineNo: l.lineNo,
      scheduleId: l.schedule.id,
      scheduleRef: l.schedule.reference,
      scheduleStatus: l.schedule.status,
      deferred: l.schedule.deferred,
    }));
    const account = o.settings.deferredAccount;
    let deferredAccount: { id: string; label: string; balance: string } | null =
      null;
    if (account) {
      const sums = await lineSums(this.store, org.id, {
        entry: postedBetween(null, null),
        line: { accountId: account.id },
        by: { accountId: "lines.accountId" },
      });
      const balance = sums.reduce(
        (t, x) => t.plus(x.credit).minus(x.debit),
        new D(0),
      );
      deferredAccount = {
        id: account.id,
        label: `${account.code} ${account.name}`,
        balance: balance.toFixed(s),
      };
    }
    const withSchedule = new Set(
      o.lines.map((l) => `${l.documentId}:${l.lineNo}`),
    );
    const since = toDbDate(addDays(today, -365));
    const docs = await this.prisma.document.findMany({
      where: {
        orgId: org.id,
        kind: "INVOICE",
        status: "POSTED",
        issueDate: { gte: since },
      },
      select: {
        id: true,
        number: true,
        issueDate: true,
        currency: true,
        exchangeRate: true,
        lines: {
          select: {
            lineNo: true,
            description: true,
            netAmount: true,
            account: { select: { type: true } },
          },
        },
      },
    });
    const unscheduled: PeriodRevenueLine[] = docs.flatMap((d) =>
      d.lines
        .filter(
          (l) =>
            l.account?.type === "REVENUE" &&
            !withSchedule.has(`${d.id}:${l.lineNo}`),
        )
        .map((l) => ({
          documentId: d.id,
          invoice: d.number ?? "Invoice",
          issueDate: fromDbDate(d.issueDate),
          currency: d.currency,
          lineNo: l.lineNo,
          description: l.description,
          net: new D(l.netAmount.toString())
            .times(d.exchangeRate.toString())
            .toFixed(s),
        })),
    );
    // Without a deferred revenue account chosen there are no schedules to compare the ledger with.
    return recognitionMismatches({
      currency: org.functionalCurrency,
      scale: s,
      scheduled,
      unscheduled,
      deferredAccount:
        o.settings.chosen || scheduled.length ? deferredAccount : null,
    });
  }

  // Records read here.

  private async invoiceLines(
    org: OrgContext,
    today: string,
  ): Promise<PricedLine[]> {
    const docs = await this.prisma.document.findMany({
      where: {
        orgId: org.id,
        kind: "INVOICE",
        status: "POSTED",
        issueDate: { gte: toDbDate(addDays(today, -LOOKBACK_DAYS)) },
      },
      select: {
        id: true,
        number: true,
        contactId: true,
        issueDate: true,
        currency: true,
        contact: { select: { name: true } },
        lines: {
          select: {
            lineNo: true,
            description: true,
            hsnCode: true,
            quantity: true,
            unitPrice: true,
          },
        },
      },
    });
    return docs.flatMap((d) =>
      d.lines
        .filter(
          (l) =>
            new D(l.quantity.toString()).gt(0) &&
            new D(l.unitPrice.toString()).gt(0),
        )
        .map((l) => ({
          documentId: d.id,
          number: d.number ?? "Invoice",
          contactId: d.contactId,
          customer: d.contact?.name ?? "Customer",
          issueDate: fromDbDate(d.issueDate),
          currency: d.currency,
          lineNo: l.lineNo,
          description: l.description,
          hsnCode: l.hsnCode,
          quantity: new D(l.quantity.toString()).toFixed(),
          unitPrice: new D(l.unitPrice.toString()).toFixed(),
        })),
    );
  }

  private async contracts(org: OrgContext): Promise<ContractFact[]> {
    const rows = await this.prisma.salesContract.findMany({
      where: { orgId: org.id, status: { in: ["ACTIVE", "PAUSED", "ENDED"] } },
      select: {
        id: true,
        number: true,
        contactId: true,
        status: true,
        currency: true,
        frequency: true,
        startDate: true,
        endDate: true,
        lines: {
          select: {
            lineNo: true,
            description: true,
            hsnCode: true,
            quantity: true,
            unitPrice: true,
          },
        },
      },
    });
    const names = new Map(
      (
        await this.prisma.contact.findMany({
          where: {
            orgId: org.id,
            id: { in: [...new Set(rows.map((c) => c.contactId))] },
          },
          select: { id: true, name: true },
        })
      ).map((c) => [c.id, c.name]),
    );
    return rows.map((c) => ({
      id: c.id,
      number: `CT-${String(c.number).padStart(4, "0")}`,
      contactId: c.contactId,
      customer: names.get(c.contactId) ?? "Customer",
      status: c.status,
      currency: c.currency,
      startDate: fromDbDate(c.startDate),
      endDate: c.endDate ? fromDbDate(c.endDate) : null,
      periodsPerYear: 12 / FREQUENCY_MONTHS[c.frequency as ContractFrequency], // not money
      lines: c.lines.map((l) => ({
        lineNo: l.lineNo,
        description: l.description,
        hsnCode: l.hsnCode,
        quantity: new D(l.quantity.toString()).toFixed(),
        unitPrice: new D(l.unitPrice.toString()).toFixed(),
      })),
    }));
  }

  private async discountDocuments(
    org: OrgContext,
    today: string,
  ): Promise<DiscountDocument[]> {
    const docs = await this.prisma.document.findMany({
      where: {
        orgId: org.id,
        kind: { in: ["INVOICE", "CREDIT_NOTE"] },
        status: "POSTED",
        issueDate: { gte: toDbDate(addDays(today, -LOOKBACK_DAYS)) },
      },
      select: {
        id: true,
        number: true,
        kind: true,
        contactId: true,
        issueDate: true,
        currency: true,
        contact: { select: { name: true } },
        lines: { select: { lineNo: true, description: true, netAmount: true } },
        allocationsOut: {
          where: { removedOn: null },
          select: { targetId: true, amount: true },
        },
      },
    });
    return docs.map((d) => ({
      id: d.id,
      number: d.number ?? (d.kind === "INVOICE" ? "Invoice" : "Credit note"),
      kind: d.kind as "INVOICE" | "CREDIT_NOTE",
      contactId: d.contactId,
      customer: d.contact?.name ?? "Customer",
      issueDate: fromDbDate(d.issueDate),
      currency: d.currency,
      lines: d.lines.map((l) => ({
        lineNo: l.lineNo,
        description: l.description,
        netAmount: new D(l.netAmount.toString()).toFixed(),
      })),
      appliedTo:
        d.kind === "CREDIT_NOTE"
          ? d.allocationsOut.map((a) => ({
              invoiceId: a.targetId,
              amount: new D(a.amount.toString()).toFixed(),
            }))
          : undefined,
    }));
  }

  private async shortPaid(org: OrgContext): Promise<ShortPaidInvoice[]> {
    const docs = await this.prisma.document.findMany({
      where: { orgId: org.id, kind: "INVOICE", status: "POSTED" },
      select: {
        id: true,
        number: true,
        issueDate: true,
        currency: true,
        total: true,
        withholdingAmount: true,
        contact: { select: { name: true } },
        allocationsIn: {
          where: { removedOn: null },
          select: {
            amount: true,
            date: true,
            paymentId: true,
            creditDocumentId: true,
            writeOffId: true,
          },
        },
      },
    });
    const out: ShortPaidInvoice[] = [];
    for (const d of docs) {
      const allocs = d.allocationsIn;
      if (!allocs.length || allocs.some((a) => a.writeOffId)) continue;
      const paid = allocs.reduce(
        (t, a) => t.plus(a.amount.toString()),
        new D(0),
      );
      // Tax the customer withheld at source is settled through the withholding certificate, not owed.
      const due = new D(d.total.toString()).minus(
        d.withholdingAmount.toString(),
      );
      const open = due.minus(paid);
      if (!paid.gt(0) || !open.gt(0)) continue;
      const payments = allocs
        .filter((a) => a.paymentId)
        .sort((a, b) => fromDbDate(b.date).localeCompare(fromDbDate(a.date)));
      const last = payments[0] ?? null;
      out.push({
        id: d.id,
        number: d.number ?? "Invoice",
        customer: d.contact?.name ?? "Customer",
        issueDate: fromDbDate(d.issueDate),
        currency: d.currency,
        total: due.toFixed(),
        paid: paid.toFixed(),
        open: open.toFixed(),
        lastPaymentDate: last ? fromDbDate(last.date) : null,
        lastPaymentId: last?.paymentId ?? null,
      });
    }
    return out;
  }

  private async projectCosts(
    org: OrgContext,
    today: string,
  ): Promise<LeakFinding[]> {
    this.need(org, "journals.read", "Project costs");
    this.need(org, "purchases.read", "Project costs");
    const list = await this.jobs.list(org);
    const billable = list.sheets.filter(
      (x) => x.kind !== "CONTRACT" && x.status !== "CLOSED",
    );
    if (!billable.length) return [];
    const projectIds = billable.map((x) => x.project.id);
    const names = new Map(
      billable.map((x) => [
        x.project.id,
        [x.project.code, x.project.name].filter(Boolean).join(" ") || "Project",
      ]),
    );
    const since = toDbDate(addDays(today, -LOOKBACK_DAYS));
    const bills = await this.prisma.document.findMany({
      where: {
        orgId: org.id,
        kind: "BILL",
        status: "POSTED",
        issueDate: { gte: since },
        lines: { some: { projectId: { in: projectIds } } },
      },
      select: {
        id: true,
        number: true,
        issueDate: true,
        exchangeRate: true,
        contact: { select: { name: true } },
        lines: { select: { projectId: true, netAmount: true } },
      },
    });
    const invoices = await this.prisma.document.findMany({
      where: {
        orgId: org.id,
        kind: "INVOICE",
        status: "POSTED",
        lines: { some: { projectId: { in: projectIds } } },
      },
      select: { issueDate: true, lines: { select: { projectId: true } } },
    });
    const lastInvoiced = new Map<string, string>();
    for (const inv of invoices) {
      const date = fromDbDate(inv.issueDate);
      for (const l of inv.lines) {
        if (!l.projectId || !names.has(l.projectId)) continue;
        const was = lastInvoiced.get(l.projectId);
        if (!was || date > was) lastInvoiced.set(l.projectId, date);
      }
    }
    const s = this.scale(org);
    const costs: ProjectCostLine[] = bills.flatMap((b) =>
      b.lines
        .filter(
          (l) =>
            l.projectId &&
            names.has(l.projectId) &&
            new D(l.netAmount.toString()).gt(0),
        )
        .map((l) => ({
          billId: b.id,
          billNumber: b.number ?? "Bill",
          vendor: b.contact?.name ?? "Vendor",
          date: fromDbDate(b.issueDate),
          currency: org.functionalCurrency,
          projectId: l.projectId!,
          project: names.get(l.projectId!)!,
          amount: new D(l.netAmount.toString())
            .times(b.exchangeRate.toString())
            .toFixed(s),
        })),
    );
    return unrecoveredExpenses(costs, lastInvoiced, {
      asOf: today,
      graceDays: EXPENSE_GRACE_DAYS,
      scale: s,
    });
  }
}
