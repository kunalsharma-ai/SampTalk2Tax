import { describe, expect, it } from "vitest";
import { clientProfitability, projectOwners } from "../src";

const customers = [
  {
    name: "Acme Retail",
    revenue12: "1500000.00",
    revenuePrev12: "1200000.00",
    overdue: "60000.00",
    averageDaysLate: 12,
    paidInvoices: 8,
    directCosts: "900000.00",
    projects: ["P-ACME"],
  },
  {
    name: "Bluebird",
    revenue12: "1000000.00",
    revenuePrev12: "1100000.00",
    overdue: "0.00",
    averageDaysLate: 2,
    paidInvoices: 6,
    directCosts: "1100000.00",
    projects: ["P-BLUE"],
  },
  {
    name: "Cobalt",
    revenue12: "500000.00",
    revenuePrev12: "0.00",
    overdue: "0.00",
    averageDaysLate: 45,
    paidInvoices: 2,
    directCosts: null,
  },
];
const base = { currency: "INR", scale: 2, today: "2026-11-15" };

describe("client profitability (VCFO-020)", () => {
  it("gives a project to the client with at least 80% of its revenue, and to nobody when shared", () => {
    const owners = projectOwners([
      { projectId: "p1", clientId: "acme", amount: "900" },
      { projectId: "p1", clientId: "blue", amount: "100" },
      { projectId: "p2", clientId: "acme", amount: "600" },
      { projectId: "p2", clientId: "blue", amount: "400" },
      { projectId: "p3", clientId: "blue", amount: "50" },
      { projectId: "p3", clientId: "blue", amount: "-50" },
      { projectId: "p4", clientId: "cob", amount: "10" },
    ]);
    expect([...owners.entries()].sort()).toEqual([
      ["p1", "acme"],
      ["p4", "cob"],
    ]);
  });

  it("ranks clients by contribution after their own project costs, and names those losing money", () => {
    const r = clientProfitability({ ...base, customers });
    expect(r.title).toBe("Clients by profit, revenue and payment");
    expect(r.verdict).toBe("WATCH");
    expect(r.summary).toContain(
      "the most profitable clients were Acme Retail (₹6,00,000.00, 40.0% margin), Bluebird (₹-1,00,000.00",
    );
    expect(r.summary).toContain("Bluebird cost more than it brought in");
    expect(r.summary).toContain("Costs are known for 83.3% of revenue");
    expect(r.confidence).toBe("HIGH");
    expect(
      r.figures.find((x) => x.label === "Revenue with costs known")!.value,
    ).toBe("83.3");
    expect(r.table!.rows).toEqual([
      expect.objectContaining({
        client: "Acme Retail",
        costs: "900000.00",
        contribution: "600000.00",
        margin: "40.0",
      }),
      expect.objectContaining({
        client: "Bluebird",
        costs: "1100000.00",
        contribution: "-100000.00",
        margin: "-10.0",
      }),
      expect.objectContaining({
        client: "Cobalt",
        costs: null,
        contribution: null,
        margin: null,
      }),
    ]);
    expect(r.actions.map((a) => a.path)).toEqual([
      "/reports/profit-by-dimension?type=PROJECT",
      "/sales/collections",
    ]);
  });

  it("lowers confidence when costs cover only part of the revenue, and falls back to revenue with none", () => {
    const part = clientProfitability({
      ...base,
      customers: [customers[1]!, { ...customers[0]!, directCosts: null }],
    });
    expect(part.confidence).toBe("LOW");
    const half = clientProfitability({
      ...base,
      customers: [customers[0]!, { ...customers[1]!, directCosts: null }],
    });
    expect(half.confidence).toBe("MEDIUM");
    const none = clientProfitability({
      ...base,
      customers: customers.map((c) => ({ ...c, directCosts: null })),
    });
    expect(none.confidence).toBe("LOW");
    expect(none.summary).toContain("not by profit");
    expect(none.table!.columns.map((c) => c.key)).not.toContain("contribution");
  });
});
