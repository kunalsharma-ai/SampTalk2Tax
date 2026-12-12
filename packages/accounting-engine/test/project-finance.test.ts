import { describe, expect, it } from "vitest";
import {
  projectBudgetWarnings,
  projectForecast,
  projectMilestoneIssues,
  revenueLeakage,
  timeEntryIssues,
  timeSummary,
} from "../src/project-finance";

describe("time and resource costs", () => {
  it("checks a time entry", () => {
    expect(
      timeEntryIssues(
        {
          date: "2026-05-02",
          hours: "25",
          costRate: "x",
          billable: true,
          billRate: "0",
        },
        "2026-05-01",
      ),
    ).toEqual([
      "Time cannot be recorded for a future date",
      "Give the hours worked, from 0.01 to 24",
      "Give the cost of an hour, such as 800",
      "Give the rate an hour is billed at",
    ]);
    expect(
      timeEntryIssues(
        { date: "2026-05-01", hours: "7.5", costRate: "800", billable: false },
        "2026-05-01",
      ),
    ).toEqual([]);
  });

  it("totals cost, billable value and what is unbilled", () => {
    const s = timeSummary(
      [
        {
          date: "2026-05-01",
          hours: "8",
          costRate: "800",
          billRate: "2000",
          billable: true,
          costPosted: true,
          invoiced: true,
        },
        {
          date: "2026-05-02",
          hours: "6",
          costRate: "800",
          billRate: "2000",
          billable: true,
          costPosted: false,
          invoiced: false,
        },
        {
          date: "2026-05-02",
          hours: "2",
          costRate: "800",
          billRate: null,
          billable: false,
          costPosted: false,
          invoiced: false,
        },
      ],
      2,
    );
    expect(
      [
        s.hours,
        s.billableHours,
        s.cost,
        s.costToPost,
        s.billableValue,
        s.unbilled,
        s.billableShare,
      ].map((x) => x!.toFixed()),
    ).toEqual(["16", "14", "12800", "6400", "28000", "12000", "87.5"]);
  });
});

describe("milestones", () => {
  it("checks a milestone", () => {
    expect(
      projectMilestoneIssues({ name: "", amount: "0", dueDate: "May" }),
    ).toEqual([
      "Name the milestone, such as Design approved",
      "Give the amount billed at the milestone",
      "Use a due date like 2026-04-01",
    ]);
  });
});

describe("forecast", () => {
  it("forecasts cost at completion from the budget left and from the trend", () => {
    const f = projectForecast(
      {
        expectedRevenue: "150000",
        budget: "100000",
        costToDate: "60000",
        revenueToDate: "50000",
        budgetLeft: ["30000", "-5000", "0"],
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        asOf: "2026-07-01",
      },
      2,
    );
    expect(f.estimatedMargin?.toFixed()).toBe("50000");
    expect(f.costAtCompletion.toFixed()).toBe("90000");
    expect(f.elapsedPercent?.toFixed()).toBe("49.7");
    // 60,000 over 181 of 364 days → 120,662.98
    expect(f.trendCostAtCompletion?.toFixed(2)).toBe("120662.98");
    expect(f.forecastMargin?.toFixed(2)).toBe("29337.02");
    expect(f.spentPercent?.toFixed()).toBe("60");
    expect(f.overrun).toBeNull();
    const g = projectForecast(
      {
        expectedRevenue: null,
        budget: "1000",
        costToDate: "900",
        revenueToDate: "0",
        budgetLeft: ["300"],
        startDate: null,
        endDate: null,
        asOf: "2026-07-01",
      },
      2,
    );
    expect([
      g.costAtCompletion.toFixed(),
      g.overrun?.toFixed(),
      g.forecastMargin,
      g.trendCostAtCompletion,
    ]).toEqual(["1200", "200", null, null]);
  });
});

describe("revenue leakage and budget warnings", () => {
  it("finds billable work slipping through", () => {
    const f = revenueLeakage({
      asOf: "2026-06-30",
      graceDays: 30,
      unbilledTime: [
        { date: "2026-05-01", value: "4000" },
        { date: "2026-05-20", value: "1000" },
        { date: "2026-06-20", value: "9999" },
      ],
      milestones: [
        {
          name: "Design",
          amount: "20000",
          dueDate: "2026-05-01",
          status: "REACHED",
          invoicePosted: null,
        },
        {
          name: "Build",
          amount: "50000",
          dueDate: "2026-06-01",
          status: "PLANNED",
          invoicePosted: null,
        },
        {
          name: "Kick-off",
          amount: "10000",
          dueDate: null,
          status: "INVOICED",
          invoicePosted: false,
        },
        {
          name: "Go-live",
          amount: "30000",
          dueDate: "2026-09-01",
          status: "PLANNED",
          invoicePosted: null,
        },
      ],
      overBudget: "2500",
    });
    expect(f.map((x) => [x.kind, x.amount.toFixed()])).toEqual([
      ["UNBILLED_TIME", "5000"],
      ["MILESTONE_NOT_INVOICED", "20000"],
      ["MILESTONE_OVERDUE", "50000"],
      ["DRAFT_NOT_POSTED", "10000"],
      ["COST_NOT_RECOVERED", "2500"],
    ]);
    expect(f[0].detail).toBe(
      "Billable time since 2026-05-01 has not been invoiced",
    );
  });

  it("warns as a category nears its budget", () => {
    const w = projectBudgetWarnings(
      [
        { category: "LABOUR", budget: "1000", actual: "950" },
        { category: "MATERIALS", budget: "1000", actual: "1200" },
        { category: "OVERHEAD", budget: "1000", actual: "100" },
        { category: "OTHER", budget: "0", actual: "50" },
      ],
      90,
    );
    expect(w.map((x) => [x.category, x.usedPercent.toFixed(), x.over])).toEqual(
      [
        ["LABOUR", "95", false],
        ["MATERIALS", "120", true],
      ],
    );
  });
});
