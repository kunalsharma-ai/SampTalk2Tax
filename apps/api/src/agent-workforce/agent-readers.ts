import { Injectable } from "@nestjs/common";
import {
  D,
  sortFindings,
  type AgentFinding,
  type AgentReport,
  type AgentFindingSeverity,
  type WorkforceAgentId,
} from "@talk2tax/accounting-engine";
import type { OrgContext } from "../auth/decorators";
import { ExpenseRiskService } from "../expense-risk/expense-risk.service";
import { CollectionPrioritiesService } from "../payment-predictions/collection-priorities.service";
import { PaymentFraudService } from "../payment-fraud/payment-fraud.service";
import { BillExceptionsService } from "../purchase-orders/bill-exceptions.service";
import { RevenueIntelligenceService } from "../revenue-intelligence/revenue-intelligence.service";

export type AgentReader = (org: OrgContext) => Promise<AgentReport>;

const level = (l: string | null | undefined): AgentFindingSeverity =>
  l === "HIGH" ? "HIGH" : l === "MEDIUM" ? "MEDIUM" : "LOW";

/** Joins details into one readable line, at most 600 characters. */
const joined = (parts: (string | null | undefined)[]) =>
  parts
    .filter((x): x is string => !!x && !!x.trim())
    .join(" ")
    .slice(0, 600);

/**
 * How each specialist agent reads the books: through the same checks its screen uses, as the
 * member who gave it the task, so it sees only what they may see. Figures come from those checks
 * unchanged; the reader only turns them into findings and proposals.
 */
@Injectable()
export class AgentReadersService {
  constructor(
    private readonly leakage: RevenueIntelligenceService,
    private readonly expenseRisk: ExpenseRiskService,
    private readonly fraud: PaymentFraudService,
    private readonly bills: BillExceptionsService,
    private readonly priorities: CollectionPrioritiesService,
  ) {}

  readonly readers: Record<WorkforceAgentId, AgentReader> = {
    REVENUE_LEAKAGE: (org) => this.revenueLeakage(org),
    EXPENSE_AUDIT: (org) => this.expenseAudit(org),
    FRAUD_DETECTION: (org) => this.fraudDetection(org),
    ACCOUNTS_PAYABLE: (org) => this.accountsPayable(org),
    ACCOUNTS_RECEIVABLE: (org) => this.accountsReceivable(org),
  };

  private async revenueLeakage(org: OrgContext): Promise<AgentReport> {
    const r = await this.leakage.report(org);
    const open = r.findings.filter((f) => !f.review);
    const findings: AgentFinding[] = open.map((f) => {
      const own = f.currency === org.functionalCurrency;
      const recoverable = new D(f.recoverable);
      return {
        key: `leak:${f.key}`,
        severity: level(f.confidence),
        title: f.title,
        detail: joined([
          f.detail,
          f.assumptions.length ? `Assumes: ${f.assumptions.join("; ")}` : null,
        ]),
        amount: own ? f.recoverable : null,
        link: "/sales/revenue-leakage",
        proposals: [
          {
            kind: "FOLLOW_UP_TASK",
            title: `Review the revenue leak: ${f.title}`.slice(0, 280),
            target: `leak:${f.key}`,
            role: "ACCOUNTANT",
            link: "/sales/revenue-leakage",
          },
          ...(f.confidence === "HIGH" && recoverable.gt(0)
            ? [
                {
                  kind: "HUMAN_ACTION" as const,
                  title:
                    `Bill or credit the customer for ${f.currency} ${f.recoverable}: ${f.title}`.slice(
                      0,
                      280,
                    ),
                  target: `leak-bill:${f.key}`,
                  permission: "sales.manage",
                  link: "/sales/revenue-leakage",
                  amount: own ? f.recoverable : null,
                },
              ]
            : []),
        ],
      };
    });
    return {
      summary: open.length
        ? `${open.length} open revenue leak${open.length === 1 ? "" : "s"}${r.totals.length ? `, recoverable ${r.totals.map((t) => `${t.currency} ${t.recoverable}`).join(" + ")}` : ""}.`
        : "No open revenue leaks.",
      findings: sortFindings(findings),
      figures: [
        { label: "Open leaks", value: String(r.counts.open) },
        { label: "Reviewed", value: String(r.counts.reviewed) },
        ...r.totals.map((t) => ({
          label: `Recoverable (${t.currency})`,
          value: t.recoverable,
        })),
      ],
      sources: ["Revenue leakage checks (LEAK-001..015)"],
      skipped: r.skipped.map((s) => `${s.labels.join(", ")}: ${s.reason}`),
    };
  }

