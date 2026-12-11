import type { CostingMethod } from "./cost-layers";
import { modulesFor, suggestHiddenModules } from "./modules";
import type { BusinessSize, Industry } from "./setup";

/**
 * Industry configuration (INV-021): rather than one workflow for every company, each industry gets
 * a starting configuration that fits how it trades. It covers:
 *
 *   - how new stock items are costed (weighted average, FIFO, batch or standard),
 *   - the extra accounts the industry usually needs (raw materials and work in progress for a
 *     manufacturer, unbilled revenue for a services firm, shrinkage for a retailer),
 *   - which menu modules to show or hide (NAV-048), and
 *   - notes on the workflows that suit it.
 *
 * Nothing changes until a person applies a part; each part can be applied on its own, and an
 * account whose code is already used for something else is reported rather than overwritten.
 */
export interface IndustryAccount {
  code: string;
  name: string;
  type: "ASSET" | "LIABILITY" | "EXPENSE" | "REVENUE";
  subtype: string;
  why: string;
}

export interface IndustryProfile {
  costing: CostingMethod;
  costingWhy: string;
  /** For STANDARD costing: the account in `accounts` that variances go to. */
  varianceAccountCode: string | null;
  accounts: IndustryAccount[];
  /** Modules to turn on (they may have been turned off), each with the reason. */
  modulesOn: { key: string; why: string }[];
  notes: string[];
}

const shrinkage: IndustryAccount = {
  code: "5050",
  name: "Stock Shrinkage",
  type: "EXPENSE",
  subtype: "COST_OF_SALES",
  why: "Count differences, theft and damage, kept apart from the cost of goods sold.",
};
const freightIn: IndustryAccount = {
  code: "5070",
  name: "Freight Inwards",
  type: "EXPENSE",
  subtype: "COST_OF_SALES",
  why: "Carriage on goods bought that is not added to stock as a landed cost.",
};
const unbilled: IndustryAccount = {
  code: "1210",
  name: "Unbilled Revenue",
  type: "ASSET",
  subtype: "OTHER_CURRENT_ASSET",
  why: "Work done but not yet invoiced at the period end.",
};
const inventoryOn = {
  key: "Inventory",
  why: "The business holds stock, so stock items and their valuation are needed.",
};
const purchasesOn = {
  key: "Purchases",
  why: "Buying goods and materials runs through purchase orders and bills.",
};

