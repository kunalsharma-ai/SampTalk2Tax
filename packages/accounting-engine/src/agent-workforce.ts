/**
 * The AI finance workforce (AGENT-002..051, AGENT-055..059): specialist agents that read the books
 * through Talk2Tax's own checks, and the orchestration around them: routing a request to the
 * right agent, dependencies between tasks, conflicting work, retries, escalation, human approval
 * and the action levels. Every figure an agent reports comes from a deterministic check; nothing
 * here calls an AI model.
 */

import { D } from "./money";

/** What an agent may do on its own, from the product brief. Levels 1, 3 and 4 are settings here. */
export const WORKFORCE_LEVELS = {
  1: "Draft recommendations",
  3: "Execute approved low-risk workflows",
  4: "Execute authorised actions within strict limits",
} as const;
export type WorkforceLevel = keyof typeof WORKFORCE_LEVELS;
export const WORKFORCE_LEVEL_KEYS = [1, 3, 4] as const;

export type WorkforceSection =
  | "Accounting"
  | "Tax"
  | "Planning and analysis"
  | "Operations"
  | "Governance"
  | "Strategy";

export interface WorkforceAgentDef {
  name: string;
  section: WorkforceSection;
  /** One sentence on what it looks at. */
  does: string;
  /** The permission a member needs to give it work; checked again when it runs. */
  permission: string;
  /** Words and phrases that route a request to it (AGENT-042). */
  topics: string[];
  /** What its work touches; two tasks sharing one never run at the same time (AGENT-045). */
  resources: string[];
  /** The screen its findings come from. */
  link: string;
}

/**
 * The specialist agents. Each is backed by checks that already exist in Talk2Tax; an agent is
 * only listed once its reader is built.
 */
