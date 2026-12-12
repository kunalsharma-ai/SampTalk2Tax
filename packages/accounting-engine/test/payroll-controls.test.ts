import { describe, expect, it } from "vitest";
import {
  allocatePayrollCost,
  payrollAllocationIssues,
  payrollAnalysis,
  payrollChecks,
  payRunFingerprint,
  remittanceDueDate,
  splitPayrollAmount,
  unpaidRemittances,
  type CheckEmployee,
  type CheckSlip,
  type PayrollAnalysisRun,
} from "../src/payroll-controls";

describe("payroll cost allocation (PAY-020)", () => {
  it("refuses splits that do not add up to 100 or repeat", () => {
    expect(payrollAllocationIssues([])).toHaveLength(1);
    expect(
      payrollAllocationIssues([
        { departmentId: "d1", projectId: null, percent: "60" },
        { departmentId: "d2", projectId: null, percent: "30" },
      ]),
    ).toEqual(["The shares add up to 90%, not 100%"]);
    expect(
      payrollAllocationIssues([
        { departmentId: "d1", projectId: null, percent: "50" },
        { departmentId: "d1", projectId: null, percent: "50" },
      ])[0],
    ).toMatch(/same department/);
    expect(
      payrollAllocationIssues([
        { departmentId: null, projectId: null, percent: "100" },
      ])[0],
    ).toMatch(/choose a department/);
    expect(
      payrollAllocationIssues([
        { departmentId: "d1", projectId: null, percent: "33.33" },
        { departmentId: "d2", projectId: "p1", percent: "66.67" },
      ]),
    ).toEqual([]);
  });

  it("splits an amount exactly, the last part taking the rounding", () => {
    const parts = splitPayrollAmount("100.00", [
      { departmentId: "a", projectId: null, percent: "33.33" },
      { departmentId: "b", projectId: null, percent: "33.33" },
      { departmentId: "c", projectId: null, percent: "33.34" },
    ]);
    expect(parts.map((p) => p.amount.toFixed(2))).toEqual([
      "33.33",
      "33.33",
      "33.34",
    ]);
    const odd = splitPayrollAmount("0.05", [
      { departmentId: "a", projectId: null, percent: "50" },
      { departmentId: "b", projectId: null, percent: "50" },
    ]);
    expect(odd[0]!.amount.plus(odd[1]!.amount).toFixed(2)).toBe("0.05");
    expect(splitPayrollAmount("10", [])).toEqual([
      { departmentId: null, projectId: null, amount: expect.anything() },
    ]);
  });

  it("sums gross and employer cost by department and project over employees", () => {
    const r = allocatePayrollCost(
      [
        { employeeId: "e1", gross: "50000", employerContribution: "3600" },
        { employeeId: "e2", gross: "30000", employerContribution: "1800" },
        { employeeId: "e3", gross: "20000", employerContribution: "0" },
      ],
      new Map([
        [
          "e1",
          [
            { departmentId: "sales", projectId: null, percent: "60" },
            { departmentId: "ops", projectId: "p1", percent: "40" },
          ],
        ],
        ["e2", [{ departmentId: "sales", projectId: null, percent: "100" }]],
      ]),
    );
    expect(
      r.gross.map((g) => [g.departmentId, g.projectId, g.amount.toFixed(2)]),
    ).toEqual([
      ["ops", "p1", "20000.00"],
      ["sales", null, "60000.00"],
      [null, null, "20000.00"],
    ]);
    const total = r.employer.reduce(
      (s, x) => s.plus(x.amount),
      r.employer[0]!.amount.minus(r.employer[0]!.amount),
    );
    expect(total.toFixed(2)).toBe("5400.00");
  });
});