  private async expenseAudit(org: OrgContext): Promise<AgentReport> {
    const r = await this.expenseRisk.findings(org, { days: 90 });
    const findings: AgentFinding[] = r.items.map((i) => {
      const noReceipt =
        i.claim.receiptCount === 0 &&
        i.indicators.some((x) => x.code === "NO_RECEIPTS");
      const own = i.claim.currency === org.functionalCurrency;
      return {
        key: `claim:${i.claim.id}`,
        severity: level(i.level),
        title: `${i.claim.number} from ${i.claim.claimantName}: ${i.claim.currency} ${i.claim.total}`,
        detail: joined(i.indicators.map((x) => `${x.label}: ${x.detail}.`)),
        amount: own ? i.claim.total : null,
        link: `/expenses/${i.claim.id}`,
        proposals: [
          ...(noReceipt
            ? [
                {
                  kind: "RECEIPT_REQUEST" as const,
                  title: `Ask ${i.claim.claimantName} for the receipt for ${i.claim.number}`,
                  target: `receipt:${i.claim.id}`,
                  claimId: i.claim.id,
                  amount: own ? i.claim.total : null,
                  link: `/expenses/${i.claim.id}`,
                },
              ]
            : []),
          ...(i.level === "HIGH"
            ? [
                {
                  kind: "FOLLOW_UP_TASK" as const,
                  title: `Review expense claim ${i.claim.number} before it is paid`,
                  target: `claim-review:${i.claim.id}`,
                  role: "APPROVER" as const,
                  link: `/expenses/${i.claim.id}`,
                },
              ]
            : []),
        ],
      };
    });
    const s = r.summary;
    return {
      summary: s.flagged
        ? `${s.flagged} of ${s.claims} claims from the last ${r.days} days are worth a second look (${s.high} high).`
        : `Checked ${s.claims} claims from the last ${r.days} days: nothing unusual.`,
      findings: sortFindings(findings),
      figures: [
        { label: "Claims checked", value: String(s.claims) },
        { label: "Flagged", value: String(s.flagged) },
        { label: "High", value: String(s.high) },
        {
          label: "People with flagged claims",
          value: String(r.people.filter((p) => p.flagged > 0).length),
        },
      ],
      sources: ["Unusual expenses and fraud risk (EXP-023/024)"],
      skipped: [],
    };
  }

  private async fraudDetection(org: OrgContext): Promise<AgentReport> {
    const r = await this.fraud.report(org);
    const findings: AgentFinding[] = r.payments.map((p) => {
      const own = p.currency === org.functionalCurrency;
      return {
        key: `payment:${p.key}`,
        severity: level(p.level),
        title: `${p.ref} to ${p.vendor}: ${p.currency} ${p.amount}`,
        detail: joined(p.indicators.map((x) => `${x.detail}.`)),
        amount: own ? p.amount : null,
        link: "/purchases/payment-fraud",
        proposals:
          p.level === "HIGH"
            ? [
                {
                  kind: "HUMAN_ACTION" as const,
                  title: `Hold ${p.ref} and confirm ${p.vendor}'s bank details by phone before paying`,
                  target: `fraud:${p.key}`,
                  permission: "purchases.manage",
                  link: "/purchases/payment-fraud",
                  amount: own ? p.amount : null,
                },
              ]
            : [
                {
                  kind: "FOLLOW_UP_TASK" as const,
                  title: `Check payment ${p.ref} to ${p.vendor}`,
                  target: `fraud-check:${p.key}`,
                  role: "ACCOUNTANT" as const,
                  link: "/purchases/payment-fraud",
                },
              ],
      };
    });
    const s = r.summary;
    return {
      summary: s.flagged
        ? `${s.flagged} of ${s.checked} payments show fraud signs (${s.high} high, ${s.inBatches} in payment batches).`
        : `Checked ${s.checked} payments: no fraud signs.`,
      findings: sortFindings(findings),
      figures: [
        { label: "Payments checked", value: String(s.checked) },
        { label: "Flagged", value: String(s.flagged) },
        { label: "High", value: String(s.high) },
        { label: "In payment batches", value: String(s.inBatches) },
      ],
      sources: [`Payment fraud checks over ${r.windowDays} days (AP-028)`],
      skipped: [],
    };
  }