export const INDUSTRY_PROFILES: Readonly<Record<Industry, IndustryProfile>> = {
  RETAIL: {
    costing: "AVERAGE",
    costingWhy:
      "Many similar units bought often: weighted average keeps the shelf cost steady and is allowed under Ind AS 2 and IFRS.",
    varianceAccountCode: null,
    accounts: [shrinkage],
    modulesOn: [inventoryOn, purchasesOn],
    notes: [
      "Count stock regularly; differences post to Stock Shrinkage.",
      "Record customer returns against the sale they came from, so the cost of sales is reversed.",
    ],
  },
  WHOLESALE: {
    costing: "FIFO",
    costingWhy:
      "Large lots bought at changing prices: first in, first out matches cost to the oldest stock that leaves first.",
    varianceAccountCode: null,
    accounts: [shrinkage, freightIn],
    modulesOn: [inventoryOn, purchasesOn],
    notes: [
      "Add freight and duty on incoming lots as landed costs so they become part of the stock cost.",
      "Use warehouses for each godown or depot.",
    ],
  },
  MANUFACTURING: {
    costing: "STANDARD",
    costingWhy:
      "Standard costs let production be planned and priced in advance; what is paid above or below standard shows up as a variance.",
    varianceAccountCode: "5100",
    accounts: [
      {
        code: "1310",
        name: "Raw Materials",
        type: "ASSET",
        subtype: "INVENTORY",
        why: "Materials bought and not yet issued to production.",
      },
      {
        code: "1320",
        name: "Work in Progress",
        type: "ASSET",
        subtype: "INVENTORY",
        why: "Materials and costs in production that is not finished.",
      },
      {
        code: "1330",
        name: "Finished Goods",
        type: "ASSET",
        subtype: "INVENTORY",
        why: "Goods made and ready to sell.",
      },
      {
        code: "5100",
        name: "Purchase Price Variance",
        type: "EXPENSE",
        subtype: "COST_OF_SALES",
        why: "The difference between what materials cost and their standard cost.",
      },
    ],
    modulesOn: [
      inventoryOn,
      purchasesOn,
      {
        key: "Planning",
        why: "Budgets and forecasts help plan production and material buying.",
      },
    ],
    notes: [
      "Hold raw materials, work in progress and finished goods in their own inventory accounts.",
      "Revise standard costs when supplier prices change for good; stock on hand is revalued.",
    ],
  },
  PROFESSIONAL_SERVICES: {
    costing: "AVERAGE",
    costingWhy:
      "A services firm rarely holds stock; if it does, weighted average is the simplest.",
    varianceAccountCode: null,
    accounts: [unbilled],
    modulesOn: [
      {
        key: "Expenses",
        why: "Staff travel and client costs are claimed and often re-billed.",
      },
    ],
    notes: [
      "Accrue work done but not invoiced at month end to Unbilled Revenue.",
      "Track time and expenses against clients through expense claims and trips.",
    ],
  },
  SOFTWARE: {
    costing: "AVERAGE",
    costingWhy:
      "A software business rarely holds stock; if it does, weighted average is the simplest.",
    varianceAccountCode: null,
    accounts: [
      unbilled,
      {
        code: "6450",
        name: "Hosting and Cloud",
        type: "EXPENSE",
        subtype: "OPERATING_EXPENSE",
        why: "Servers and cloud services, usually the largest running cost after people.",
      },
    ],
    modulesOn: [],
    notes: [
      "Use contracts and deferred revenue for subscriptions billed in advance.",
      "Unbilled usage at month end goes to Unbilled Revenue.",
    ],
  },
  LOGISTICS: {
    costing: "FIFO",
    costingWhy:
      "Spares and fuel are used in the order they were bought, so FIFO follows the real flow.",
    varianceAccountCode: null,
    accounts: [
      {
        code: "6710",
        name: "Fuel",
        type: "EXPENSE",
        subtype: "OPERATING_EXPENSE",
        why: "Fuel for the fleet, the main running cost.",
      },
      {
        code: "6720",
        name: "Vehicle Maintenance",
        type: "EXPENSE",
        subtype: "OPERATING_EXPENSE",
        why: "Repairs, tyres and servicing.",
      },
    ],
    modulesOn: [
      {
        key: "Expenses",
        why: "Drivers claim trip costs such as tolls and fuel.",
      },
    ],
    notes: [
      "Use business trips to collect drivers' costs per journey.",
      "Keep spares as stock items when you hold a store.",
    ],
  },
  CONSTRUCTION: {
    costing: "AVERAGE",
    costingWhy:
      "Site materials are drawn from a common stock, so weighted average is practical.",
    varianceAccountCode: null,
    accounts: [
      {
        code: "1340",
        name: "Contract Work in Progress",
        type: "ASSET",
        subtype: "OTHER_CURRENT_ASSET",
        why: "Costs on contracts not yet billed to the client.",
      },
      {
        code: "2360",
        name: "Retention Money Payable",
        type: "LIABILITY",
        subtype: "OTHER_CURRENT_LIABILITY",
        why: "Amounts held back from subcontractors until the defects period ends.",
      },
    ],
    modulesOn: [inventoryOn, purchasesOn],
    notes: [
      "Use a warehouse for each site to see the materials held there.",
      "Hold back retention from subcontractor bills in Retention Money Payable.",
    ],
  },
  HOSPITALITY: {
    costing: "FIFO",
    costingWhy:
      "Food and drink perish, so the oldest stock is used first; FIFO matches that.",
    varianceAccountCode: null,
    accounts: [
      {
        code: "5060",
        name: "Food Spoilage",
        type: "EXPENSE",
        subtype: "COST_OF_SALES",
        why: "Food and drink thrown away, kept apart from the cost of what was sold.",
      },
      shrinkage,
    ],
    modulesOn: [inventoryOn, purchasesOn],
    notes: [
      "Write off spoiled stock to Food Spoilage so the food cost percentage stays true.",
      "Count the stores weekly.",
    ],
  },
  HEALTHCARE: {
    costing: "BATCH",
    costingWhy:
      "Medicines and consumables are tracked by batch (lot) for recalls and expiry, and each batch carries its own cost.",
    varianceAccountCode: null,
    accounts: [
      {
        code: "5080",
        name: "Expired Stock Written Off",
        type: "EXPENSE",
        subtype: "COST_OF_SALES",
        why: "Medicines and consumables past their expiry date.",
      },
    ],
    modulesOn: [inventoryOn, purchasesOn],
    notes: [
      "Record the batch number on every receipt and issue.",
      "Write off expired batches to Expired Stock Written Off.",
    ],
  },
  EDUCATION: {
    costing: "AVERAGE",
    costingWhy:
      "Books and supplies are drawn from a common store, so weighted average is the simplest.",
    varianceAccountCode: null,
    accounts: [
      {
        code: "2370",
        name: "Fees Received in Advance",
        type: "LIABILITY",
        subtype: "OTHER_CURRENT_LIABILITY",
        why: "Term fees collected before the term they pay for.",
      },
    ],
    modulesOn: [],
    notes: [
      "Collect term fees in advance into Fees Received in Advance and release them each month of the term.",
    ],
  },
  OTHER: {
    costing: "AVERAGE",
    costingWhy:
      "Weighted average is the simplest method and suits most businesses.",
    varianceAccountCode: null,
    accounts: [],
    modulesOn: [],
    notes: [
      "Tell us your industry in organisation setup to get a configuration that fits it.",
    ],
  },
};