describe("payroll analysis (PAY-021, PAY-022)", () => {
  it("shares cost and people by department and by project, per month", () => {
    const runs: PayrollAnalysisRun[] = [
      {
        period: "2026-04",
        slips: [
          { employeeId: "e1", gross: "1000", employerCost: "1100" },
          { employeeId: "e2", gross: "500", employerCost: "550" },
        ],
        allocation: {
          e1: [
            { departmentId: "A", projectId: "P", percent: "50" },
            { departmentId: "A", projectId: "Q", percent: "25" },
            { departmentId: "B", projectId: null, percent: "25" },
          ],
        },
      },
      {
        period: "2026-05",
        slips: [{ employeeId: "e1", gross: "1000", employerCost: "1100" }],
        allocation: {},
      },
    ];
    const d = payrollAnalysis(runs, "DEPARTMENT");
    expect(d.periods).toEqual(["2026-04", "2026-05"]);
    expect(d.total).toEqual({ gross: "2500.00", employerCost: "2750.00" });
    const a = d.rows.find((r) => r.key === "A")!;
    expect(a.byPeriod["2026-04"]).toEqual({
      gross: "750.00",
      employerCost: "825.00",
      people: "0.75",
    });
    const none = d.rows.find((r) => r.key === null)!;
    expect(none.employerCost).toBe("1650.00");
    expect(none.byPeriod["2026-05"]!.people).toBe("1");
    expect(d.rows[0]!.key).toBe(null);
    const p = payrollAnalysis(runs, "PROJECT");
    expect(p.rows.find((r) => r.key === "P")!.gross).toBe("500.00");
    expect(p.rows.find((r) => r.key === "Q")!.gross).toBe("250.00");
    expect(p.rows.find((r) => r.key === null)!.gross).toBe("1750.00");
  });
});

describe("pay run approval fingerprint (PAY-019)", () => {
  it("is stable in any order and changes when any figure changes", () => {
    const a = [
      {
        employeeId: "b",
        gross: "100",
        net: "90",
        tds: "0",
        employerCost: "110",
      },
      {
        employeeId: "a",
        gross: "200.0",
        net: "180",
        tds: "5",
        employerCost: "220",
      },
    ];
    expect(payRunFingerprint(a)).toBe(payRunFingerprint([...a].reverse()));
    expect(payRunFingerprint(a)).toBe(
      payRunFingerprint(
        a.map((s) => ({ ...s, gross: new Number(s.gross).toString() })),
      ),
    );
    expect(payRunFingerprint(a)).not.toBe(
      payRunFingerprint([a[0]!, { ...a[1]!, net: "181" }]),
    );
  });
});

