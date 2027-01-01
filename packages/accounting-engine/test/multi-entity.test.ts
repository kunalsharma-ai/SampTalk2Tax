import { describe, expect, it } from "vitest";
import {
  coveredSubscription,
  coverageRefusal,
  entityLines,
  entityPriceProblems,
  type CoverageFacts,
} from "../src";

const prices = {
  INR: { monthly: "499", annual: "4990" },
  USD: { monthly: "9", annual: "90" },
};
const now = new Date("2027-01-01T00:00:00Z");
const facts = (
  over: {
    parent?: Partial<CoverageFacts["parent"]>;
    child?: Partial<CoverageFacts["child"]>;
    offer?: CoverageFacts["offer"];
    ownsBoth?: boolean;
  } = {},
): CoverageFacts => ({
  parent: {
    orgId: "p",
    status: "ACTIVE",
    underContract: false,
    coveredBy: null,
    covering: 0,
    ...over.parent,
  },
  child: {
    orgId: "c",
    status: "TRIALING",
    paidUntil: null,
    contract: false,
    coveredBy: null,
    covering: 0,
    ...over.child,
  },
  offer:
    over.offer === undefined ? { isActive: true, maxEntities: 2 } : over.offer,
  ownsBoth: over.ownsBoth ?? true,
  now,
});

describe("multi-entity add-ons", () => {
  it("checks the price and the limit", () => {
    expect(entityPriceProblems(prices, 10)).toEqual([]);
    expect(
      entityPriceProblems({ INR: { monthly: "0", annual: "4990.123" } }, 0),
    ).toEqual([
      "INR monthly price must be more than zero, with at most 2 decimals",
      "INR annual price must be more than zero, with at most 2 decimals",
      "A USD price is needed",
      "The most entities per subscription must be a whole number from 1 to 200",
    ]);
  });

  it("prices one line per entity for the interval and currency", () => {
    expect(
      entityLines(
        [
          { orgId: "a", name: "Alpha Branch" },
          { orgId: "b", name: "Beta Pvt Ltd" },
        ],
        prices,
        "INR",
        "ANNUAL",
      ),
    ).toEqual([
      {
        feature: "ENTITY",
        orgId: "a",
        label: "Extra entity: Alpha Branch",
        price: "4990.00",
      },
      {
        feature: "ENTITY",
        orgId: "b",
        label: "Extra entity: Beta Pvt Ltd",
        price: "4990.00",
      },
    ]);
    expect(
      entityLines([{ orgId: "a", name: "A" }], prices, "USD", "MONTHLY")[0]
        .price,
    ).toBe("9.00");
  });

  it("allows a trial or lapsed organisation onto a paid plan of the same owner", () => {
    expect(coverageRefusal(facts())).toBeNull();
    expect(
      coverageRefusal(
        facts({
          parent: { status: "COMPLIMENTARY" },
          child: { status: "ACTIVE", paidUntil: new Date("2026-12-01") },
        }),
      ),
    ).toBeNull();
  });

  it("refuses everything else with a reason", () => {
    const code = (f: CoverageFacts) => coverageRefusal(f)?.code;
    expect(code(facts({ offer: null }))).toBe("ENTITY_ADD_ON_NOT_OFFERED");
    expect(code(facts({ offer: { isActive: false, maxEntities: 5 } }))).toBe(
      "ENTITY_ADD_ON_NOT_OFFERED",
    );
    expect(code(facts({ child: { orgId: "p" } }))).toBe("SAME_ORGANISATION");
    expect(code(facts({ ownsBoth: false }))).toBe("NOT_OWNER_OF_BOTH");
    expect(code(facts({ parent: { coveredBy: "x" } }))).toBe(
      "PARENT_IS_COVERED",
    );
    expect(code(facts({ parent: { status: "TRIALING" } }))).toBe(
      "PAID_PLAN_REQUIRED",
    );
    expect(code(facts({ parent: { status: "CANCELLED" } }))).toBe(
      "PAID_PLAN_REQUIRED",
    );
    expect(code(facts({ parent: { underContract: true } }))).toBe(
      "CONTRACT_IN_FORCE",
    );
    expect(code(facts({ parent: { covering: 2 } }))).toBe("ENTITY_LIMIT");
    expect(coverageRefusal(facts({ child: { coveredBy: "p" } }))?.message).toBe(
      "That organisation is already on this subscription",
    );
    expect(coverageRefusal(facts({ child: { coveredBy: "q" } }))?.message).toBe(
      "That organisation is already on another subscription",
    );
    expect(code(facts({ child: { covering: 1 } }))).toBe("CHILD_COVERS_OTHERS");
    expect(code(facts({ child: { contract: true } }))).toBe(
      "CHILD_UNDER_CONTRACT",
    );
    expect(code(facts({ child: { status: "COMPLIMENTARY" } }))).toBe(
      "CHILD_COMPLIMENTARY",
    );
    expect(
      code(
        facts({
          child: { status: "ACTIVE", paidUntil: new Date("2027-02-01") },
        }),
      ),
    ).toBe("CHILD_HAS_OWN_PLAN");
  });

  it("gives the covered organisation the paying one’s plan, modules and dates, at no price of its own", () => {
    const end = new Date("2027-03-01");
    expect(
      coveredSubscription(
        {
          planId: "plan-1",
          status: "ACTIVE",
          billingInterval: "MONTHLY",
          addOns: ["PAYROLL"],
          currentPeriodStart: now,
          currentPeriodEnd: end,
        },
        "Group Holdings Ltd",
      ),
    ).toMatchObject({
      planId: "plan-1",
      status: "ACTIVE",
      addOns: ["PAYROLL"],
      currentPeriodEnd: end,
      price: "0.00",
      trialEndsAt: null,
      paymentReference: "Covered by Group Holdings Ltd",
      requestedPlanId: null,
    });
  });
});
