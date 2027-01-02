import { Injectable } from "@nestjs/common";
import {
  D,
  sortFindings,
  type AgentFinding,
  type AgentReport,
  type AgentFindingSeverity,
  type CfoAssessment,
  type CfoFigure,
  type CfoFinding,
  type WorkforceAgentId,
} from "@talk2tax/accounting-engine";
import { BudgetsService } from "../budgets/budgets.service";
import { CfoService } from "../cfo/cfo.service";
import { TwinService } from "../twin/twin.service";
import type { AuthUser, OrgContext } from "../auth/decorators";
import { AuditFindingsService } from "../audit-findings/audit-findings.service";
import { AiDecisionsService } from "../ai-decisions/ai-decisions.service";
import { BenchmarkingService } from "../benchmarking/benchmarking.service";
import { OpportunitiesService } from "../opportunities/opportunities.service";
import { OrganizationsService } from "../organizations/organizations.service";
import { OrgSecurityService } from "../organizations/org-security.service";
import { RegulatoryChangesService } from "../regulatory-changes/regulatory-changes.service";
import { StakeholderReportsService } from "../stakeholder-reports/stakeholder-reports.service";
import { InternalControlsService } from "../internal-controls/internal-controls.service";
import { PayrollReportService } from "../payroll-report/payroll-report.service";
import { ProcurementBudgetService } from "../procurement/procurement-budget.service";
import { ProcurementInsightsService } from "../procurement/procurement-insights.service";
import { SegregationOfDutiesService } from "../segregation-of-duties/segregation-of-duties.service";
import { VendorContractsService } from "../vendor-contracts/vendor-contracts.service";
import { VendorPerformanceService } from "../vendor-performance/vendor-performance.service";
import { VendorRiskService } from "../vendor-risk/vendor-risk.service";
import { AccountReconciliationsService } from "../account-reconciliations/account-reconciliations.service";
import { DomainError } from "../common/errors";
import { CompliancePredictionsService } from "../compliance/compliance-predictions.service";
import { CrossBorderService } from "../cross-border/cross-border.service";
import { GstReconciliationService } from "../gst/gst-reconciliation.service";
import { IncomeTaxService } from "../income-tax/income-tax.service";
import { JournalSuggestionsService } from "../journal-suggestions/journal-suggestions.service";
import { PoliciesService } from "../policies/policies.service";
import { ReportsService } from "../reports/reports.service";
import { TaxAuditPreparationService } from "../tax-audit-preparation/tax-audit-preparation.service";
import { todayIst } from "../tasks/tasks.service";
import { WithholdingService } from "../withholding/withholding.service";
import { ExpenseRiskService } from "../expense-risk/expense-risk.service";
import { CollectionPrioritiesService } from "../payment-predictions/collection-priorities.service";
import { PaymentFraudService } from "../payment-fraud/payment-fraud.service";
import { BillExceptionsService } from "../purchase-orders/bill-exceptions.service";
import { RevenueIntelligenceService } from "../revenue-intelligence/revenue-intelligence.service";

export type AgentReader = (org: OrgContext, user: AuthUser) => Promise<AgentReport>;

const level = (l: string | null | undefined): AgentFindingSeverity =>
  l === "HIGH" ? "HIGH" : l === "MEDIUM" ? "MEDIUM" : "LOW";

/** Joins details into one readable line, at most 600 characters. */
const joined = (parts: (string | null | undefined)[]) =>
  parts
    .filter((x): x is string => !!x && !!x.trim())
    .join(" ")
    .slice(0, 600);

