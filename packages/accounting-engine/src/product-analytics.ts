/**
 * Product analytics for platform staff (ADMIN-016): which parts of Talk2Tax organisations use, read
 * from counts of audit-trail actions per organisation. Only action names and counts go in: never
 * records, amounts or who the organisations are.
 */
export const PRODUCT_AREAS = [
  "Sales",
  "Purchases",
  "Banking",
  "Expenses",
  "Payroll",
  "Tax",
  "Accounting",
  "Planning",
  "Reports",
  "AI",
  "CRM",
  "Automation",
  "Governance",
  "Team and setup",
] as const;
export type ProductArea = (typeof PRODUCT_AREAS)[number];

const AREA_BY_PREFIX: Record<string, ProductArea> = {};
const add = (area: ProductArea, prefixes: string[]) =>
  prefixes.forEach((p) => (AREA_BY_PREFIX[p] = area));
add("Sales", [
  "document",
  "sales_contract",
  "sales_quote",
  "sales_order",
  "pro_forma",
  "retainer",
  "invoice_template",
  "invoice_dispute",
  "collections",
  "payment_link",
  "customer_portal",
  "customer_reply",
  "contract_meter",
  "contract_match",
  "bad_debts",
  "payment",
  "receipt",
]);
add("Purchases", [
  "bill",
  "bill_payment",
  "bill_check",
  "purchase_order",
  "goods_receipt",
  "recurring_bill",
  "payment_batch",
  "vendor_portal",
  "vendor_review",
  "vendor_risk",
  "vendor_bank_details",
]);
add("Banking", [
  "bank",
  "bank_connection",
  "bank_ai",
  "deposit",
  "international_payment",
  "fx",
  "loan",
]);
add("Expenses", ["expense_claim", "card_transaction"]);
add("Payroll", ["payroll"]);
add("Tax", [
  "gst",
  "vat_return",
  "vat_settings",
  "einvoice",
  "ewaybill",
  "withholding",
  "tax_rate",
  "tax_notice",
  "tax_audit_preparation",
  "advance_tax_plan",
  "cis",
  "us_sales_tax",
  "us_vendor_tax_profile",
  "supplier_tax",
  "cross_border_report",
  "regulatory_change",
  "compliance",
  "country_module",
]);
add("Accounting", [
  "journal",
  "journal_template",
  "account",
  "period",
  "fiscal_year",
  "close",
  "year_end",
  "accrual",
  "deferral",
  "allocation",
  "depreciation",
  "fixed_asset",
  "opening_balances",
  "dimension",
  "ledger",
  "revenue_recognition",
  "intercompany",
  "consolidation_group",
  "consolidation_adjustment",
  "elimination_rule",
  "attachment",
  "file",
]);
add("Planning", [
  "budget",
  "forecast_lab",
  "cashflow",
  "twin_scenario",
  "disaster_simulation",
  "benchmark",
  "kpi",
  "revenue_forecast",
  "department_budget",
  "decision",
]);
add("Reports", [
  "report",
  "report_design",
  "report_view",
  "cfo_report",
  "management_report",
  "dashboard",
  "payroll_report",
  "tax_report",
  "audit_report",
]);
add("AI", ["ai", "copilot", "journal_suggestion"]);
add("CRM", ["crm", "crm_webhook", "contact"]);
add("Automation", [
  "workflow",
  "task",
  "alert",
  "alerts",
  "alert_rule",
  "reminder_sequence",
  "approval",
  "approval_policy",
  "policy",
]);
add("Governance", [
  "audit_finding",
  "audit_sample",
  "control",
  "sod",
  "retention",
  "signature",
  "security",
  "impact_assessment",
  "recovery_action",
  "recovery_plan",
]);
add("Team and setup", [
  "member",
  "invitation",
  "organization",
  "org",
  "setup",
  "user",
  "session",
  "device",
  "sso",
  "api_key",
  "integration",
  "data_import",
  "subscription",
  "usage",
  "demo_organisation",
  "payment_gateway",
]);

/** The product area an audit action belongs to; null for platform staff and support actions, which are not product use. */
export function productAreaOf(action: string): ProductArea | null {
  const prefix = action.split(".", 1)[0];
  if (prefix === "platform" || prefix === "support") return null;
  return AREA_BY_PREFIX[prefix] ?? null;
}

export interface ActionCount {
  orgId: string;
  action: string;
  count: number;
}

export interface AreaAdoption {
  area: ProductArea;
  organisations: number;
  /** Share of organisations active in the window that used this area, as a percentage with one decimal. */
  share: string;
  actions: number;
  previousOrganisations: number;
  change: number;
}

/**
 * Adoption per product area: how many organisations did something in each area in the window, and in
 * the window before. `activeOrgs` is how many organisations did anything at all in the window.
 */
export function featureAdoption(
  current: readonly ActionCount[],
  previous: readonly ActionCount[],
  activeOrgs: number,
): AreaAdoption[] {
  const tally = (rows: readonly ActionCount[]) => {
    const orgs = new Map<ProductArea, Set<string>>();
    const actions = new Map<ProductArea, number>();
    for (const r of rows) {
      const area = productAreaOf(r.action);
      if (!area) continue;
      if (!orgs.has(area)) orgs.set(area, new Set());
      orgs.get(area)!.add(r.orgId);
      actions.set(area, (actions.get(area) ?? 0) + r.count);
    }
    return { orgs, actions };
  };
  const now = tally(current);
  const before = tally(previous);
  return PRODUCT_AREAS.map((area) => {
    const organisations = now.orgs.get(area)?.size ?? 0;
    const previousOrganisations = before.orgs.get(area)?.size ?? 0;
    const share =
      activeOrgs > 0
        ? (Math.round((organisations * 1000) / activeOrgs) / 10).toFixed(1)
        : "0.0";
    return {
      area,
      organisations,
      share,
      actions: now.actions.get(area) ?? 0,
      previousOrganisations,
      change: organisations - previousOrganisations,
    };
  }).sort(
    (a, b) =>
      b.organisations - a.organisations ||
      b.actions - a.actions ||
      a.area.localeCompare(b.area),
  );
}

/** Actions no area claims, most used first, so the map can be kept up to date. */
export function unmappedActions(
  rows: readonly ActionCount[],
  limit = 20,
): { action: string; count: number }[] {
  const by = new Map<string, number>();
  for (const r of rows)
    if (!productAreaOf(r.action) && !/^(platform|support)\./.test(r.action))
      by.set(r.action, (by.get(r.action) ?? 0) + r.count);
  return [...by.entries()]
    .map(([action, count]) => ({ action, count }))
    .sort((a, b) => b.count - a.count || a.action.localeCompare(b.action))
    .slice(0, limit);
}
