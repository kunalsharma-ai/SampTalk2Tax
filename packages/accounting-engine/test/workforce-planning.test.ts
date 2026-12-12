import { describe, expect, it } from "vitest";
import {
  compareWorkforce,
  salaryForecast,
  workforceChangeIssues,
  workforceOptimisation,
  type WorkforceEmployee,
} from "../src/workforce-planning";

const staff: WorkforceEmployee[] = [
  {
    id: "a",
    name: "Asha",
    departmentId: "ops",
    joined: "2024-04-01",
    left: null,
    monthlyGross: "50000",
    employerRate: "0.12",
  },
  {
    id: "b",
    name: "Ravi",
    departmentId: "ops",
    joined: "2025-01-01",
    left: null,
    monthlyGross: "30000",
    employerRate: "0.13",
  },
  {
    id: "c",
    name: "Meera",
    departmentId: "sales",
    joined: "2026-05-15",
    left: null,
    monthlyGross: "40000",
    employerRate: "0",
  },
];

describe("workforce planning (PAY-028, PAY-030, PAY-034)", () => {
  it("validates planned changes", () => {
    expect(
      workforceChangeIssues({
        kind: "HIRE",
        label: "Analyst",
        departmentId: null,
        monthlyGross: "35000",
        month: "2026-06",
        count: 2,
      }),
    ).toEqual([]);
    expect(
      workforceChangeIssues({
        kind: "HIRE",
        label: "",
        departmentId: null,
        monthlyGross: "0",
        month: "2026-6",
        count: 0,
      }),
    ).toHaveLength(4);
    expect(
      workforceChangeIssues(
        { kind: "LEAVER", employeeId: "z", month: "2026-06" },
        new Set(["a"]),
      ),
    ).toEqual(["Choose who leaves"]);
    expect(
      workforceChangeIssues({
        kind: "INCREMENT",
        percent: "150",
        month: "2026-06",
      }),
    ).toEqual(["The increment must be between -50% and 100%"]);
  });

  it("forecasts salary cost from structures, with joiners from their month", () => {
    const f = salaryForecast(staff, [], "2026-04", 3);
    expect(f.months.map((m) => [m.period, m.headcount, m.total])).toEqual([
      ["2026-04", 2, "89900.00"], // 56,000 + 33,900
      ["2026-05", 3, "129900.00"],
      ["2026-06", 3, "129900.00"],
    ]);
    expect(f.months[1]!.byDepartment).toEqual({
      ops: "89900.00",
      sales: "40000.00",
    });
    expect(f.total).toBe("349700.00");
  });

  it("applies hires, leavers and increments from their months", () => {
    const f = salaryForecast(
      staff,
      [
        {
          kind: "HIRE",
          label: "Analyst",
          departmentId: "ops",
          monthlyGross: "20000",
          month: "2026-05",
          count: 2,
        },
        { kind: "LEAVER", employeeId: "b", month: "2026-06" },
        {
          kind: "INCREMENT",
          percent: "10",
          month: "2026-06",
          departmentId: "ops",
        },
      ],
      "2026-04",
      3,
      "0.10",
    );
    // June: Asha 55,000 + 6,600; two analysts 22,000 + 2,200 each; Meera 40,000.
    expect(f.months[2]).toMatchObject({
      headcount: 4,
      gross: "139000.00",
      employerCost: "11000.00",
      total: "150000.00",
    });
    expect(f.months[1]!.headcount).toBe(5);
  });

  it("compares a scenario with the plan and a budget", () => {
    const base = salaryForecast(staff, [], "2026-04", 3);
    const plan = salaryForecast(
      staff,
      [
        {
          kind: "HIRE",
          label: "Rep",
          departmentId: "sales",
          monthlyGross: "30000",
          month: "2026-06",
          count: 1,
        },
      ],
      "2026-04",
      3,
    );
    const c = compareWorkforce(base, plan, "360000");
    expect(c.difference).toBe("30000.00");
    expect(c.budgetVariance).toBe("19700.00");
    expect(c.fitsBudget).toBe(false);
    expect(c.headcountChange).toBe(1);
    expect(c.months[2]).toMatchObject({
      budget: "120000.00",
      overBudget: "39900.00",
    });
  });

  it("suggests where cost can be cut, from posted payroll", () => {
    const team: WorkforceEmployee[] = [
      ...staff,
      {
        id: "d",
        name: "Dev",
        departmentId: "ops",
        joined: "2024-01-01",
        left: null,
        monthlyGross: "90000",
        employerRate: "0.1",
      },
      {
        id: "e",
        name: "Esha",
        departmentId: "tech",
        joined: "2024-01-01",
        left: null,
        monthlyGross: "200000",
        employerRate: "0.1",
      },
    ];
    const history = [
      "2026-01",
      "2026-02",
      "2026-03",
      "2026-04",
      "2026-05",
      "2026-06",
    ].flatMap((p, i) => [
      {
        period: p,
        employeeId: "b",
        gross: i >= 3 ? "40000" : "30000",
        employerCost: "0",
        overtime: i >= 3 ? "10000" : "0",
      },
      {
        period: p,
        employeeId: "a",
        gross: "50000",
        employerCost: "0",
        overtime: "0",
      },
    ]);
    const s = workforceOptimisation(team, history, {
      departmentName: (id) =>
        ({ ops: "Operations", sales: "Sales", tech: "Technology" })[id ?? ""] ??
        "None",
    });
    expect(s.map((x) => x.code)).toEqual([
      "OVERTIME_HEAVY",
      "RISING_COST",
      "COST_PER_HEAD",
      "SALARY_OUTLIER",
    ]);
    expect(s.find((x) => x.code === "OVERTIME_HEAVY")).toMatchObject({
      employeeId: "b",
      monthlySaving: "5000.00",
      severity: "HIGH",
    });
    expect(s.find((x) => x.code === "COST_PER_HEAD")!.title).toBe(
      "Technology costs more per head",
    );
    expect(s.find((x) => x.code === "SALARY_OUTLIER")!.employeeId).toBe("d");
  });
});