  private async accountsPayable(org: OrgContext): Promise<AgentReport> {
    const r = await this.bills.list(org);
    const sev = (a: string): AgentFindingSeverity =>
      a === "VOID_DUPLICATE" || a === "ASK_CREDIT_NOTE"
        ? "HIGH"
        : a === "ASK_CORRECTION" || a === "LINK_LINE" || a === "RECORD_RECEIPT"
          ? "MEDIUM"
          : "LOW";
    const findings: AgentFinding[] = r.items.map((i) => {
      const severity = sev(i.nextAction);
      const label = i.number ?? "draft bill";
      return {
        key: `bill:${i.id}`,
        severity,
        title: `Bill ${label} from ${i.vendor.name}: ${i.nextActionLabel}`,
        detail: joined([
          ...i.findings.map((f) => `${f.explanation}`),
          `Held ${i.daysHeld} days.`,
        ]),
        amount: i.atStakeBase,
        link: `/purchases/bills/${i.id}`,
        proposals:
          severity === "HIGH"
            ? [
                {
                  kind: "HUMAN_ACTION" as const,
                  title: `${i.nextActionLabel}: bill ${label} from ${i.vendor.name}`,
                  target: `bill:${i.id}`,
                  permission: "purchases.manage",
                  link: `/purchases/bills/${i.id}`,
                  amount: i.atStakeBase,
                },
              ]
            : [
                {
                  kind: "FOLLOW_UP_TASK" as const,
                  title: `${i.nextActionLabel}: bill ${label} from ${i.vendor.name}`,
                  target: `bill:${i.id}`,
                  role: "ACCOUNTANT" as const,
                  link: `/purchases/bills/${i.id}`,
                },
              ],
      };
    });
    const s = r.summary;
    return {
      summary: s.bills
        ? `${s.bills} bills are held against their orders, ${r.currency} ${s.atStake} at stake; the oldest for ${s.oldestDays} days.`
        : "No bills are held against their orders.",
      findings: sortFindings(findings),
      figures: [
        { label: "Bills held", value: String(s.bills) },
        { label: `At stake (${r.currency})`, value: s.atStake },
        { label: "With the vendor", value: String(s.withVendor) },
        { label: "Awaiting goods", value: String(s.awaitingGoods) },
      ],
      sources: ["Bill exceptions against purchase orders (AP-035)"],
      skipped: [],
    };
  }

  private async accountsReceivable(org: OrgContext): Promise<AgentReport> {
    const r = await this.priorities.priorities(org);
    const act = r.customers.filter(
      (c) => c.action !== "WAIT" && new D(c.toChase).gt(0),
    );
    const findings: AgentFinding[] = act.map((c) => {
      const severity: AgentFindingSeverity =
        c.action === "CALL_AND_HOLD" || c.action === "SETTLE_DISPUTE"
          ? "HIGH"
          : c.action === "CALL"
            ? "MEDIUM"
            : "LOW";
      return {
        key: `customer:${c.contactId}`,
        severity,
        title: `${c.name}: ${r.currency} ${c.toChase} to chase, ${c.actionLabel.toLowerCase()}`,
        detail: joined([
          `${c.overdueInvoices} overdue invoice${c.overdueInvoices === 1 ? "" : "s"}, the oldest ${c.oldestOverdueDays} days late.`,
          new D(c.disputed).gt(0)
            ? `${r.currency} ${c.disputed} is disputed.`
            : null,
          c.creditHold ? "Already on credit hold." : null,
        ]),
        amount: c.toChase,
        link: "/sales/collection-priorities",
        proposals: [
          {
            kind: "FOLLOW_UP_TASK" as const,
            title: `${c.actionLabel}: ${c.name} (${r.currency} ${c.toChase})`,
            target: `customer:${c.contactId}`,
            role: "ACCOUNTANT" as const,
            link: "/sales/collection-priorities",
          },
          ...(c.action === "CALL_AND_HOLD" && !c.creditHold
            ? [
                {
                  kind: "HUMAN_ACTION" as const,
                  title: `Decide on a credit hold for ${c.name}`,
                  target: `credit-hold:${c.contactId}`,
                  permission: "sales.manage",
                  link: "/sales/collection-priorities",
                  amount: c.toChase,
                },
              ]
            : []),
        ],
      };
    });
    const s = r.summary;
    return {
      summary: act.length
        ? `${act.length} customer${act.length === 1 ? "" : "s"} to contact, ${r.currency} ${s.toChase} overdue and not disputed; ${s.callNow} to call now.`
        : "No overdue customers to chase.",
      findings: sortFindings(findings),
      figures: [
        { label: "Customers with open invoices", value: String(s.customers) },
        { label: `To chase (${r.currency})`, value: s.toChase },
        { label: `Disputed (${r.currency})`, value: s.disputed },
        { label: "To call now", value: String(s.callNow) },
      ],
      sources: ["Collection priorities (AR-034)"],
      skipped: [],
    };
  }
}