export interface IndustryConfiguration extends IndustryProfile {
  industry: Industry;
  /** Modules the profile suggests turning off (from NAV-048), each with the reason. */
  modulesOff: { key: string; why: string }[];
}

/** The configuration for an industry in a country, at a size. */
export function industryConfiguration(
  industry: Industry,
  countryCode: string,
  size: BusinessSize | null,
): IndustryConfiguration {
  const p = INDUSTRY_PROFILES[industry];
  const offered = new Set(modulesFor(countryCode).map((m) => m.key));
  const on = p.modulesOn.filter((m) => offered.has(m.key));
  const off = suggestHiddenModules({ industry, size }, countryCode)
    .filter((s) => !on.some((m) => m.key === s.key))
    .map((s) => ({ key: s.key, why: s.reason }));
  return { ...p, industry, modulesOn: on, modulesOff: off };
}

export type AccountState = "ADDED" | "MISSING" | "CODE_TAKEN";

/** Where the organisation stands against a configuration: what is applied, what is not, and clashes. */
export function configurationStatus(
  config: IndustryConfiguration,
  state: {
    accounts: ReadonlyMap<string, { name: string; type: string }>;
    hidden: readonly string[];
    defaultCosting: CostingMethod;
  },
) {
  const accounts = config.accounts.map((a) => {
    const have = state.accounts.get(a.code);
    const status: AccountState = !have
      ? "MISSING"
      : have.name === a.name && have.type === a.type
        ? "ADDED"
        : "CODE_TAKEN";
    return {
      ...a,
      status,
      takenBy: status === "CODE_TAKEN" ? have!.name : null,
    };
  });
  const modules = [
    ...config.modulesOn.map((m) => ({
      ...m,
      on: true,
      applied: !state.hidden.includes(m.key),
    })),
    ...config.modulesOff.map((m) => ({
      ...m,
      on: false,
      applied: state.hidden.includes(m.key),
    })),
  ];
  const costingApplied = state.defaultCosting === config.costing;
  return {
    accounts,
    modules,
    costingApplied,
    applied:
      costingApplied &&
      accounts.every((a) => a.status !== "MISSING") &&
      modules.every((m) => m.applied),
  };
}

/** The modules hidden after applying a configuration's module choices to what is hidden now. */
export function hiddenAfter(
  config: IndustryConfiguration,
  hidden: readonly string[],
): string[] {
  const out = new Set(hidden);
  for (const m of config.modulesOn) out.delete(m.key);
  for (const m of config.modulesOff) out.add(m.key);
  return [...out];
}
