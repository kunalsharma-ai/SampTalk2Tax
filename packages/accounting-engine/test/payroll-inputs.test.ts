import { describe, expect, it } from "vitest";
import {
  commissionOn,
  overtimeHourlyRate,
  overtimeRulesIssues,
  parseAttendanceCsv,
  predictOvertime,
  resolvePayInput,
} from "../src/payroll-inputs";

describe("overtime and commission (PAY-008, PAY-010)", () => {
  it("pays overtime at twice the ordinary hourly rate by default", () => {
    // 26,000 a month over 26 days of 8 hours = 125 an hour; twice that = 250.
    expect(overtimeHourlyRate("26000").toFixed(2)).toBe("250.00");
    expect(
      overtimeHourlyRate("26000", {
        multiplier: "1.5",
        hoursPerDay: "9",
        daysPerMonth: "26",
      }).toFixed(2),
    ).toBe("166.67");
    expect(
      overtimeRulesIssues({
        multiplier: "0.5",
        hoursPerDay: "25",
        daysPerMonth: "0",
      }),
    ).toHaveLength(3);
  });

  it("works out the amount of an input, or says why not", () => {
    expect(
      resolvePayInput(
        { kind: "OVERTIME", description: "Stock count", hours: "6" },
        { monthlyWages: "26000" },
      ),
    ).toMatchObject({ issues: [] });
    expect(
      resolvePayInput(
        { kind: "OVERTIME", description: "Stock count", hours: "6" },
        { monthlyWages: "26000" },
      ).amount!.toFixed(2),
    ).toBe("1500.00");
    expect(
      resolvePayInput(
        { kind: "OVERTIME", description: "Night", hours: "2.5", rate: "300" },
        { monthlyWages: "1" },
      ).amount!.toFixed(2),
    ).toBe("750.00");
    expect(
      resolvePayInput(
        { kind: "OVERTIME", description: "x", hours: "0" },
        { monthlyWages: "1" },
      ).issues[0],
    ).toMatch(/hours/);
    expect(
      resolvePayInput(
        {
          kind: "COMMISSION",
          description: "March sales",
          base: "480000",
          rate: "2.5",
        },
        { monthlyWages: "1" },
      ).amount!.toFixed(2),
    ).toBe("12000.00");
    expect(
      resolvePayInput(
        { kind: "COMMISSION", description: "x", base: "1000", rate: "120" },
        { monthlyWages: "1" },
      ).issues[0],
    ).toMatch(/percentage/);
    expect(
      resolvePayInput(
        { kind: "INCENTIVE", description: "Target", amount: "5000" },
        { monthlyWages: "1" },
      ).amount!.toFixed(2),
    ).toBe("5000.00");
    expect(
      resolvePayInput(
        { kind: "ARREARS", description: "", amount: "-1" },
        { monthlyWages: "1" },
      ).issues,
    ).toHaveLength(2);
    expect(commissionOn("333.33", "3").toFixed(2)).toBe("10.00");
  });
});

describe("attendance import (PAY-012)", () => {
  it("reads codes, days and overtime with loose headers and reports bad lines", () => {
    const r = parseAttendanceCsv(
      "﻿Employee Code,Days Present,Unpaid absence,OT hours\ne001,24,2,10.5\nE002,26,,\nE003,40,0,0\nE001,1,0,0\n,1,0,0\nE004,20.5,1.5,x\n",
    );
    expect(r.rows).toEqual([
      {
        line: 2,
        code: "E001",
        daysPresent: "24",
        unpaidAbsenceDays: "2",
        overtimeHours: "10.5",
      },
      {
        line: 3,
        code: "E002",
        daysPresent: "26",
        unpaidAbsenceDays: "0",
        overtimeHours: "0",
      },
    ]);
    expect(r.issues).toEqual([
      "Line 4: days present must be whole or half days up to 31",
      "Line 5: E001 appears twice",
      "Line 6: no employee code",
      "Line 7: overtime hours must be a number",
    ]);
    expect(parseAttendanceCsv("name,hours\nA,1").issues).toEqual([
      "No employee code column",
      "No days present column",
    ]);
    expect(parseAttendanceCsv("").issues).toEqual(["The file is empty"]);
  });
});

describe("overtime prediction (PAY-029)", () => {
  it("projects the recent average moved by half the trend, at the latest rate", () => {
    const h = (
      employeeId: string,
      period: string,
      hours: string,
      amount: string,
    ) => ({ employeeId, period, hours, amount });
    const p = predictOvertime([
      h("a", "2026-01", "4", "1000"),
      h("a", "2026-02", "4", "1000"),
      h("a", "2026-03", "4", "1000"),
      h("a", "2026-04", "10", "2500"),
      h("a", "2026-05", "10", "2500"),
      h("a", "2026-06", "10", "2500"),
      h("b", "2026-06", "2", "400"),
    ]);
    const a = p.rows.find((r) => r.employeeId === "a")!;
    expect(a).toMatchObject({
      months: 6,
      averageHours: "7.0",
      predictedHours: "13.0",
      predictedCost: "3250.00",
      trend: "RISING",
    });
    expect(p.rows.find((r) => r.employeeId === "b")).toMatchObject({
      predictedHours: "2.0",
      predictedCost: "400.00",
      trend: "STEADY",
    });
    expect(p.totalCost).toBe("3650.00");
    expect(p.rows[0]!.employeeId).toBe("a");
    const falling = predictOvertime([
      h("c", "2026-01", "10", "1"),
      h("c", "2026-02", "10", "1"),
      h("c", "2026-03", "10", "1"),
      h("c", "2026-04", "0", "0"),
      h("c", "2026-05", "0", "0"),
      h("c", "2026-06", "0", "0"),
    ]);
    expect(falling.rows[0]).toMatchObject({
      predictedHours: "0.0",
      trend: "FALLING",
    });
  });
});