/** The last day of the month before `today`. */
const lastMonthEnd = (today: string) => new Date(Date.parse(`${today.slice(0, 7)}-01T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const docPath = (kind: string | null, id: string | null) =>
  !id ? null : kind === "BILL" || kind === "VENDOR_CREDIT" ? `/purchases/bills/${id}` : kind === "INVOICE" || kind === "CREDIT_NOTE" ? `/sales/invoices/${id}` : null;

/** A CFO figure as text, with its unit. */
const cfoValue = (f: CfoFigure, currency: string) =>
  f.value === null ? "Not known" : f.unit === "MONEY" ? `${currency} ${f.value}` : f.unit === "PERCENT" ? `${f.value}%` : f.unit === "DAYS" ? `${f.value} days` : f.unit === "MONTHS" ? `${f.value} months` : f.value;

/**
 * A Virtual CFO finding as an agent finding: "act" is high, "watch" medium; good news and areas
 * without data are not findings. Each suggested action becomes a follow-up task for an admin.
 */
function fromCfo(f: CfoFinding, fallbackLink: string): AgentFinding | null {
  if (f.verdict !== "ACT" && f.verdict !== "WATCH") return null;
  const link = f.actions.find((a) => a.path)?.path ?? f.sources[0]?.path ?? fallbackLink;
  return {
    key: `cfo:${f.key}`,
    severity: f.verdict === "ACT" ? "HIGH" : "MEDIUM",
    title: f.title,
    detail: joined([f.summary, f.period.label ? `Period: ${f.period.label}.` : null, f.assumptions.length ? `Assumes ${f.assumptions.join("; ")}.` : null]),
    link,
    proposals: f.actions.slice(0, 3).map((a, i) => ({
      kind: "FOLLOW_UP_TASK" as const,
      title: (a.approval ? `${a.text} (${a.approval})` : a.text).slice(0, 280),
      target: `cfo:${f.key}:${f.period.to}:${i}`,
      role: "ADMIN" as const,
      link: a.path ?? link,
    })),
  };
}

/**
 * A check that does not apply to this organisation (not set up, another country) is reported as
 * not checked, with the check's own reason, instead of failing the task.
 */
async function orSkip(sources: string[], read: () => Promise<AgentReport>): Promise<AgentReport> {
  try {
    return await read();
  } catch (e) {
    if (e instanceof DomainError && (e.status === 409 || e.status === 422 || e.status === 404)) {
      return { summary: `Not checked: ${e.message}.`, findings: [], figures: [], sources, skipped: [e.message] };
    }
    throw e;
  }
}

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
    private readonly recons: AccountReconciliationsService,
    private readonly journals: JournalSuggestionsService,
    private readonly policies: PoliciesService,
    private readonly reports: ReportsService,
    private readonly gst: GstReconciliationService,
    private readonly incomeTax: IncomeTaxService,
    private readonly withholding: WithholdingService,
    private readonly crossBorder: CrossBorderService,
    private readonly deadlines: CompliancePredictionsService,
    private readonly taxAudit: TaxAuditPreparationService,
    private readonly cfo: CfoService,
    private readonly budgets: BudgetsService,
    private readonly twin: TwinService,
    private readonly vendorRisk: VendorRiskService,
    private readonly vendorPerf: VendorPerformanceService,
    private readonly vendorContracts: VendorContractsService,
    private readonly procurementInsights: ProcurementInsightsService,
    private readonly procurementBudget: ProcurementBudgetService,
    private readonly payroll: PayrollReportService,
    private readonly auditFindings: AuditFindingsService,
    private readonly controls: InternalControlsService,
    private readonly sod: SegregationOfDutiesService,
    private readonly regulatory: RegulatoryChangesService,
    private readonly organizations: OrganizationsService,
    private readonly orgSecurity: OrgSecurityService,
    private readonly aiDecisions: AiDecisionsService,
    private readonly stakeholder: StakeholderReportsService,
    private readonly benchmarking: BenchmarkingService,
    private readonly opportunities: OpportunitiesService,
  ) {}

  readonly readers: Record<WorkforceAgentId, AgentReader> = {
    REVENUE_LEAKAGE: (org) => this.revenueLeakage(org),
    EXPENSE_AUDIT: (org) => this.expenseAudit(org),
    FRAUD_DETECTION: (org) => this.fraudDetection(org),
    ACCOUNTS_PAYABLE: (org) => this.accountsPayable(org),
    ACCOUNTS_RECEIVABLE: (org) => this.accountsReceivable(org),
    GENERAL_LEDGER: (org) => this.generalLedger(org),
    JOURNAL_ENTRY: (org) => this.journalEntry(org),
    ACCOUNTING_POLICY: (org) => this.accountingPolicy(org),
    FINANCIAL_STATEMENTS: (org) => this.financialStatements(org),
    GST: (org) => this.gstAgent(org),
    INCOME_TAX: (org) => this.incomeTaxAgent(org),
    TDS: (org) => this.tds(org),
    GLOBAL_TAX: (org) => this.globalTax(org),
    COMPLIANCE_MONITORING: (org) => this.compliance(org),
    TAX_AUDIT: (org) => this.taxAuditAgent(org),
    VIRTUAL_CFO: (org) => this.virtualCfo(org),
    CASH_FLOW: (org) => this.cfoAgent(org, ["LIQUIDITY"], "CASH_NEXT_QUARTER"),
    BUDGET_PLANNING: (org) => this.budgetPlanning(org),
    PROFITABILITY: (org) => this.cfoAgent(org, ["PROFITABILITY", "COSTS", "GROWTH"], "PROFIT_CHANGE"),
    WORKING_CAPITAL: (org) => this.cfoAgent(org, ["WORKING_CAPITAL"], null),
    FINANCIAL_RISK: (org) => this.cfoAgent(org, ["RISK", "DEBT", "CAPITAL", "LIQUIDITY"], null),
    DIGITAL_TWIN: (org) => this.digitalTwin(org),
    CUSTOMER_PROFITABILITY: (org) => this.customerProfitability(org),
    PROJECT_PROFITABILITY: (org) => this.projectProfitability(org),
    VENDOR_MANAGEMENT: (org) => this.vendorManagement(org),
    PROCUREMENT: (org) => this.procurement(org),
    PAYROLL: (org) => this.payrollAgent(org),
    CONTRACT_INTELLIGENCE: (org) => this.contractIntelligence(org),
    INTERNAL_AUDIT: (org, user) => this.internalAudit(org, user),
    FINANCIAL_CONTROLS: (org, user) => this.financialControls(org, user),
    REGULATORY_INTELLIGENCE: (org) => this.regulatoryIntelligence(org),
    SECURITY_MONITORING: (org, user) => this.securityMonitoring(org, user),
    AI_QUALITY: () => this.aiQuality(),
    EXECUTIVE_REPORTING: (org) => this.executiveReporting(org),
    BENCHMARKING: (org) => this.benchmarkingAgent(org),
    STRATEGIC_PLANNING: (org) => this.cfoAgent(org, ["GROWTH", "CAPITAL", "PLANNING"], null),
    BUSINESS_OPPORTUNITY: (org) => this.businessOpportunity(org),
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

  private async generalLedger(org: OrgContext): Promise<AgentReport> {
    const asOf = lastMonthEnd(todayIst());
    const r = await this.recons.list(org, asOf);
    const findings: AgentFinding[] = [];
    for (const a of r.accounts) {
      const label = `${a.code} ${a.name}`;
      if (a.subledgerDifference && !new D(a.subledgerDifference).isZero()) {
        findings.push({ key: `subledger:${a.accountId}`, severity: "HIGH", title: `${label} differs from its sub-ledger by ${r.currency} ${a.subledgerDifference}`, detail: `On ${asOf} the ledger shows ${a.ledgerBalance} and the sub-ledger ${a.subledgerBalance}.`, amount: new D(a.subledgerDifference).abs().toFixed(), link: "/account-reconciliations", proposals: [{ kind: "FOLLOW_UP_TASK", title: `Find why ${label} differs from its sub-ledger`, target: `subledger:${a.accountId}:${asOf}`, role: "ACCOUNTANT", link: "/account-reconciliations" }] });
      }
      if (new D(a.ledgerBalance).isZero() || a.state === "REVIEWED" || a.state === "PREPARED") continue;
      const severity: AgentFindingSeverity = a.state === "CHANGED" ? "HIGH" : a.state === "NOT_STARTED" ? "MEDIUM" : "LOW";
      const what = a.state === "CHANGED" ? "changed after it was reconciled" : a.state === "DRAFT" ? "has a reconciliation in draft" : "is not reconciled";
      findings.push({ key: `recon:${a.accountId}`, severity, title: `${label} ${what}`, detail: `Balance ${r.currency} ${a.ledgerBalance} on ${asOf}.`, amount: new D(a.ledgerBalance).abs().toFixed(), link: "/account-reconciliations", proposals: [{ kind: "FOLLOW_UP_TASK", title: `Reconcile ${label} at ${asOf}`, target: `recon:${a.accountId}:${asOf}`, role: "ACCOUNTANT", link: "/account-reconciliations" }] });
    }
    return {
      summary: findings.length ? `${plural(findings.length, "account")} need attention for ${asOf}: ${r.counts.REVIEWED} of ${r.accounts.length} are reviewed.` : `Every balance sheet account with a balance is reconciled for ${asOf}.`,
      findings: sortFindings(findings),
      figures: [
        { label: "Accounts", value: String(r.accounts.length) },
        { label: "Reviewed", value: String(r.counts.REVIEWED) },
        { label: "Not started", value: String(r.counts.NOT_STARTED) },
        { label: "Changed since", value: String(r.counts.CHANGED) },
      ],
      sources: [`Account reconciliations at ${asOf}`],
      skipped: [],
    };
  }

  private async journalEntry(org: OrgContext): Promise<AgentReport> {
    const month = todayIst().slice(0, 7);
    const r = await this.journals.list(org, month);
    const findings: AgentFinding[] = r.suggestions.map((j) => ({
      key: `journal:${j.key}`,
      severity: j.kind === "REPEAT" ? "MEDIUM" : "LOW",
      title: j.title,
      detail: joined([j.reason, `Would post ${j.lines.map((l) => `${l.accountCode} ${new D(l.debit).gt(0) ? "Dr" : "Cr"} ${new D(l.debit).gt(0) ? l.debit : l.credit}`).join(", ")} on ${j.date}.`]),
      amount: j.total,
      link: "/journal-suggestions",
      proposals: [{ kind: "HUMAN_ACTION", title: `Review and post the journal: ${j.title}`.slice(0, 280), target: `journal:${j.key}`, permission: "journals.create", link: "/journal-suggestions", amount: j.total }],
    }));
    return {
      summary: findings.length ? `${plural(findings.length, "journal")} look missing for ${month}.` : `No usual journals look missing for ${month}.`,
      findings: sortFindings(findings),
      figures: [
        { label: "Suggested journals", value: String(r.suggestions.length) },
        { label: "Already decided", value: String(r.decisions.length) },
      ],
      sources: [`Journal suggestions for ${month} (GL-036)`],
      skipped: r.notes ?? [],
    };
  }

  private async accountingPolicy(org: OrgContext): Promise<AgentReport> {
    const r = await this.policies.list(org.id);
    const findings: AgentFinding[] = [];
    for (const p of r.items) {
      if (p.status === "RETIRED") continue;
      const link = `/governance/policies/${p.id}`;
      if (!p.testsPassing) findings.push({ key: `policy-tests:${p.id}`, severity: "HIGH", title: `${p.number} ${p.name}: ${plural(p.testResults.filter((t) => !t.passed).length, "test")} fail`, detail: p.statement, link, proposals: [{ kind: "FOLLOW_UP_TASK", title: `Fix the rules or tests of ${p.number} ${p.name}`, target: `policy-tests:${p.id}:${p.version}`, role: "ADMIN", link }] });
      else if (p.status === "DRAFT" || (p.activeVersion != null && p.version !== p.activeVersion)) findings.push({ key: `policy-draft:${p.id}`, severity: "MEDIUM", title: `${p.number} ${p.name}: version ${p.version} waits for approval`, detail: p.statement, link, proposals: [{ kind: "FOLLOW_UP_TASK", title: `Approve or drop version ${p.version} of ${p.number} ${p.name}`, target: `policy-draft:${p.id}:${p.version}`, role: "ADMIN", link }] });
      else if (p.status === "ACTIVE" && !p.tests.length) findings.push({ key: `policy-untested:${p.id}`, severity: "LOW", title: `${p.number} ${p.name} is active with no tests`, detail: "Tests show the rules do what the statement says before they are changed.", link, proposals: [{ kind: "FOLLOW_UP_TASK", title: `Add tests to ${p.number} ${p.name}`, target: `policy-untested:${p.id}`, role: "ADMIN", link }] });
    }
    const active = r.items.filter((p) => p.status === "ACTIVE").length;
    return {
      summary: findings.length ? `${plural(findings.length, "policy", "policies")} need attention; ${active} active.` : r.items.length ? `All ${active} active policies pass their tests.` : "No financial policies yet.",
      findings: sortFindings(findings),
      figures: [
        { label: "Policies", value: String(r.items.length) },
        { label: "Active", value: String(active) },
        { label: "Failing tests", value: String(r.items.filter((p) => p.status !== "RETIRED" && !p.testsPassing).length) },
      ],
      sources: ["Policy studio"],
      skipped: [],
    };
  }

  private async financialStatements(org: OrgContext): Promise<AgentReport> {
    const asOf = todayIst();
    const [bs, tb] = await Promise.all([this.reports.balanceSheet(org.id, { asOf }), this.reports.trialBalance(org.id, { asOf })]);
    const findings: AgentFinding[] = [];
    if (!tb.balanced) findings.push({ key: "tb", severity: "HIGH", title: "The trial balance does not balance", detail: `Debits ${tb.totals.debit}, credits ${tb.totals.credit} on ${asOf}.`, amount: new D(tb.totals.debit).minus(tb.totals.credit).abs().toFixed(), link: "/reports/trial-balance", proposals: [{ kind: "FOLLOW_UP_TASK", title: "Find why the trial balance does not balance", target: `tb:${asOf}`, role: "ACCOUNTANT", link: "/reports/trial-balance" }] });
    if (!bs.balanced) findings.push({ key: "bs", severity: "HIGH", title: "The balance sheet does not balance", detail: `Assets ${bs.totalAssets}, liabilities ${bs.totalLiabilities}, equity ${bs.totalEquity}.`, link: "/reports/balance-sheet", proposals: [{ kind: "FOLLOW_UP_TASK", title: "Find why the balance sheet does not balance", target: `bs:${asOf}`, role: "ACCOUNTANT", link: "/reports/balance-sheet" }] });
    const wrongSide = (group: string, lines: { accountId: string; code: string; name: string; amount: string }[]) =>
      lines.filter((l) => new D(l.amount).lt(0)).map<AgentFinding>((l) => ({ key: `side:${l.accountId}`, severity: "MEDIUM", title: `${l.code} ${l.name} shows ${bs.currency} ${l.amount} in ${group}`, detail: `A negative ${group.replace(/s$/, "")} balance usually means a posting to the wrong account or a missing entry.`, amount: new D(l.amount).abs().toFixed(), link: `/reports/general-ledger?accountId=${l.accountId}`, proposals: [{ kind: "FOLLOW_UP_TASK", title: `Check the postings to ${l.code} ${l.name}`, target: `side:${l.accountId}`, role: "ACCOUNTANT", link: `/reports/general-ledger?accountId=${l.accountId}` }] }));
    findings.push(...wrongSide("assets", bs.assets), ...wrongSide("liabilities", bs.liabilities));
    return {
      summary: findings.length ? `${plural(findings.length, "problem")} in the statements on ${asOf}.` : `The statements on ${asOf} balance and no account sits on the wrong side.`,
      findings: sortFindings(findings),
      figures: [
        { label: `Total assets (${bs.currency})`, value: bs.totalAssets },
        { label: `Total liabilities (${bs.currency})`, value: bs.totalLiabilities },
        { label: `Total equity (${bs.currency})`, value: bs.totalEquity },
        { label: "Trial balance", value: tb.balanced ? "Balances" : "Does not balance" },
      ],
      sources: [`Balance sheet and trial balance on ${asOf}`],
      skipped: [],
    };
  }

  private gstAgent(org: OrgContext): Promise<AgentReport> {
    const month = lastMonthEnd(todayIst()).slice(0, 7);
    return orSkip([`GST reconciliation for ${month}`], async () => {
      const r = await this.gst.month(org, month);
      const findings: AgentFinding[] = r.discrepancies.map((d, i) => {
        const link = docPath(d.documentKind, d.documentId) ?? "/tax/gst-reconciliation";
        return { key: `gst:${d.kind}:${d.documentId ?? i}:${d.lineNo ?? 0}`, severity: level(d.severity), title: `${d.documentNumber ? `${d.documentNumber}: ` : ""}${d.message}`.slice(0, 300), detail: joined([d.date ? `Dated ${d.date}.` : null, d.amount ? `Tax concerned ${d.amount}.` : null]), amount: d.amount, link, proposals: [{ kind: "FOLLOW_UP_TASK" as const, title: `Fix GST: ${d.documentNumber ?? d.kind} (${month})`, target: `gst:${d.kind}:${d.documentId ?? i}:${d.lineNo ?? 0}:${month}`, role: "ACCOUNTANT" as const, link }] };
      });
      return {
        summary: findings.length ? `${plural(findings.length, "GST discrepancy", "GST discrepancies")} for ${month} (${r.discrepancyCounts.high} high) across ${plural(r.documentsChecked, "document")}.` : `GST for ${month} agrees with the ${plural(r.documentsChecked, "document")} behind it.`,
        findings: sortFindings(findings),
        figures: [
          { label: "Documents checked", value: String(r.documentsChecked) },
          { label: "High", value: String(r.discrepancyCounts.high) },
          { label: "Medium", value: String(r.discrepancyCounts.medium) },
          { label: "Low", value: String(r.discrepancyCounts.low) },
        ],
        sources: [`GST reconciliation for ${month} (TAX-044/045)`],
        skipped: [],
      };
    });
  }

  private incomeTaxAgent(org: OrgContext): Promise<AgentReport> {
    return orSkip(["Income tax computation"], async () => {
      const r = await this.incomeTax.get(org);
      const findings: AgentFinding[] = r.warnings.map((w: string, i: number) => ({ key: `it-warning:${i}`, severity: "MEDIUM" as const, title: w, detail: `Tax year ${r.taxYear}.`, link: "/tax/income-computation" }));
      if (r.changedSince) findings.push({ key: "it-changed", severity: "HIGH", title: `The finalised computation for ${r.taxYear} no longer matches the books`, detail: `The first line was ${r.changedSince.then} when finalised and is ${r.changedSince.now} now.`, link: "/tax/income-computation", proposals: [{ kind: "FOLLOW_UP_TASK", title: `Review the income tax computation for ${r.taxYear}: the books changed after it was finalised`, target: `it-changed:${r.taxYear}`, role: "ACCOUNTANT", link: "/tax/income-computation" }] });
      if (new D(r.payable).gt(0)) findings.push({ key: "it-payable", severity: r.yearEnded ? "HIGH" : "MEDIUM", title: `Income tax of ${r.currency} ${r.payable} is still payable for ${r.taxYear}`, detail: `Tax ${r.tax.total} less credits ${r.credits.total} (TDS ${r.credits.tds}, advance tax ${r.credits.advanceTax}).`, amount: r.payable, link: "/tax/income-computation", proposals: [{ kind: "HUMAN_ACTION", title: `Pay the income tax balance of ${r.currency} ${r.payable} for ${r.taxYear}`, target: `it-payable:${r.taxYear}`, permission: "accounts.manage", link: "/tax/income-computation", amount: r.payable }] });
      return {
        summary: `Tax year ${r.taxYear} (${r.status === "FINAL" ? "finalised" : "draft"}): total income ${r.totalIncome}, tax ${r.tax.total}, ${new D(r.payable).gt(0) ? `payable ${r.payable}` : `refund ${r.refund}`}.`,
        findings: sortFindings(findings),
        figures: [
          { label: `Total income (${r.currency})`, value: r.totalIncome },
          { label: `Tax (${r.currency})`, value: r.tax.total },
          { label: `Credits (${r.currency})`, value: r.credits.total },
          { label: `Payable (${r.currency})`, value: r.payable },
        ],
        sources: [`Income tax computation for ${r.taxYear} (TAX-019/020)`],
        skipped: [],
      };
    });
  }

  private tds(org: OrgContext): Promise<AgentReport> {
    const today = todayIst();
    const [y, m] = today.split("-").map(Number) as [number, number];
    const from = `${m >= 4 ? y : y - 1}-04-01`;
    return orSkip(["TDS register"], async () => {
      const r = await this.withholding.register(org, "TDS", from, today);
      const findings: AgentFinding[] = [];
      for (const d of r.rows) {
        if (d.status !== "POSTED") continue;
        const link = docPath(d.kind, d.documentId) ?? "/tax/tds-tcs";
        if (d.overdue) findings.push({ key: `tds-overdue:${d.documentId}`, severity: "HIGH", title: `TDS of ${org.functionalCurrency} ${d.amount} on ${d.number ?? "a bill"} (${d.contact.name}) was due for deposit on ${d.dueDate}`, detail: `Section ${d.section.code}, ${d.rate}% of ${d.base}. Interest runs from the due date.`, amount: d.amount, link, proposals: [{ kind: "HUMAN_ACTION", title: `Deposit the TDS on ${d.number ?? "the bill"} for ${d.contact.name}`, target: `tds-deposit:${d.documentId}`, permission: "accounts.manage", link: "/tax/tds-tcs", amount: d.amount }] });
        if (!d.pan && new D(d.amount).gt(0)) findings.push({ key: `tds-pan:${d.documentId}`, severity: "MEDIUM", title: `${d.contact.name} has no PAN on ${d.number ?? "a bill"}`, detail: "Without a PAN the higher rate may apply and the return cannot name the deductee.", link, proposals: [{ kind: "FOLLOW_UP_TASK", title: `Get the PAN of ${d.contact.name}`, target: `pan:${d.contact.id}`, role: "ACCOUNTANT", link: `/purchases/vendors/${d.contact.id}` }] });
      }
      if (r.ledger && !r.ledger.agrees) findings.push({ key: "tds-ledger", severity: "HIGH", title: `The TDS payable account shows ${r.ledger.balance}, the register ${r.ledger.expected}`, detail: `On ${r.ledger.asOf}.`, amount: new D(r.ledger.balance).minus(r.ledger.expected).abs().toFixed(), link: "/tax/tds-tcs", proposals: [{ kind: "FOLLOW_UP_TASK", title: "Find why the TDS payable account differs from the register", target: `tds-ledger:${r.ledger.asOf}`, role: "ACCOUNTANT", link: "/tax/tds-tcs" }] });
      return {
        summary: findings.length ? `${plural(findings.length, "TDS issue")} this year: ${org.functionalCurrency} ${r.totals.overdue} overdue for deposit.` : `TDS this year is deposited on time and every deductee has a PAN.`,
        findings: sortFindings(findings),
        figures: [
          { label: `Withheld (${org.functionalCurrency})`, value: r.totals.withheld },
          { label: `Deposited (${org.functionalCurrency})`, value: r.totals.deposited },
          { label: `Pending (${org.functionalCurrency})`, value: r.totals.pending },
          { label: `Overdue (${org.functionalCurrency})`, value: r.totals.overdue },
        ],
        sources: [`TDS register ${from} to ${today}`],
        skipped: [],
      };
    });
  }

  private globalTax(org: OrgContext): Promise<AgentReport> {
    return orSkip(["Cross-border report"], async () => {
      const r = await this.crossBorder.report(org, {});
      const findings: AgentFinding[] = r.checks.map((c) => {
        const link = docPath(c.documentKind, c.documentId) ?? "/tax/cross-border";
        return { key: `xb:${c.kind}:${c.documentId}`, severity: "MEDIUM" as const, title: `${c.number ?? "A document"}: ${c.label}`, detail: c.message, link, proposals: [{ kind: "FOLLOW_UP_TASK" as const, title: `Check the tax on ${c.number ?? "a document"}: ${c.label}`.slice(0, 280), target: `xb:${c.kind}:${c.documentId}`, role: "ACCOUNTANT" as const, link }] };
      });
      if (r.contactsWithoutCountry > 0) findings.push({ key: "xb:no-country", severity: "LOW", title: `${plural(r.contactsWithoutCountry, "contact")} have no country`, detail: "Without a country, cross-border sales and purchases cannot be told apart from home ones.", link: "/tax/cross-border", proposals: [{ kind: "FOLLOW_UP_TASK", title: `Add the country to ${plural(r.contactsWithoutCountry, "contact")}`, target: "xb:no-country", role: "ACCOUNTANT", link: "/tax/cross-border" }] });
      return {
        summary: `${plural(r.documents, "document")} from ${r.from} to ${r.to}: ${r.byCountry.length} other ${r.byCountry.length === 1 ? "country" : "countries"}, ${plural(r.checks.length, "document")} to check.`,
        findings: sortFindings(findings),
        figures: [
          { label: "Documents", value: String(r.documents) },
          { label: "Other countries", value: String(r.byCountry.length) },
          { label: "To check", value: String(r.checks.length) },
          { label: "Contacts without a country", value: String(r.contactsWithoutCountry) },
        ],
        sources: [`Cross-border report ${r.from} to ${r.to} (TAX-038)`],
        skipped: [],
      };
    });
  }

  private compliance(org: OrgContext): Promise<AgentReport> {
    return orSkip(["Compliance deadline predictions"], async () => {
      const r = await this.deadlines.predict(org);
      const findings: AgentFinding[] = r.items.map((d) => ({
        key: `deadline:${d.key}`,
        severity: level(d.risk),
        title: `${d.name} for ${d.periodLabel} is due ${d.dueDate} (${d.daysLeft < 0 ? `${-d.daysLeft} days late` : `${d.daysLeft} days left`})`,
        detail: joined(d.reasons.map((x) => `${x}.`)),
        link: "/tax/compliance-predictions",
        proposals: d.risk === "LOW" ? [] : [{ kind: "FOLLOW_UP_TASK" as const, title: `Prepare ${d.name} for ${d.periodLabel} before ${d.dueDate}`, target: `deadline:${d.key}`, role: "ACCOUNTANT" as const, link: "/tax/compliance" }],
      }));
      return {
        summary: r.items.length ? `${plural(r.items.length, "deadline")} in the next ${r.days} days: ${r.summary.high} at high risk of being missed.` : `No deadlines in the next ${r.days} days${r.configured ? "" : ": the compliance calendar is not set up"}.`,
        findings: sortFindings(findings),
        figures: [
          { label: "Deadlines", value: String(r.items.length) },
          { label: "High risk", value: String(r.summary.high) },
          { label: "Medium risk", value: String(r.summary.medium) },
          { label: "Past deadlines learnt from", value: String(r.history) },
        ],
        sources: [`Compliance deadline predictions to ${r.to} (TAX-047)`],
        skipped: r.configured ? [] : ["The compliance calendar is not set up"],
      };
    });
  }

  private taxAuditAgent(org: OrgContext): Promise<AgentReport> {
    return orSkip(["Tax audit preparation"], async () => {
      const r = await this.taxAudit.get(org);
      const findings: AgentFinding[] = r.checks
        .filter((c) => c.status === "MISSING" || c.status === "ATTENTION")
        .map((c) => ({
          key: `prep:${c.key}`,
          severity: c.status === "MISSING" ? ("HIGH" as const) : ("MEDIUM" as const),
          title: `${c.reference ? `${c.reference}: ` : ""}${c.title}`,
          detail: joined([c.detail, c.items.length ? `For example ${c.items.slice(0, 3).join("; ")}.` : null, c.note ? `Note: ${c.note}` : null]),
          link: "/tax/audit-preparation",
          proposals: c.status === "MISSING" ? [{ kind: "FOLLOW_UP_TASK" as const, title: `Tax audit ${r.taxYear}: ${c.title}`.slice(0, 280), target: `prep:${r.taxYear}:${c.key}`, role: "ACCOUNTANT" as const, link: "/tax/audit-preparation" }] : [],
        }));
      return {
        summary: `Tax year ${r.taxYear} is ${r.status === "READY" ? "marked ready" : "not ready"} for the tax audit: ${plural(r.blockers.length, "blocker")}.`,
        findings: sortFindings(findings),
        figures: [
          { label: "Checks", value: String(r.checks.length) },
          { label: "Missing", value: String(r.checks.filter((c) => c.status === "MISSING").length) },
          { label: "Need attention", value: String(r.checks.filter((c) => c.status === "ATTENTION").length) },
          { label: "Blockers", value: String(r.blockers.length) },
        ],
        sources: [`Tax audit preparation for ${r.taxYear} (TAX-051)`],
        skipped: [],
      };
    });
  }

  private async virtualCfo(org: OrgContext): Promise<AgentReport> {
    const a: CfoAssessment = await this.cfo.assessment(org);
    const findings = a.findings.map((f) => fromCfo(f, "/cfo")).filter((f): f is AgentFinding => !!f);
    // Recommendations not already carried by a finding's own actions.
    const carried = new Set(findings.flatMap((f) => (f.proposals ?? []).map((p) => p.title)));
    for (const [i, r] of a.recommendations.entries()) {
      if (carried.has(r.text) || findings.length >= 40) continue;
      findings.push({
        key: `cfo-recommendation:${i}`,
        severity: r.priority === "HIGH" ? "HIGH" : "MEDIUM",
        title: r.text,
        detail: r.why,
        link: r.path ?? "/cfo",
        proposals: [{ kind: "FOLLOW_UP_TASK", title: (r.approval ? `${r.text} (${r.approval})` : r.text).slice(0, 280), target: `cfo-recommendation:${a.lastMonth}:${r.area}:${i}`, role: "ADMIN", link: r.path ?? "/cfo" }],
      });
    }
    return {
      summary: `${a.headline} Health ${a.health.score}/100 (${a.health.grade.toLowerCase()}).`,
      findings: sortFindings(findings),
      figures: [{ label: "Health score", value: `${a.health.score}/100` }, ...a.health.components.map((c) => ({ label: c.label, value: `${c.points}/${c.max}` }))],
      sources: [`Virtual CFO assessment to ${a.lastMonth}`],
      skipped: [],
    };
  }

  /** An agent that reads some areas of the CFO assessment, and optionally one CFO question. */
  private async cfoAgent(org: OrgContext, areas: string[], question: Parameters<CfoService["ask"]>[1] | null): Promise<AgentReport> {
    const a: CfoAssessment = await this.cfo.assessment(org);
    const picked = a.findings.filter((f) => areas.includes(f.area) || areas.includes(f.key));
    let answer: (CfoFinding & { question: string }) | null = null;
    const skipped: string[] = [];
    if (question) {
      try {
        answer = await this.cfo.ask(org, question);
      } catch (e) {
        if (e instanceof DomainError) skipped.push(e.message);
        else if (e instanceof Error && /needed|No months/.test(e.message)) skipped.push(`Not enough history yet: ${e.message.toLowerCase()}`);
        else throw e;
      }
    }
    const all = [...(answer ? [answer] : []), ...picked];
    const findings = all.map((f) => fromCfo(f, "/cfo")).filter((f): f is AgentFinding => !!f);
    const lead = answer ?? picked[0];
    return {
      summary: joined([lead?.summary ?? "No figures for this area yet.", ...picked.filter((f) => f !== lead).slice(0, 2).map((f) => f.summary)]),
      findings: sortFindings(findings),
      figures: all.flatMap((f) => f.figures).slice(0, 8).map((f) => ({ label: f.label, value: cfoValue(f, a.currency) })),
      sources: [question && answer ? `Virtual CFO: ${answer.question}` : `Virtual CFO assessment to ${a.lastMonth}`],
      skipped,
    };
  }

  private async budgetPlanning(org: OrgContext): Promise<AgentReport> {
    const [a, now] = await Promise.all([this.cfo.assessment(org) as Promise<CfoAssessment>, this.budgets.overview(org.id)]);
    const findings = a.findings.filter((f) => f.area === "PLANNING").map((f) => fromCfo(f, "/planning/budgets")).filter((f): f is AgentFinding => !!f);
    const approved = (fy: number, list: { fiscalYear: number; status: string }[]) => list.some((b) => b.fiscalYear === fy && b.status === "APPROVED");
    const fy = now.currentFiscalYear;
    if (!approved(fy, now.budgets)) {
      findings.push({ key: `budget:${fy}`, severity: "MEDIUM", title: `There is no approved budget for FY${fy}`, detail: now.budgets.length ? `FY${fy} has ${plural(now.budgets.length, "budget")} in progress, none approved.` : `Nothing to measure results against for ${now.from} to ${now.to}.`, link: "/planning/budgets", proposals: [{ kind: "FOLLOW_UP_TASK", title: `Prepare and approve the FY${fy} budget`, target: `budget:${fy}`, role: "ADMIN", link: "/planning/budgets" }] });
    }
    const daysLeft = Math.round((Date.parse(`${now.to}T00:00:00Z`) - Date.parse(`${todayIst()}T00:00:00Z`)) / 86_400_000);
    if (daysLeft <= 60) {
      const next = await this.budgets.overview(org.id, fy + 1);
      if (!approved(fy + 1, next.budgets)) findings.push({ key: `budget:${fy + 1}`, severity: "LOW", title: `FY${fy + 1} starts in ${plural(daysLeft + 1, "day")} without an approved budget`, detail: `FY${fy + 1} runs ${next.from} to ${next.to}.`, link: "/planning/budgets", proposals: [{ kind: "FOLLOW_UP_TASK", title: `Prepare the FY${fy + 1} budget`, target: `budget:${fy + 1}`, role: "ADMIN", link: "/planning/budgets" }] });
    }
    const current = now.budgets.find((b) => b.status === "APPROVED") ?? now.budgets[0];
    return {
      summary: current ? `FY${fy}: ${current.status === "APPROVED" ? "approved" : "draft"} budget for revenue ${now.currency} ${current.revenue}, expenses ${current.expenses}.` : `FY${fy} has no budget.`,
      findings: sortFindings(findings),
      figures: [
        { label: "Fiscal year", value: `FY${fy}` },
        { label: "Budgets this year", value: String(now.budgets.length) },
        { label: `Budgeted net income (${now.currency})`, value: current?.netIncome ?? "None" },
      ],
      sources: [`Budgets for FY${fy}`, `Virtual CFO planning check to ${a.lastMonth}`],
      skipped: [],
    };
  }

  private digitalTwin(org: OrgContext): Promise<AgentReport> {
    return orSkip(["Digital twin projection"], async () => {
      const r = await this.twin.baseline(org.id, { baselineMonths: 6, horizonMonths: 12 });
      const p = r.projection;
      const actualFrom = r.actualMonths[0]?.month ?? null;
      const actualTo = r.actualMonths[r.actualMonths.length - 1]?.month ?? null;
      const findings: AgentFinding[] = r.risks.map((x) => ({
        key: `twin:${x.code}`,
        severity: level(x.level),
        title: x.message,
        detail: `Projected from ${actualFrom ?? "the last six months"} to ${actualTo ?? "last month"}, 12 months ahead, with no changes.`,
        link: "/planning/twin",
        proposals: x.level === "HIGH" ? [{ kind: "FOLLOW_UP_TASK" as const, title: `Plan a response to: ${x.message}`.slice(0, 280), target: `twin:${x.code}:${actualTo}`, role: "ADMIN" as const, link: "/planning/twin" }] : [],
      }));
      return {
        summary: `If the last six months carry on, net profit over the next 12 months is ${r.currency} ${p.totals.netProfit} and cash ends at ${p.closingCash}, lowest ${p.minimumCash.amount} in ${p.minimumCash.month}.`,
        findings: sortFindings(findings),
        figures: [
          { label: `Net profit, 12 months (${r.currency})`, value: p.totals.netProfit },
          { label: "Net margin", value: p.totals.netMarginPercent === null ? "Not known" : `${p.totals.netMarginPercent}%` },
          { label: `Closing cash (${r.currency})`, value: p.closingCash },
          { label: `Lowest cash (${r.currency})`, value: `${p.minimumCash.amount} in ${p.minimumCash.month}` },
        ],
        sources: ["Digital twin baseline, 6 months to 12 months ahead"],
        skipped: r.missing.map((m) => m.question),
      };
    });
  }

  private async customerProfitability(org: OrgContext): Promise<AgentReport> {
    const a = await this.cfo.ask(org, "CLIENT_PROFITABILITY");
    const cur = org.functionalCurrency;
    const findings: AgentFinding[] = [];
    for (const row of a.table?.rows ?? []) {
      const name = String(row.client);
      const late = typeof row.late === "number" ? row.late : null;
      const share = row.share === null ? null : new D(String(row.share));
      const change = row.change === null ? null : new D(String(row.change));
      const overdue = new D(String(row.overdue ?? "0"));
      if (share && share.gte(40)) findings.push({ key: `client-share:${name}`, severity: "MEDIUM", title: `${name} brings ${share.toFixed()}% of revenue`, detail: "Losing one customer this large would hurt: worth spreading the revenue or securing a longer agreement.", amount: String(row.revenue), link: "/cfo" });
      if (late !== null && late > 30) findings.push({ key: `client-late:${name}`, severity: overdue.gt(0) ? "HIGH" : "MEDIUM", title: `${name} pays ${late} days late on average`, detail: joined([`Revenue ${cur} ${row.revenue} over 12 months.`, overdue.gt(0) ? `${cur} ${overdue.toFixed()} is overdue now.` : null]), amount: overdue.gt(0) ? overdue.toFixed() : null, link: "/sales/collections", proposals: [{ kind: "FOLLOW_UP_TASK", title: `Review payment terms with ${name}`, target: `client-terms:${name}`, role: "ACCOUNTANT", link: "/sales/collections" }] });
      if (change && change.lte(-25)) findings.push({ key: `client-drop:${name}`, severity: "MEDIUM", title: `Revenue from ${name} fell ${change.abs().toFixed()}% on the year before`, detail: `${cur} ${row.revenue} over the last 12 months.`, amount: String(row.revenue), link: "/cfo", proposals: [{ kind: "FOLLOW_UP_TASK", title: `Find out why ${name} is buying less`, target: `client-drop:${name}`, role: "ADMIN", link: "/cfo" }] });
    }
    return {
      summary: a.summary,
      findings: sortFindings(findings),
      figures: a.figures.map((f) => ({ label: f.label, value: cfoValue(f, cur) })),
      sources: [`Virtual CFO: ${a.question}`],
      skipped: [],
    };
  }

  private async projectProfitability(org: OrgContext): Promise<AgentReport> {
    const a = await this.cfo.ask(org, "PROJECT_LOSSES");
    const cur = org.functionalCurrency;
    const link = a.actions[0]?.path ?? a.sources[0]?.path ?? "/reports/profit-by-dimension";
    const findings: AgentFinding[] = (a.table?.rows ?? [])
      .filter((r) => new D(String(r.net)).lt(0))
      .map((r) => {
        const margin = r.margin === null ? null : new D(String(r.margin));
        return {
          key: `project:${r.project}`,
          severity: margin !== null && margin.lt(-20) ? ("HIGH" as const) : ("MEDIUM" as const),
          title: `${r.project} lost ${cur} ${new D(String(r.net)).abs().toFixed()}`,
          detail: joined([`Revenue ${r.revenue}, expenses ${r.expenses} over ${a.period.label}.`, margin !== null ? `Margin ${margin.toFixed()}%.` : null]),
          amount: new D(String(r.net)).abs().toFixed(),
          link,
          proposals: [{ kind: "FOLLOW_UP_TASK" as const, title: `Review pricing and costs on ${r.project}`, target: `project:${r.project}:${a.period.to}`, role: "ADMIN" as const, link }],
        };
      });
    return {
      summary: a.summary,
      findings: sortFindings(findings),
      figures: a.figures.map((f) => ({ label: f.label, value: cfoValue(f, cur) })),
      sources: [`Virtual CFO: ${a.question}`],
      skipped: [],
    };
  }

  private async vendorManagement(org: OrgContext): Promise<AgentReport> {
    const [risk, perf] = await Promise.all([this.vendorRisk.list(org.id), this.vendorPerf.list(org, {})]);
    const findings: AgentFinding[] = [];
    for (const v of risk.vendors) {
      const link = "/purchases/vendor-risk";
      if (v.lastReview?.decision === "STOP" && new D(v.owed).gt(0)) findings.push({ key: `vendor-stopped:${v.id}`, severity: "HIGH", title: `${v.name} was stopped but is still owed ${risk.currency} ${v.owed}`, detail: `Stopped on ${v.lastReview.reviewedOn}: ${v.lastReview.note}`.slice(0, 600), amount: v.owed, link, proposals: [{ kind: "HUMAN_ACTION", title: `Decide whether to pay ${v.name}, which was stopped`, target: `vendor-stopped:${v.id}`, permission: "purchases.manage", link, amount: v.owed }] });
      else if ((v.level === "HIGH" || v.level === "MEDIUM") && v.need) {
        const why = v.need === "NEVER_REVIEWED" ? "has never been reviewed" : v.need === "NEW_RISK" ? `has new risk signs (${v.newFactors.join(", ")})` : "is due for its review";
        findings.push({ key: `vendor-risk:${v.id}`, severity: level(v.level), title: `${v.name} is ${v.level.toLowerCase()} risk and ${why}`, detail: joined(v.factors.slice(0, 3).map((f) => `${f.title}: ${f.detail}`)), amount: v.owed, link, proposals: [{ kind: "FOLLOW_UP_TASK", title: `Review the risk of ${v.name}`, target: `vendor-review:${v.id}:${v.need}`, role: "ACCOUNTANT", link }] });
      }
    }
    for (const v of perf.vendors) {
      if (v.grade !== "D") continue;
      const link = `/purchases/vendor-performance`;
      findings.push({ key: `vendor-grade:${v.contact.id}`, severity: "MEDIUM", title: `${v.contact.name} scores ${v.score ?? "?"} (grade D)`, detail: joined([v.onTimePercent !== null ? `${v.onTimePercent}% on time, ${v.late} late.` : null, v.rejectedPercent !== null ? `${v.rejectedPercent}% rejected.` : null, new D(v.overcharge).gt(0) ? `Overcharged ${perf.currency} ${v.overcharge}.` : null]), amount: v.spend, link, proposals: [{ kind: "FOLLOW_UP_TASK", title: `Talk to ${v.contact.name} about their performance or find another supplier`, target: `vendor-grade:${v.contact.id}:${perf.to}`, role: "ACCOUNTANT", link }] });
    }
    return {
      summary: `${plural(risk.totals.vendors, "vendor")}: ${risk.totals.high} high risk, ${risk.totals.needsReview} needing review, ${perf.counts.D} graded D for ${perf.from} to ${perf.to}.`,
      findings: sortFindings(findings),
      figures: [
        { label: "Vendors", value: String(risk.totals.vendors) },
        { label: "High risk", value: String(risk.totals.high) },
        { label: "Need review", value: String(risk.totals.needsReview) },
        { label: "Grade D", value: String(perf.counts.D) },
      ],
      sources: ["Vendor risk (AP-022) and vendor performance (AP-021)"],
      skipped: [],
    };
  }

  private async procurement(org: OrgContext): Promise<AgentReport> {
    const [sv, bud] = await Promise.all([this.procurementInsights.savings(org), this.procurementBudget.overview(org)]);
    const findings: AgentFinding[] = [];
    for (const a of bud.accounts) {
      if (a.state !== "OVER" && a.state !== "NEAR") continue;
      findings.push({ key: `commit:${a.accountId}`, severity: a.state === "OVER" ? "HIGH" : "MEDIUM", title: `${a.account.code} ${a.account.name} is ${a.state === "OVER" ? "over" : "near"} its budget: ${a.usedPercent ?? "?"}% used`, detail: `Budget ${bud.currency} ${a.budget}; spent ${a.actual}, ordered ${a.ordered}, requisitioned ${a.requisitioned}.`, amount: a.committed, link: "/purchases/commitments", proposals: a.state === "OVER" ? [{ kind: "FOLLOW_UP_TASK", title: `Hold new orders on ${a.account.code} ${a.account.name} or agree more budget`, target: `commit:${a.accountId}:${bud.fiscalYear}`, role: "ADMIN", link: "/purchases/commitments" }] : [] });
    }
    for (const x of sv.savings.slice(0, 10)) {
      findings.push({ key: `saving:${x.key}`, severity: new D(x.saving).gte(new D(x.spend).times("0.1")) ? "MEDIUM" : "LOW", title: `${x.description}: ${sv.currency} ${x.saving} cheaper from ${x.bestVendor}`, detail: `Bought ${plural(x.purchases, "time")} for ${x.spend}; best price ${x.bestUnitPrice} a unit.`, amount: x.saving, link: "/purchases/savings", proposals: [{ kind: "FOLLOW_UP_TASK", title: `Buy ${x.description} from ${x.bestVendor} next time or ask the others to match`, target: `saving:${x.key}`, role: "ACCOUNTANT", link: "/purchases/savings" }] });
    }
    for (const x of sv.repeats.filter((r) => r.repeat?.overdue).slice(0, 10)) {
      findings.push({ key: `repeat:${x.key}`, severity: "LOW", title: `${x.description} is usually bought by now (expected ${x.repeat!.nextExpected})`, detail: `About every ${x.repeat!.everyDays} days, usually ${x.repeat!.typicalQuantity}.`, link: "/purchases/savings", proposals: [{ kind: "FOLLOW_UP_TASK", title: `Check whether ${x.description} needs ordering`, target: `repeat:${x.key}:${x.repeat!.nextExpected}`, role: "ACCOUNTANT", link: "/purchases/requisitions" }] });
    }
    return {
      summary: `Possible saving ${sv.currency} ${sv.summary.saving} on ${plural(sv.summary.itemsWithSaving, "item")}; ${bud.totals.over} accounts over budget and ${bud.totals.near} near it with ${bud.totals.committed} committed.`,
      findings: sortFindings(findings),
      figures: [
        { label: `Possible saving (${sv.currency})`, value: sv.summary.saving },
        { label: `Committed (${bud.currency})`, value: bud.totals.committed },
        { label: "Accounts over budget", value: String(bud.totals.over) },
        { label: "Repeat purchases due", value: String(sv.summary.dueSoon) },
      ],
      sources: ["Procurement savings (PROC) and purchase commitments against budget"],
      skipped: bud.budget ? [] : [`No approved budget for FY${bud.fiscalYear}, so commitments are not checked against one`],
    };
  }

  private async payrollAgent(org: OrgContext): Promise<AgentReport> {
    const r = await this.payroll.report(org, {});
    const findings: AgentFinding[] = [];
    for (const m of r.byMonth.filter((x) => x.flagged)) findings.push({ key: `payroll-month:${m.period}`, severity: "MEDIUM", title: `Gross pay for ${m.period} changed ${m.grossChange ?? "?"}% on the month before`, detail: `${plural(m.employees, "employee")}, gross ${r.currency} ${m.gross}, net ${m.net}.`, amount: m.gross, link: "/reports/payroll", proposals: [{ kind: "FOLLOW_UP_TASK", title: `Check why gross pay changed in ${m.period}`, target: `payroll-month:${m.period}`, role: "ACCOUNTANT", link: "/reports/payroll" }] });
    for (const d of r.draftRuns) findings.push({ key: `payroll-draft:${d.id}`, severity: "LOW", title: `Pay run ${d.number} for ${d.period} is still a draft`, detail: "A draft run is not posted to the books and its payslips are not final.", link: `/payroll/runs/${d.id}`, proposals: [{ kind: "HUMAN_ACTION", title: `Finish or delete draft pay run ${d.number}`, target: `payroll-draft:${d.id}`, permission: "payroll.manage", link: `/payroll/runs/${d.id}` }] });
    return {
      summary: r.runs ? `${plural(r.runs, "pay run")} from ${r.from} to ${r.to}: ${plural(r.totals.employees, "employee")}, gross ${r.currency} ${r.totals.gross}, employer cost ${r.totals.employerCost}.` : `No posted pay runs from ${r.from} to ${r.to}.`,
      findings: sortFindings(findings),
      figures: [
        { label: "Employees", value: String(r.totals.employees) },
        { label: `Gross (${r.currency})`, value: r.totals.gross },
        { label: `Net (${r.currency})`, value: r.totals.net },
        { label: `Employer cost (${r.currency})`, value: r.totals.employerCost },
      ],
      sources: [`Payroll report ${r.from} to ${r.to} (RPT-010)`],
      skipped: [],
    };
  }

  private async contractIntelligence(org: OrgContext): Promise<AgentReport> {
    const r = await this.vendorContracts.renewals(org);
    const findings: AgentFinding[] = r.items
      .filter((c) => c.renewal.state === "DUE" || c.renewal.state === "LAPSED")
      .map((c) => {
        const link = `/purchases/vendor-contracts/${c.id}`;
        const lapsed = c.renewal.state === "LAPSED";
        return {
          key: `contract:${c.id}`,
          severity: lapsed ? ("HIGH" as const) : c.renewal.daysLeft <= 14 ? ("MEDIUM" as const) : ("LOW" as const),
          title: lapsed ? `${c.reference} ${c.title} with ${c.vendor.name} ended on ${c.endDate} and was not renewed` : `${c.reference} ${c.title} with ${c.vendor.name} ends on ${c.endDate} (${plural(c.renewal.daysLeft, "day")} left)`,
          detail: joined([`${plural(c.prices, "agreed price")}.`, c.spendCap ? `Spend cap ${c.spendCap}.` : null, lapsed ? "Bills after the end date are no longer covered by the agreed prices." : null]),
          link,
          proposals: [{ kind: "FOLLOW_UP_TASK" as const, title: `Renew or end ${c.reference} with ${c.vendor.name}`, target: `contract-renewal:${c.id}:${c.endDate}`, role: "ACCOUNTANT" as const, link }],
        };
      });
    return {
      summary: `${plural(r.summary.due, "vendor contract")} due for renewal in the next ${r.windowDays} days and ${r.summary.lapsed} lapsed.`,
      findings: sortFindings(findings),
      figures: [
        { label: "Due for renewal", value: String(r.summary.due) },
        { label: "Lapsed", value: String(r.summary.lapsed) },
        { label: "Decided", value: String(r.summary.decided) },
      ],
      sources: [`Vendor contract renewals on ${r.asOf}`],
      skipped: [],
    };
  }

  private async internalAudit(org: OrgContext, user: AuthUser): Promise<AgentReport> {
    const r = await this.auditFindings.list(org, user, {});
    const findings: AgentFinding[] = r.findings
      .filter((f) => f.status !== "CLOSED" && (f.overdue || f.status === "READY_FOR_REVIEW" || f.severity === "HIGH"))
      .map((f) => {
        const link = `/audit-findings/${f.id}`;
        const what = f.overdue ? `was due to be fixed on ${f.dueDate}` : f.status === "READY_FOR_REVIEW" ? "is ready for review" : "is open";
        return {
          key: `audit-finding:${f.id}`,
          severity: f.overdue || f.severity === "HIGH" ? ("HIGH" as const) : level(f.severity),
          title: `${f.reference} ${f.title} ${what}`,
          detail: joined([`Owner ${f.owner.name}.`, f.plan ? `Plan: ${f.plan}` : null]),
          link,
          proposals: f.overdue ? [{ kind: "FOLLOW_UP_TASK" as const, title: `Chase ${f.owner.name} on audit finding ${f.reference}`, target: `audit-finding:${f.id}:${f.dueDate}`, role: "ADMIN" as const, link }] : [],
        };
      });
    return {
      summary: `${plural(r.summary.open, "audit finding")} open: ${r.summary.overdue} overdue, ${r.summary.high} high, ${r.summary.readyForReview} ready for review.`,
      findings: sortFindings(findings),
      figures: [
        { label: "Open", value: String(r.summary.open) },
        { label: "Overdue", value: String(r.summary.overdue) },
        { label: "High", value: String(r.summary.high) },
        { label: "Ready for review", value: String(r.summary.readyForReview) },
      ],
      sources: ["Audit findings (AUDIT-011/012)"],
      skipped: [],
    };
  }

  private async financialControls(org: OrgContext, user: AuthUser): Promise<AgentReport> {
    const [c, s] = await Promise.all([this.controls.list(org, user), this.sod.overview(org, user, {})]);
    const findings: AgentFinding[] = [];
    for (const x of c.controls) {
      if (x.status !== "FAILED" && x.status !== "OVERDUE") continue;
      const link = `/controls/${x.id}`;
      findings.push({ key: `control:${x.id}`, severity: x.status === "FAILED" ? "HIGH" : "MEDIUM", title: x.status === "FAILED" ? `Control failed: ${x.title}` : `Control test overdue: ${x.title}`, detail: joined([x.objective, x.lastTest?.evidence?.summary, x.lastTest?.evidence?.exceptions.slice(0, 3).join("; ")]), link, proposals: [{ kind: "FOLLOW_UP_TASK", title: x.status === "FAILED" ? `Fix the failed control: ${x.title}` : `Test the control: ${x.title}`, target: `control:${x.id}:${x.lastTest?.periodKey ?? "none"}:${x.status}`, role: "ADMIN", link }] });
    }
    for (const f of s.findings) {
      if (f.review) continue;
      findings.push({ key: `sod:${f.key}`, severity: f.rule === "BANK_DETAILS_CHANGED_THEN_PAID" ? "HIGH" : "MEDIUM", title: `${f.ruleTitle}: ${f.subject.label}`, detail: joined([f.detail, `People: ${f.people.map((p) => p.name).join(", ")}.`]), amount: f.amount, link: "/segregation-of-duties", proposals: [{ kind: "HUMAN_ACTION", title: `Review ${f.subject.label}: ${f.ruleTitle.toLowerCase()}`.slice(0, 280), target: `sod:${f.key}`, permission: "approvals.decide", link: "/segregation-of-duties" }] });
    }
    return {
      summary: `${c.summary.failed} controls failed and ${c.summary.overdue} overdue for testing; ${plural(s.findings.filter((f) => !f.review).length, "separation of duties exception")} not reviewed from ${s.from} to ${s.to}.`,
      findings: sortFindings(findings),
      figures: [
        { label: "Controls passed", value: String(c.summary.passed) },
        { label: "Controls failed", value: String(c.summary.failed) },
        { label: "Tests overdue", value: String(c.summary.overdue) },
        { label: "Duties exceptions", value: String(s.findings.filter((f) => !f.review).length) },
      ],
      sources: ["Internal controls register (AUDIT-008/013)", "Segregation of duties (AUDIT-014)"],
      skipped: [],
    };
  }

  private async regulatoryIntelligence(org: OrgContext): Promise<AgentReport> {
    const r = await this.regulatory.overview(org);
    const findings: AgentFinding[] = [];
    for (const c of r.changes.filter((x) => x.status === "TO_REVIEW")) {
      findings.push({ key: `reg:${c.key}`, severity: c.inDays <= 30 ? "HIGH" : c.inDays <= 90 ? "MEDIUM" : "LOW", title: `${c.title} (${c.country}) takes effect ${c.effectiveOn}`, detail: joined([c.impact, `In Talk2Tax: ${c.inTalk2Tax}`, `Source: ${c.source}.`]), link: "/tax/regulatory-changes", proposals: [{ kind: "FOLLOW_UP_TASK", title: `Review the change: ${c.title}`.slice(0, 280), target: `reg:${c.key}`, role: "ACCOUNTANT", link: "/tax/regulatory-changes" }] });
    }
    for (const x of r.rules.filter((y) => y.stale)) {
      findings.push({ key: `reg-stale:${x.key}`, severity: "LOW", title: `${x.title} was last checked ${x.daysSinceCheck} days ago`, detail: `Rules are rechecked against official sources every ${r.staleAfterDays} days.`, link: x.page ?? "/tax/regulatory-changes" });
    }
    return {
      summary: `${plural(r.summary.toReview, "regulatory change")} to review, ${r.summary.upcoming} upcoming, ${r.summary.staleRules} rule sets not rechecked lately and ${plural(r.summary.scheduledRateChanges, "scheduled rate change")}.`,
      findings: sortFindings(findings),
      figures: [
        { label: "To review", value: String(r.summary.toReview) },
        { label: "Upcoming", value: String(r.summary.upcoming) },
        { label: "Rule sets due a recheck", value: String(r.summary.staleRules) },
        { label: "Scheduled rate changes", value: String(r.summary.scheduledRateChanges) },
      ],
      sources: [`Regulatory changes for ${r.country} (TAX-046)`],
      skipped: [],
    };
  }

  private async securityMonitoring(org: OrgContext, user: AuthUser): Promise<AgentReport> {
    const [members, sec] = await Promise.all([this.organizations.listMembers(org.id), this.orgSecurity.get(org.id, user.id)]);
    const findings: AgentFinding[] = [];
    const powerful = members.filter((m) => (m.role === "OWNER" || m.role === "ADMIN") && !m.twoStepOn);
    for (const m of powerful) findings.push({ key: `two-step:${m.userId}`, severity: "HIGH", title: `${m.name} (${m.role.toLowerCase()}) signs in without two-step sign-in`, detail: "An owner or admin can change members, bank details and settings; a stolen password alone would be enough.", link: "/members", proposals: [{ kind: "FOLLOW_UP_TASK", title: `${m.name}: turn on two-step sign-in`, target: `two-step:${m.userId}`, role: "ADMIN", link: "/members" }] });
    if (!sec.requireTwoStep && members.length > 1) findings.push({ key: "two-step-rule", severity: "MEDIUM", title: "The organisation does not require two-step sign-in", detail: `${plural(sec.membersWithoutTwoStep, "member")} of ${members.length} sign in with a password only.`, link: "/members", proposals: [{ kind: "HUMAN_ACTION", title: "Require two-step sign-in for every member", target: "two-step-rule", permission: "org.manage", link: "/members" }] });
    const others = members.filter((m) => m.role !== "OWNER" && m.role !== "ADMIN" && !m.twoStepOn).length;
    if (others && sec.requireTwoStep) findings.push({ key: "two-step-others", severity: "LOW", title: `${plural(others, "member")} still need to set up two-step sign-in`, detail: "They will be asked to at their next sign-in.", link: "/members" });
    return {
      summary: `${plural(members.length, "member")}, ${sec.membersWithoutTwoStep} without two-step sign-in; two-step sign-in is ${sec.requireTwoStep ? "required" : "not required"}.`,
      findings: sortFindings(findings),
      figures: [
        { label: "Members", value: String(members.length) },
        { label: "Owners and admins", value: String(members.filter((m) => m.role === "OWNER" || m.role === "ADMIN").length) },
        { label: "Without two-step sign-in", value: String(sec.membersWithoutTwoStep) },
        { label: "Two-step required", value: sec.requireTwoStep ? "Yes" : "No" },
      ],
      sources: ["Members and two-step sign-in settings"],
      skipped: [],
    };
  }

  private async aiQuality(): Promise<AgentReport> {
    const r = await this.aiDecisions.performance(30);
    const findings: AgentFinding[] = [];
    for (const a of r.agents) {
      if (a.calls >= 5 && a.failureRate >= 10) findings.push({ key: `ai-fail:${a.agent}`, severity: a.failureRate >= 25 ? "HIGH" : "MEDIUM", title: `${a.name} failed ${a.failureRate}% of ${plural(a.calls, "call")}`, detail: (r.failures.filter((f) => f.agent === a.agent).slice(0, 2).map((f) => `${f.error} (${f.count} times, last ${f.lastAt.slice(0, 10)})`).join("; ") || "No error detail recorded.").slice(0, 600), link: "/ai-performance", proposals: [{ kind: "FOLLOW_UP_TASK", title: `Look into why ${a.name} keeps failing`, target: `ai-fail:${a.agent}:${r.to}`, role: "ADMIN", link: "/ai-performance" }] });
      if (a.cutShort > 0) findings.push({ key: `ai-cut:${a.agent}`, severity: "LOW", title: `${a.name} stopped at the length limit ${plural(a.cutShort, "time")}`, detail: "Those answers may be incomplete.", link: "/ai-performance" });
    }
    return {
      summary: r.totals.calls ? `${plural(r.totals.calls, "AI call")} from ${r.from} to ${r.to}: ${r.totals.failureRate}% failed, 95% answered within ${r.totals.p95Ms ?? "?"} ms.` : `No AI calls from ${r.from} to ${r.to}.`,
      findings: sortFindings(findings),
      figures: [
        { label: "Calls", value: String(r.totals.calls) },
        { label: "Failed", value: String(r.totals.failed) },
        { label: "Failure rate", value: `${r.totals.failureRate}%` },
        { label: "Cut short", value: String(r.totals.cutShort) },
      ],
      sources: [`AI performance ${r.from} to ${r.to} (PERF-020)`],
      skipped: [],
    };
  }

  private async executiveReporting(org: OrgContext): Promise<AgentReport> {
    const r = await this.stakeholder.list(org);
    const findings: AgentFinding[] = [];
    for (const p of r.suggested.filter((x) => x.ended)) {
      for (const audience of ["EXECUTIVE", "INVESTOR"] as const) {
        const rep = r.reports.find((x) => x.audience === audience && x.period === p.key);
        if (rep?.status === "FINAL") continue;
        const page = audience === "EXECUTIVE" ? "/reports/executive" : "/reports/investor";
        const who = audience === "EXECUTIVE" ? "executive" : "investor";
        findings.push({ key: `stakeholder:${audience}:${p.key}`, severity: audience === "EXECUTIVE" ? "MEDIUM" : "LOW", title: rep ? `The ${who} report for ${p.label} is still a draft` : `There is no ${who} report for ${p.label}`, detail: rep ? `Last changed by ${rep.updatedBy} on ${rep.updatedAt.slice(0, 10)}.` : "The period has ended; the figures are ready to write up.", link: page, proposals: [{ kind: "FOLLOW_UP_TASK", title: `${rep ? "Finalise" : "Write"} the ${who} report for ${p.label}`, target: `stakeholder:${audience}:${p.key}`, role: "ADMIN", link: page }] });
      }
    }
    const final = r.reports.filter((x) => x.status === "FINAL").length;
    return {
      summary: `${plural(r.reports.length, "stakeholder report")} on record, ${final} final; ${plural(findings.length, "report")} to write or finish for periods that have ended.`,
      findings: sortFindings(findings),
      figures: [
        { label: "Reports", value: String(r.reports.length) },
        { label: "Final", value: String(final) },
        { label: "Drafts", value: String(r.reports.length - final) },
      ],
      sources: ["Executive and investor reports (RPT-022/023)"],
      skipped: [],
    };
  }

  private async benchmarkingAgent(org: OrgContext): Promise<AgentReport> {
    const r = await this.benchmarking.overview(org);
    const label = (k: string) => r.methodology.definitions.find((d) => d.key === k)?.label ?? k;
    const findings: AgentFinding[] = (r.comparison ?? [])
      .filter((c) => c.position === "BOTTOM_QUARTER" || c.position === "BELOW_MEDIAN")
      .map((c) => ({
        key: `bench:${c.key}`,
        severity: c.position === "BOTTOM_QUARTER" ? ("MEDIUM" as const) : ("LOW" as const),
        title: `${label(c.key)} is ${c.position === "BOTTOM_QUARTER" ? "in the bottom quarter" : "below the median"} of ${c.group?.label ?? "peers"}`,
        detail: joined([`Yours: ${c.value ?? "not known"}.`, c.aggregate ? `Median ${c.aggregate.median}.` : null, c.note]),
        link: "/benchmarking",
      }));
    const skipped = r.participation ? [] : ["The organisation has not joined the benchmarking pool, so there are no peers to compare with"];
    return {
      summary: r.comparison ? `Compared with ${r.pool === "SYNTHETIC" ? "a sample pool" : "similar businesses"} for ${r.period.label}: ${plural(findings.length, "metric")} below the median.` : `Metrics for ${r.period.label} are worked out; ${skipped[0]?.toLowerCase() ?? "there are not enough peers to compare with yet"}.`,
      findings: sortFindings(findings),
      figures: r.metrics.slice(0, 6).map((m) => ({ label: label(m.key), value: m.value ?? "Not known" })),
      sources: [`Benchmarking for ${r.period.label}`],
      skipped,
    };
  }

  private async businessOpportunity(org: OrgContext): Promise<AgentReport> {
    const r = await this.opportunities.find(org, { winBackRatePercent: "25", crossSellRatePercent: "10", segmentGrowthPercent: "10", horizonMonths: 12 });
    const findings: AgentFinding[] = r.opportunities.map((o) => ({
      key: `opp:${o.key}`,
      severity: o.confidence === "HIGH" ? ("MEDIUM" as const) : ("LOW" as const),
      title: o.title,
      detail: joined([o.finding, `Over 12 months: revenue ${r.currency} ${o.effect.revenue}, net profit ${o.effect.netProfit}.`, `Confidence ${o.confidence.toLowerCase()}: ${o.confidenceReason}`]),
      amount: o.effect.netProfit,
      link: "/planning/opportunities",
      proposals: [{ kind: "FOLLOW_UP_TASK" as const, title: `Assess the opportunity: ${o.title}`.slice(0, 280), target: `opp:${o.key}`, role: "ADMIN" as const, link: "/planning/opportunities" }],
    }));
    return {
      summary: r.summary,
      findings: sortFindings(findings),
      figures: [
        { label: "Opportunities", value: String(r.opportunities.length) },
        { label: "Looked at", value: `${r.window.from} to ${r.window.to}` },
      ],
      sources: ["Growth opportunities, 12 months ahead"],
      skipped: r.checks.filter((c) => c.found === 0).map((c) => `${c.label}: ${c.note}`).slice(0, 5),
    };
  }
}
