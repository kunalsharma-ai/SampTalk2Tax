import { dec } from "./money";
import { BILLING_CURRENCIES, BillingCurrency, BillingInterval } from "./plans";

/**
 * Multi-entity add-ons (SUBS-021): one organisation's paid subscription also covers other
 * organisations of the same owner (a group's companies, branches registered separately), each
 * for its own price a month or year. A covered organisation uses the paying one's plan and
 * add-on modules, and its access runs with that subscription; it is charged on the paying
 * organisation's renewal invoices, one line per entity.
 */
export type EntityPrices = Record<
  BillingCurrency,
  { monthly: string; annual: string }
>;

/** The most organisations one subscription may cover unless Talk2Tax sets another number. */
export const DEFAULT_MAX_ENTITIES = 10;
export const MAX_ENTITIES_LIMIT = 200;

/** Checks the price of an extra entity before it is saved; returns the problems. */
export function entityPriceProblems(
  prices: Partial<EntityPrices> | null | undefined,
  maxEntities: number,
): string[] {
  const out: string[] = [];
  for (const c of BILLING_CURRENCIES) {
    const p = prices?.[c];
    if (!p) {
      out.push(`A ${c} price is needed`);
      continue;
    }
    for (const k of ["monthly", "annual"] as const) {
      if (!/^\d{1,9}(\.\d{1,2})?$/.test(p[k] ?? "") || dec(p[k]).lte(0))
        out.push(
          `${c} ${k} price must be more than zero, with at most 2 decimals`,
        );
    }
  }
  if (
    !Number.isInteger(maxEntities) ||
    maxEntities < 1 ||
    maxEntities > MAX_ENTITIES_LIMIT
  )
    out.push(
      `The most entities per subscription must be a whole number from 1 to ${MAX_ENTITIES_LIMIT}`,
    );
  return out;
}

/** What the covered entities cost a period, one line each, as renewal invoices list them. */
export function entityLines(
  entities: readonly { orgId: string; name: string }[],
  prices: EntityPrices,
  currency: BillingCurrency,
  interval: BillingInterval,
): { feature: "ENTITY"; orgId: string; label: string; price: string }[] {
  const p = prices[currency];
  if (!p) throw new Error(`No ${currency} price for an extra entity`);
  const price = dec(interval === "MONTHLY" ? p.monthly : p.annual).toFixed(2);
  return entities.map((e) => ({
    feature: "ENTITY",
    orgId: e.orgId,
    label: `Extra entity: ${e.name}`,
    price,
  }));
}

export interface CoverageFacts {
  /** The organisation paying. */
  parent: {
    orgId: string;
    status: string;
    underContract: boolean;
    coveredBy: string | null;
    covering: number;
  };
  /** The organisation to be covered. */
  child: {
    orgId: string;
    status: string;
    paidUntil: Date | null;
    contract: boolean;
    coveredBy: string | null;
    covering: number;
  };
  offer: { isActive: boolean; maxEntities: number } | null;
  /** Whether the person asking owns both organisations. */
  ownsBoth: boolean;
  now: Date;
}

export type CoverageRefusal = { code: string; message: string };

/** Why an organisation cannot be covered by another's subscription, or null when it can. */
export function coverageRefusal(f: CoverageFacts): CoverageRefusal | null {
  if (!f.offer || !f.offer.isActive)
    return {
      code: "ENTITY_ADD_ON_NOT_OFFERED",
      message: "Extra entities are not offered at the moment",
    };
  if (f.parent.orgId === f.child.orgId)
    return {
      code: "SAME_ORGANISATION",
      message: "An organisation cannot cover itself",
    };
  if (!f.ownsBoth)
    return {
      code: "NOT_OWNER_OF_BOTH",
      message:
        "Only someone who owns both organisations can put one on the other’s subscription",
    };
  if (f.parent.coveredBy)
    return {
      code: "PARENT_IS_COVERED",
      message:
        "This organisation is itself covered by another’s subscription, so it cannot cover others",
    };
  if (f.parent.status !== "ACTIVE" && f.parent.status !== "COMPLIMENTARY")
    return {
      code: "PAID_PLAN_REQUIRED",
      message: "Extra entities go on a paid plan: choose a plan first",
    };
  if (f.parent.underContract)
    return {
      code: "CONTRACT_IN_FORCE",
      message:
        "Your plan is set by an enterprise contract; Talk2Tax adds entities to it with you",
    };
  if (f.parent.covering >= f.offer.maxEntities)
    return {
      code: "ENTITY_LIMIT",
      message: `A subscription can cover at most ${f.offer.maxEntities} other organisation${f.offer.maxEntities === 1 ? "" : "s"}`,
    };
  if (f.child.coveredBy)
    return {
      code: "ALREADY_COVERED",
      message:
        f.child.coveredBy === f.parent.orgId
          ? "That organisation is already on this subscription"
          : "That organisation is already on another subscription",
    };
  if (f.child.covering > 0)
    return {
      code: "CHILD_COVERS_OTHERS",
      message: "That organisation pays for other entities; move them first",
    };
  if (f.child.contract)
    return {
      code: "CHILD_UNDER_CONTRACT",
      message: "That organisation has its own enterprise contract",
    };
  if (f.child.status === "COMPLIMENTARY")
    return {
      code: "CHILD_COMPLIMENTARY",
      message: "That organisation has a complimentary plan",
    };
  if (
    f.child.status === "ACTIVE" &&
    f.child.paidUntil &&
    f.child.paidUntil > f.now
  )
    return {
      code: "CHILD_HAS_OWN_PLAN",
      message:
        "That organisation has its own paid plan; cancel it first, or add it when the period ends",
    };
  return null;
}

/** The subscription a covered organisation runs on: the paying one's plan, modules and dates. */
export function coveredSubscription(
  parent: {
    planId: string;
    status: string;
    billingInterval: string | null;
    addOns: readonly string[] | null;
    currentPeriodStart: Date | null;
    currentPeriodEnd: Date | null;
  },
  parentName: string,
) {
  return {
    planId: parent.planId,
    // A complimentary plan has no end; the entities on it are covered the same way.
    status: parent.status,
    billingInterval: parent.billingInterval,
    addOns: [...(parent.addOns ?? [])],
    currentPeriodStart: parent.currentPeriodStart,
    currentPeriodEnd: parent.currentPeriodEnd,
    trialEndsAt: null,
    // Paid on the paying organisation's invoices; nothing of its own.
    price: "0.00",
    paymentReference: `Covered by ${parentName}`.slice(0, 200),
    requestedPlanId: null,
    requestedInterval: null,
    requestedAt: null,
    requestedBy: null,
    requestedAddOns: [] as string[],
  };
}