export const WORKFORCE_AGENTS = {
  GENERAL_LEDGER: {
    name: "General ledger agent",
    section: "Accounting",
    does: "Checks that every balance sheet account with a balance is reconciled and reviewed, and that control accounts agree with their sub-ledgers.",
    permission: "reports.read",
    topics: ["general ledger", "ledger", "reconcile", "reconciliation", "balance sheet accounts", "control account", "subledger", "sub ledger", "suspense"],
    resources: ["ledger"],
    link: "/account-reconciliations",
  },
  JOURNAL_ENTRY: {
    name: "Journal entry agent",
    section: "Accounting",
    does: "Finds journals that were posted every month but are missing this month, and accruals that look due, drafted from the entries they repeat.",
    permission: "journals.read",
    topics: ["journal", "journals", "journal entry", "accrual", "accruals", "recurring entry", "manual entries", "missing entries"],
    resources: ["ledger"],
    link: "/journal-suggestions",
  },
  ACCOUNTING_POLICY: {
    name: "Accounting policy agent",
    section: "Accounting",
    does: "Reviews the organisation's financial policies: rules whose tests fail, edits waiting for approval and active policies with nothing to test them.",
    permission: "reports.read",
    topics: ["policy", "policies", "accounting policy", "spending rules", "approval rules", "policy tests"],
    resources: ["policies"],
    link: "/governance/policies",
  },
  FINANCIAL_STATEMENTS: {
    name: "Financial statement agent",
    section: "Accounting",
    does: "Checks that the balance sheet balances, the trial balance agrees and no account sits on the wrong side.",
    permission: "reports.read",
    topics: ["financial statements", "balance sheet", "trial balance", "profit and loss", "income statement", "statements"],
    resources: ["ledger"],
    link: "/reports/balance-sheet",
  },
  GST: {
    name: "GST agent",
    section: "Tax",
    does: "Reconciles this month's GST in the books with the invoices and bills behind it, and lists documents with missing or wrong GST details.",
    permission: "reports.read",
    topics: ["gst", "gstr", "gstr 1", "gstr 3b", "input tax credit", "itc", "hsn", "gstin"],
    resources: ["tax"],
    link: "/tax/gst-reconciliation",
  },
  INCOME_TAX: {
    name: "Income tax agent",
    section: "Tax",
    does: "Works out this year's income tax from the books and flags tax still payable, warnings and a computation that changed after it was finalised.",
    permission: "reports.read",
    topics: ["income tax", "tax payable", "tax computation", "advance tax", "total income", "refund"],
    resources: ["tax"],
    link: "/tax/income-computation",
  },
  TDS: {
    name: "TDS agent",
    section: "Tax",
    does: "Finds tax deducted at source that is overdue for deposit, deductions without the party's PAN and a TDS payable account that does not agree with the register.",
    permission: "reports.read",
    topics: ["tds", "tax deducted", "withholding", "challan", "pan", "tds deposit"],
    resources: ["tax"],
    link: "/tax/tds-tcs",
  },
  GLOBAL_TAX: {
    name: "Global tax agent",
    section: "Tax",
    does: "Reviews sales and purchases across borders: documents to check for reverse charge, zero rating or VAT numbers, and contacts with no country.",
    permission: "reports.read",
    topics: ["cross border", "international", "vat", "export", "import", "reverse charge", "foreign", "global tax", "overseas"],
    resources: ["tax"],
    link: "/tax/cross-border",
  },
  COMPLIANCE_MONITORING: {
    name: "Compliance monitoring agent",
    section: "Tax",
    does: "Predicts which filing and payment deadlines in the next 60 days are at risk of being missed, from how past ones went.",
    permission: "reports.read",
    topics: ["compliance", "deadline", "deadlines", "due date", "filing", "returns due", "late filing"],
    resources: ["compliance"],
    link: "/tax/compliance-predictions",
  },
  TAX_AUDIT: {
    name: "Tax audit agent",
    section: "Tax",
    does: "Checks how ready last year's books are for the tax audit, clause by clause, and what still blocks it.",
    permission: "reports.read",
    topics: ["tax audit", "3cd", "form 3cd", "audit preparation", "44ab", "tax auditor"],
    resources: ["tax"],
    link: "/tax/audit-preparation",
  },
  VIRTUAL_CFO: {
    name: "Virtual CFO agent",
    section: "Planning and analysis",
    does: "Scores the business's financial health from the last 24 months and lists what needs acting on, with the CFO's recommendations.",
    permission: "reports.read",
    topics: ["cfo", "virtual cfo", "financial health", "health score", "how is the business doing", "board pack"],
    resources: ["planning"],
    link: "/cfo",
  },
  CASH_FLOW: {
    name: "Cash-flow forecasting agent",
    section: "Planning and analysis",
    does: "Forecasts cash for the next quarter from open invoices, bills and planned items and warns before it falls below the minimum.",
    permission: "reports.read",
    topics: ["cash flow", "cashflow", "cash forecast", "run out of cash", "runway", "cash need", "liquidity", "minimum cash"],
    resources: ["planning"],
    link: "/planning/cash-flow",
  },
  BUDGET_PLANNING: {
    name: "Budget planning agent",
    section: "Planning and analysis",
    does: "Checks there is an approved budget for this year and the next, and how actual results are tracking against it.",
    permission: "reports.read",
    topics: ["budget", "budgets", "budget variance", "over budget", "under budget", "plan for next year"],
    resources: ["planning"],
    link: "/planning/budgets",
  },
  PROFITABILITY: {
    name: "Profitability agent",
    section: "Planning and analysis",
    does: "Explains why profit moved last month, tracks margins and flags costs growing faster than revenue.",
    permission: "reports.read",
    topics: ["profit", "profitability", "margin", "margins", "why did profit", "net income", "costs growing", "cost growth"],
    resources: ["planning"],
    link: "/reports/income-statement",
  },
  WORKING_CAPITAL: {
    name: "Working capital agent",
    section: "Planning and analysis",
    does: "Tracks how long customers take to pay and how long the business takes to pay, and the cash tied up between them.",
    permission: "reports.read",
    topics: ["working capital", "dso", "dpo", "days sales outstanding", "cash conversion", "tied up", "receivable days", "payable days"],
    resources: ["planning"],
    link: "/cfo",
  },
  FINANCIAL_RISK: {
    name: "Financial risk agent",
    section: "Planning and analysis",
    does: "Looks at debt, solvency, liquidity and active alerts for the risks that could hurt the business.",
    permission: "reports.read",
    topics: ["financial risk", "debt", "solvency", "borrowing", "loans", "leverage"],
    resources: ["planning"],
    link: "/cfo",
  },
  DIGITAL_TWIN: {
    name: "Financial digital twin agent",
    section: "Planning and analysis",
    does: "Projects the next 12 months from the last six with the digital twin and reports the risks and the facts it is missing.",
    permission: "reports.read",
    topics: ["digital twin", "twin", "projection", "next 12 months", "simulate", "simulation", "what if"],
    resources: ["planning"],
    link: "/planning/twin",
  },
  CUSTOMER_PROFITABILITY: {
    name: "Customer profitability agent",
    section: "Strategy",
    does: "Ranks customers by revenue and growth over the last 12 months against how late they pay and what they owe.",
    permission: "sales.read",
    topics: ["customer profitability", "most profitable customers", "profitable clients", "best customers", "client profitability", "top customers"],
    resources: ["sales"],
    link: "/cfo",
  },
  PROJECT_PROFITABILITY: {
    name: "Project profitability agent",
    section: "Strategy",
    does: "Finds projects losing money over the last 12 months from revenue and costs tagged to each project.",
    permission: "reports.read",
    topics: ["project profitability", "projects losing money", "project", "projects", "project margin", "job costing"],
    resources: ["planning"],
    link: "/reports/profit-by-dimension",
  },
  VENDOR_MANAGEMENT: {
    name: "Vendor management agent",
    section: "Operations",
    does: "Looks for risky vendors due a review, stopped vendors still owed money and vendors scoring poorly on delivery, quality and price.",
    permission: "purchases.read",
    topics: ["vendor management", "vendor risk", "supplier risk", "vendor review", "vendor performance", "supplier performance", "scorecard"],
    resources: ["purchases"],
    link: "/purchases/vendor-risk",
  },
  PROCUREMENT: {
    name: "Procurement agent",
    section: "Operations",
    does: "Finds cheaper vendors for items bought before, repeat purchases due, and spending accounts over or near budget once orders are counted.",
    permission: "purchases.read",
    topics: ["procurement", "purchasing", "buy cheaper", "savings", "commitments", "purchase budget", "requisitions", "reorder"],
    resources: ["purchases"],
    link: "/purchases/savings",
  },
  PAYROLL: {
    name: "Payroll agent",
    section: "Operations",
    does: "Reviews the year's pay runs: months where gross pay jumped and pay runs left in draft.",
    permission: "payroll.read",
    topics: ["payroll", "salary", "salaries", "pay run", "payslip", "payslips", "wages"],
    resources: ["payroll"],
    link: "/reports/payroll",
  },
  CONTRACT_INTELLIGENCE: {
    name: "Contract intelligence agent",
    section: "Operations",
    does: "Tracks vendor contracts coming up for renewal and those that ended without a decision.",
    permission: "purchases.read",
    topics: ["contract", "contracts", "renewal", "renewals", "vendor contract", "agreement", "expiring"],
    resources: ["purchases"],
    link: "/purchases/vendor-contracts/renewals",
  },
  INTERNAL_AUDIT: {
    name: "Internal audit agent",
    section: "Governance",
    does: "Follows up audit findings that are overdue, high or ready for review.",
    permission: "audit.read",
    topics: ["internal audit", "audit findings", "audit finding", "audit issues", "remediation"],
    resources: ["audit"],
    link: "/audit-findings",
  },
  FINANCIAL_CONTROLS: {
    name: "Financial controls agent",
    section: "Governance",
    does: "Reports controls that failed or are overdue for testing, and separation of duties exceptions nobody has reviewed.",
    permission: "audit.read",
    topics: ["controls", "internal controls", "financial controls", "control test", "segregation of duties", "separation of duties", "sod"],
    resources: ["audit"],
    link: "/controls",
  },
  REGULATORY_INTELLIGENCE: {
    name: "Regulatory intelligence agent",
    section: "Governance",
    does: "Watches tax and regulatory changes for the organisation's country: changes to review before they take effect, rules not rechecked lately and scheduled rate changes.",
    permission: "reports.read",
    topics: ["regulatory", "regulation", "regulations", "new rules", "law change", "rule changes", "regulatory changes", "budget announcement"],
    resources: ["compliance"],
    link: "/tax/regulatory-changes",
  },
  SECURITY_MONITORING: {
    name: "Security monitoring agent",
    section: "Governance",
    does: "Checks who can sign in and how: owners and admins without two-step sign-in and whether the organisation requires it.",
    permission: "members.read",
    topics: ["security", "two-step", "two step", "2fa", "mfa", "sign-in", "access review", "who has access"],
    resources: ["security"],
    link: "/members",
  },
  AI_QUALITY: {
    name: "AI quality assurance agent",
    section: "Governance",
    does: "Reviews the last 30 days of AI calls: assistants that fail often, answers cut short and repeated errors.",
    permission: "audit.read",
    topics: ["ai quality", "ai performance", "ai errors", "ai failures", "model quality", "assistant quality"],
    resources: ["ai"],
    link: "/ai-performance",
  },
  EXECUTIVE_REPORTING: {
    name: "Executive reporting agent",
    section: "Strategy",
    does: "Checks that executive and investor reports exist and are finalised for every period that has ended.",
    permission: "reports.read",
    topics: ["executive report", "investor report", "management report", "board report", "executive summary", "investor update"],
    resources: ["reporting"],
    link: "/reports/executive",
  },
  BENCHMARKING: {
    name: "Financial benchmarking agent",
    section: "Strategy",
    does: "Compares the organisation's metrics with similar businesses in the benchmarking pool and points out where it is in the bottom quarter.",
    permission: "reports.read",
    topics: ["benchmark", "benchmarking", "peers", "industry average", "compare with others", "similar businesses"],
    resources: ["planning"],
    link: "/benchmarking",
  },
  STRATEGIC_PLANNING: {
    name: "Strategic planning agent",
    section: "Strategy",
    does: "Reads growth, capital allocation and planning from the Virtual CFO to say how much the business can commit to growth.",
    permission: "reports.read",
    topics: ["strategy", "strategic", "strategic planning", "growth plan", "expansion", "invest", "capital allocation", "long term"],
    resources: ["planning"],
    link: "/cfo",
  },
  BUSINESS_OPPORTUNITY: {
    name: "Business opportunity agent",
    section: "Strategy",
    does: "Finds growth opportunities in the books (win back lapsed customers, cross-sell, grow the best segment, recover margin) and their effect over 12 months.",
    permission: "reports.read",
    topics: ["opportunity", "opportunities", "grow revenue", "win back", "cross sell", "cross-sell", "upsell", "new revenue"],
    resources: ["planning"],
    link: "/planning/opportunities",
  },
  REVENUE_LEAKAGE: {
    name: "Revenue leakage agent",
    section: "Planning and analysis",
    does: "Finds revenue that was earned but not billed, billed too low or not collected, with the records behind each finding.",
    permission: "reports.read",
    topics: [
      "revenue leakage",
      "leakage",
      "unbilled",
      "underbilled",
      "under billed",
      "missed revenue",
      "pricing",
      "discount",
      "leak",
    ],
    resources: ["sales"],
    link: "/sales/revenue-leakage",
  },
  EXPENSE_AUDIT: {
    name: "Expense audit agent",
    section: "Operations",
    does: "Reviews expense claims for unusual amounts, possible fraud and missing receipts.",
    permission: "expenses.read",
    topics: [
      "expense",
      "expenses",
      "expense claim",
      "claims",
      "receipt",
      "receipts",
      "reimbursement",
      "travel",
      "expense audit",
    ],
    resources: ["expenses"],
    link: "/expenses/risk",
  },
  FRAUD_DETECTION: {
    name: "Fraud detection agent",
    section: "Governance",
    does: "Looks for payment fraud signs: new or changed bank details, duplicate payments, round amounts and unusual vendors.",
    permission: "reports.read",
    topics: [
      "fraud",
      "fraudulent",
      "suspicious",
      "duplicate payment",
      "bank details",
      "payment fraud",
      "scam",
    ],
    resources: ["purchases"],
    link: "/purchases/payment-fraud",
  },
  ACCOUNTS_PAYABLE: {
    name: "Accounts payable agent",
    section: "Operations",
    does: "Checks bills against orders and receipts, and lists bills that are waiting on someone.",
    permission: "purchases.read",
    topics: [
      "bill",
      "bills",
      "payable",
      "payables",
      "accounts payable",
      "vendor bill",
      "supplier invoice",
      "three way match",
      "purchase order",
    ],
    resources: ["purchases"],
    link: "/purchases/bill-exceptions",
  },
  ACCOUNTS_RECEIVABLE: {
    name: "Accounts receivable agent",
    section: "Operations",
    does: "Ranks overdue customers by how much and how likely they are to pay late, and suggests who to contact first.",
    permission: "reports.read",
    topics: [
      "receivable",
      "receivables",
      "accounts receivable",
      "overdue",
      "customer owes",
      "collect",
      "collection",
      "debtors",
      "outstanding invoices",
    ],
    resources: ["sales"],
    link: "/sales/collection-priorities",
  },
} satisfies Record<string, WorkforceAgentDef>;
export type WorkforceAgentId = keyof typeof WORKFORCE_AGENTS;
export const WORKFORCE_AGENT_IDS = Object.keys(
  WORKFORCE_AGENTS,
) as WorkforceAgentId[];