describe("pay run checks (PAY-027, PAY-031, PAY-032)", () => {
  const slip = (
    employeeId: string,
    net: string,
    x: Partial<CheckSlip> = {},
  ): CheckSlip => ({
    employeeId,
    gross: net,
    net,
    tds: "0",
    oneOffs: "0",
    pfMember: false,
    esiCovered: false,
    ...x,
  });
  const emp = (id: string, x: Partial<CheckEmployee> = {}): CheckEmployee => ({
    id,
    name: id.toUpperCase(),
    pan: `ABCDE${id.padStart(4, "0").slice(-4)}F`,
    uan: "1",
    esiNumber: "1",
    bankAccountNumber: `1000${id}`,
    dateOfLeaving: null,
    ...x,
  });

  it("flags anomalies against last month", () => {
    const checks = payrollChecks({
      period: "2026-06",
      previous: [
        slip("a", "50000", { tds: "2000" }),
        slip("b", "40000"),
        slip("c", "30000"),
        slip("g", "1000"),
      ],
      slips: [
        slip("a", "50000", { tds: "0" }),
        slip("b", "90000"),
        slip("d", "20000"),
        slip("e", "0"),
        slip("f", "60000", { oneOffs: "40000" }),
      ],
      employees: [
        emp("a"),
        emp("b"),
        emp("c"),
        emp("d"),
        emp("e"),
        emp("f"),
        emp("g", { dateOfLeaving: "2026-05-31" }),
      ],
    });
    const codes = checks.map((c) => `${c.code}:${c.employeeIds.join(",")}`);
    expect(codes).toContain("NET_PAY_CHANGE:b");
    expect(checks.find((c) => c.code === "NET_PAY_CHANGE")!.severity).toBe(
      "HIGH",
    );
    expect(codes).toContain("TDS_STOPPED:a");
    expect(codes).toContain("MISSING_FROM_RUN:c");
    expect(codes).not.toContain("MISSING_FROM_RUN:g");
    expect(codes).toContain("NEW_IN_RUN:d");
    expect(codes).toContain("ZERO_NET_PAY:e");
    expect(codes).toContain("LARGE_ONE_OFF:f");
  });

  it("finds duplicates and missing records, never showing a full account number", () => {
    const checks = payrollChecks({
      period: "2026-06",
      previous: null,
      slips: [
        slip("a", "100", { tds: "10" }),
        slip("b", "100", { pfMember: true, esiCovered: true }),
        slip("c", "100"),
        slip("d", "100"),
      ],
      employees: [
        emp("a", { pan: null, bankAccountNumber: "1234 5678 9012" }),
        emp("b", {
          uan: null,
          esiNumber: null,
          bankAccountNumber: "123456789012",
        }),
        emp("c", { pan: "PANXX1234Q" }),
        emp("d", {
          pan: "panxx1234q",
          bankAccountNumber: null,
          dateOfLeaving: "2026-04-30",
        }),
      ],
      otherRunsSameMonth: ["c"],
    });
    const by = (code: string) => checks.filter((c) => c.code === code);
    expect(by("SHARED_BANK_ACCOUNT")[0]!.employeeIds).toEqual(["a", "b"]);
    expect(by("SHARED_BANK_ACCOUNT")[0]!.message).toContain("…9012");
    expect(JSON.stringify(checks)).not.toContain("12345678");
    expect(by("SHARED_PAN")[0]!.employeeIds).toEqual(["c", "d"]);
    expect(by("SAME_EMPLOYEE_TWICE")[0]!.employeeIds).toEqual(["c"]);
    expect(by("MISSING_PAN")[0]!.severity).toBe("HIGH");
    expect(by("MISSING_UAN")).toHaveLength(1);
    expect(by("MISSING_ESI_NUMBER")).toHaveLength(1);
    expect(by("MISSING_BANK_ACCOUNT")[0]!.employeeIds).toEqual(["d"]);
    expect(by("PAID_AFTER_LEAVING")[0]!.employeeIds).toEqual(["d"]);
    expect(checks[0]!.severity).toBe("HIGH");
    expect(by("NEW_IN_RUN")).toHaveLength(0);
  });
});

describe("statutory remittances (PAY-032)", () => {
  it("dates PF, ESI and TDS and finds what is unpaid", () => {
    expect(remittanceDueDate("PF", "2026-12")).toBe("2027-01-15");
    expect(remittanceDueDate("ESI", "2026-05")).toBe("2026-06-15");
    expect(remittanceDueDate("TDS", "2026-05")).toBe("2026-06-07");
    expect(remittanceDueDate("TDS", "2027-03")).toBe("2027-04-30");
    const due = unpaidRemittances(
      [
        {
          runId: "r1",
          period: "2026-05",
          amounts: { TDS: "100", PF: "200", ESI: "0" },
          paid: ["PF"],
        },
        {
          runId: "r2",
          period: "2026-06",
          amounts: { TDS: "100", PF: "200" },
          paid: [],
        },
      ],
      "2026-07-10",
    );
    expect(
      unpaidRemittances(
        [{ runId: "r", period: "2026-06", amounts: { PF: "1" }, paid: [] }],
        "2026-06-30",
      )[0]!.state,
    ).toBe("UPCOMING");
    expect(
      due.map((d) => `${d.period}:${d.liability}:${d.state}:${d.daysLate}`),
    ).toEqual([
      "2026-05:TDS:OVERDUE:33",
      "2026-06:TDS:OVERDUE:3",
      "2026-06:PF:DUE_SOON:0",
    ]);
  });
});