export function isWorkforceAgent(x: string): x is WorkforceAgentId {
  return Object.prototype.hasOwnProperty.call(WORKFORCE_AGENTS, x);
}

// ---------------------------------------------------------------------------------------------
// Routing (AGENT-042)

export interface RouteResult {
  agent: WorkforceAgentId | null;
  /** The topics that matched, for the chosen agent. */
  matched: string[];
  /** Other agents that matched, best first. */
  alternatives: { agent: WorkforceAgentId; matched: string[] }[];
}

function words(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()} `;
}

/**
 * Picks the agent for a request from the words in it: a multi-word topic counts for its number
 * of words, so "accounts payable" beats "accounts". Ties go to the agent listed first. Only the
 * agents in `among` are considered (those the member may use and that are switched on).
 */
export function routeRequest(
  text: string,
  among: readonly WorkforceAgentId[] = WORKFORCE_AGENT_IDS,
): RouteResult {
  const t = words(text);
  const scored = among
    .map((agent, order) => {
      const matched = WORKFORCE_AGENTS[agent].topics.filter((topic) =>
        t.includes(words(topic)),
      );
      const score = matched.reduce((s, m) => s + m.split(/\s+/).length, 0);
      return { agent, matched, score, order };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order);
  const [best, ...rest] = scored;
  return {
    agent: best?.agent ?? null,
    matched: best?.matched ?? [],
    alternatives: rest.map((x) => ({ agent: x.agent, matched: x.matched })),
  };
}

// ---------------------------------------------------------------------------------------------
// Task lifecycle (AGENT-046, AGENT-047)

export const TASK_STATUSES = [
  "WAITING",
  "QUEUED",
  "RUNNING",
  "RETRYING",
  "DONE",
  "ESCALATED",
  "CANCELLED",
] as const;
export type AgentTaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_STATUS_LABEL: Record<AgentTaskStatus, string> = {
  WAITING: "Waiting on other tasks",
  QUEUED: "Queued",
  RUNNING: "Running",
  RETRYING: "Will try again",
  DONE: "Done",
  ESCALATED: "Handed to a person",
  CANCELLED: "Cancelled",
};

const TRANSITIONS: Record<AgentTaskStatus, readonly AgentTaskStatus[]> = {
  WAITING: ["QUEUED", "ESCALATED", "CANCELLED"],
  QUEUED: ["RUNNING", "ESCALATED", "CANCELLED"],
  RUNNING: ["DONE", "RETRYING", "ESCALATED"],
  RETRYING: ["RUNNING", "ESCALATED", "CANCELLED"],
  DONE: [],
  ESCALATED: [],
  CANCELLED: [],
};

export function canMoveTask(
  from: AgentTaskStatus,
  to: AgentTaskStatus,
): boolean {
  return TRANSITIONS[from].includes(to);
}

export function taskFinished(s: AgentTaskStatus): boolean {
  return TRANSITIONS[s].length === 0;
}

// ---------------------------------------------------------------------------------------------
// Dependencies (AGENT-043)

export const MAX_DEPENDENCIES = 5;

export type DependencyState =
  | { state: "READY" }
  | { state: "WAITING"; waitingOn: string[] }
  | { state: "BLOCKED"; blockedBy: string[] };

/** Whether a task may start: every task it depends on is DONE; one that ended otherwise blocks it. */
export function dependencyState(
  deps: readonly { id: string; status: AgentTaskStatus }[],
): DependencyState {
  const blockedBy = deps
    .filter((d) => d.status === "ESCALATED" || d.status === "CANCELLED")
    .map((d) => d.id);
  if (blockedBy.length) return { state: "BLOCKED", blockedBy };
  const waitingOn = deps.filter((d) => d.status !== "DONE").map((d) => d.id);
  return waitingOn.length
    ? { state: "WAITING", waitingOn }
    : { state: "READY" };
}

// ---------------------------------------------------------------------------------------------
// Conflicts (AGENT-045)

/** Running tasks whose work touches the same thing as the candidate. */
export function conflictingTasks<
  T extends { id: string; resources: readonly string[] },
>(
  candidate: { id: string; resources: readonly string[] },
  running: readonly T[],
): T[] {
  const mine = new Set(candidate.resources);
  return running.filter(
    (r) => r.id !== candidate.id && r.resources.some((x) => mine.has(x)),
  );
}

// ---------------------------------------------------------------------------------------------
// Retries and escalation (AGENT-048, AGENT-049)

export const DEFAULT_MAX_ATTEMPTS = 3;
export const RETRY_BASE_SECONDS = 30;
export const RETRY_CAP_SECONDS = 1800;

/** Errors that will not go away by trying again: the task is handed to a person at once. */
const FINAL_ERRORS = new Set([
  "PERMISSION_LOST",
  "AGENT_OFF",
  "AI_STOPPED",
  "AI_SHUTDOWN",
  "MEMBER_REMOVED",
  "DEPENDENCY_BLOCKED",
  "BAD_INPUT",
]);

export function isRetryable(code: string): boolean {
  return !FINAL_ERRORS.has(code);
}

export type RetryPlan =
  | { retry: true; at: Date; waitSeconds: number }
  | { retry: false; reason: string };

/**
 * After a failed attempt: try again after 30 s, 60 s, 120 s ... (capped at 30 minutes) while
 * attempts remain and the error is one that can pass; otherwise hand the task to a person.
 */
export function retryPlan(
  code: string,
  attempt: number,
  maxAttempts: number,
  now: Date,
): RetryPlan {
  if (!isRetryable(code))
    return {
      retry: false,
      reason: "This error will not clear by trying again",
    };
  if (attempt >= maxAttempts)
    return { retry: false, reason: `It failed ${attempt} times` };
  const waitSeconds = Math.min(
    RETRY_BASE_SECONDS * 2 ** (attempt - 1),
    RETRY_CAP_SECONDS,
  );
  return {
    retry: true,
    at: new Date(now.getTime() + waitSeconds * 1000),
    waitSeconds,
  };
}

// ---------------------------------------------------------------------------------------------
// Findings and proposals

export type AgentFindingSeverity = "HIGH" | "MEDIUM" | "LOW";
export const AGENT_SEVERITY_LABEL: Record<AgentFindingSeverity, string> = {
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};
const SEVERITY_RANK: Record<AgentFindingSeverity, number> = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

/**
 * What an agent may propose. LOW risk changes nothing in the books or outside Talk2Tax; MEDIUM
 * contacts a member; HIGH is anything that moves money, posts to the books, files with an
 * authority or writes to a customer or vendor, and is only ever done by a person (AGENT-059).
 */
export const ACTION_KINDS = {
  FOLLOW_UP_TASK: {
    label: "Create a follow-up task",
    risk: "LOW",
    permission: "tasks.use",
  },
  RECEIPT_REQUEST: {
    label: "Ask the claimant for a receipt",
    risk: "MEDIUM",
    permission: "expenses.reimburse",
  },
  HUMAN_ACTION: {
    label: "A person acts on it",
    risk: "HIGH",
    permission: null,
  },
} as const;
export type ActionKind = keyof typeof ACTION_KINDS;
export type ActionRisk = "LOW" | "MEDIUM" | "HIGH";
export const ACTION_RISK_LABEL: Record<ActionRisk, string> = {
  LOW: "Low risk",
  MEDIUM: "Medium risk",
  HIGH: "High risk",
};

export interface AgentProposal {
  kind: ActionKind;
  /** What it would do, in a sentence. */
  title: string;
  /** What it acts on; two open proposals on one target conflict (AGENT-045). */
  target: string;
  /** For HUMAN_ACTION: the permission the person approving it must hold. */
  permission?: string;
  /** For RECEIPT_REQUEST: the claim. For FOLLOW_UP_TASK: the role it is for. */
  claimId?: string;
  role?: "OWNER" | "ADMIN" | "ACCOUNTANT" | "APPROVER";
  /** Where a person does it. */
  link?: string;
  /** The amount at stake, a decimal string, when there is one. */
  amount?: string | null;
  /** How sure the check is, 0..1; never lets a high-risk action skip a person. */
  confidence?: number;
}

export interface AgentFinding {
  key: string;
  severity: AgentFindingSeverity;
  title: string;
  detail: string;
  /** A decimal string in the organisation's currency, when the finding has one. */
  amount?: string | null;
  link?: string | null;
  proposals?: AgentProposal[];
}

export interface AgentReport {
  summary: string;
  findings: AgentFinding[];
  figures: { label: string; value: string }[];
  /** The checks it read, by name (AGENT-051). */
  sources: string[];
  /** Parts it could not read, and why. */
  skipped: string[];
}

export const MAX_FINDINGS = 50;

/** Highest severity first, then the larger amount, then by key; at most MAX_FINDINGS. */
export function sortFindings(f: readonly AgentFinding[]): AgentFinding[] {
  const amt = (x: AgentFinding) => new D(x.amount ?? "0");
  return [...f]
    .sort(
      (a, b) =>
        SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
        amt(b).comparedTo(amt(a)) ||
        a.key.localeCompare(b.key),
    )
    .slice(0, MAX_FINDINGS);
}

export function severityCounts(
  f: readonly AgentFinding[],
): Record<AgentFindingSeverity, number> {
  const c = { HIGH: 0, MEDIUM: 0, LOW: 0 };
  for (const x of f) c[x.severity]++;
  return c;
}

// ---------------------------------------------------------------------------------------------
// Action levels and human approval (AGENT-050, AGENT-055, AGENT-057, AGENT-058, AGENT-059)

export interface ActionAuthorisation {
  agent: string;
  kind: ActionKind;
  /** At most this many a day (India time). */
  maxPerDay: number;
  /** Never for an amount over this, when set. */
  maxAmount: string | null;
  expiresOn: string;
  revoked: boolean;
}

export type GateDecision =
  | { decision: "EXECUTE"; rule: string }
  | { decision: "NEEDS_APPROVAL"; rule: string };

/**
 * Whether the agent may carry out a proposal itself or a person must approve it.
 * - High risk: always a person, whatever the level, authorisation or confidence (AGENT-059).
 * - Level 1: it only drafts; a person approves each proposal (AGENT-055).
 * - Level 3: low-risk proposals run on their own, because an owner or admin approved that (AGENT-057).
 * - Level 4: also medium-risk ones that an owner or admin authorised for this agent, within its
 *   daily count and amount, until it expires (AGENT-058). Outside the limits, a person approves.
 */
export function gateProposal(
  p: Pick<AgentProposal, "kind" | "amount">,
  ctx: {
    agent: string;
    level: WorkforceLevel;
    authorisations: readonly ActionAuthorisation[];
    usedToday: number;
    today: string;
  },
): GateDecision {
  const risk = ACTION_KINDS[p.kind].risk as ActionRisk;
  if (risk === "HIGH")
    return {
      decision: "NEEDS_APPROVAL",
      rule: "High-risk actions always need a person, whatever the agent's level or confidence",
    };
  if (ctx.level === 1)
    return {
      decision: "NEEDS_APPROVAL",
      rule: "Level 1: the agent drafts recommendations for a person to approve",
    };
  if (risk === "LOW")
    return {
      decision: "EXECUTE",
      rule: `Level ${ctx.level}: low-risk actions run once an owner or admin has allowed it`,
    };
  if (ctx.level < 4)
    return {
      decision: "NEEDS_APPROVAL",
      rule: "Level 3: only low-risk actions run on their own",
    };
  const auth = ctx.authorisations.find(
    (a) =>
      a.agent === ctx.agent &&
      a.kind === p.kind &&
      !a.revoked &&
      a.expiresOn >= ctx.today,
  );
  if (!auth)
    return {
      decision: "NEEDS_APPROVAL",
      rule: "Level 4: no authorisation in force for this action",
    };
  if (ctx.usedToday >= auth.maxPerDay)
    return {
      decision: "NEEDS_APPROVAL",
      rule: `Level 4: today's limit of ${auth.maxPerDay} is used up`,
    };
  if (
    auth.maxAmount != null &&
    p.amount != null &&
    new D(p.amount).gt(auth.maxAmount)
  ) {
    return {
      decision: "NEEDS_APPROVAL",
      rule: `Level 4: the amount is over the authorised ${auth.maxAmount}`,
    };
  }
  return {
    decision: "EXECUTE",
    rule: `Level 4: authorised up to ${auth.maxPerDay} a day until ${auth.expiresOn}`,
  };
}

/** Problems with an authorisation an owner or admin is about to give; high-risk actions can never be authorised. */
export function authorisationIssues(
  a: {
    kind: string;
    maxPerDay: number;
    maxAmount: string | null;
    expiresOn: string;
  },
  today: string,
): string[] {
  const issues: string[] = [];
  const k = (ACTION_KINDS as Record<string, { risk: string }>)[a.kind];
  if (!k) issues.push("Unknown action");
  else if (k.risk === "HIGH")
    issues.push(
      "High-risk actions cannot be authorised: a person always does them",
    );
  else if (k.risk === "LOW")
    issues.push(
      "Low-risk actions need no authorisation: set the agent to level 3",
    );
  if (!Number.isInteger(a.maxPerDay) || a.maxPerDay < 1 || a.maxPerDay > 100)
    issues.push("A daily limit between 1 and 100");
  if (a.maxAmount != null && !/^\d{1,13}(\.\d{1,2})?$/.test(a.maxAmount))
    issues.push("A maximum amount as a number");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.expiresOn) || a.expiresOn < today)
    issues.push("An expiry date from today on");
  else {
    const days =
      (Date.parse(`${a.expiresOn}T00:00:00Z`) -
        Date.parse(`${today}T00:00:00Z`)) /
      86_400_000;
    if (days > 90)
      issues.push(
        "At most 90 days: authorisations are reviewed at least every quarter",
      );
  }
  return issues;
}

/** Whether a member may approve a proposal: they hold the action's permission (or the one it names). */
export function approvalPermission(
  p: Pick<AgentProposal, "kind" | "permission">,
): string {
  return ACTION_KINDS[p.kind].permission ?? p.permission ?? "org.manage";
}
