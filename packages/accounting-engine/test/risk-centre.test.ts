import { describe, expect, it } from "vitest";
import {
  approvalAnomalies,
  benfordTest,
  leadingDigit,
  payrollAnomalies,
  roundAmountShare,
  supplierConcentration,
  type ApprovalFact,
} from "../src";

describe("transaction patterns", () => {
  it("reads the leading digit and tests amounts against the first-digit law", () => {
    expect([
      leadingDigit("0.0045"),
      leadingDigit("-930.5"),
      leadingDigit("0"),
    ]).toEqual([4, 9, null]);
    // A Benford-shaped sample of 1000 amounts conforms closely.
    const ideal = [301, 176, 125, 97, 79, 67, 58, 51, 46].flatMap((n, i) =>
      Array.from(
        { length: n },
        (_, k) => `${i + 1}${String(k).padStart(3, "0")}.00`,
      ),
    );
    const r = benfordTest(ideal);
    expect(r.count).toBe(1000);
    expect(r.conformity).toBe("CLOSE");
    // Too many amounts starting with 9 (just under a 10,000 limit, say) do not.
    const skewed = [
      ...ideal.slice(0, 700),
      ...Array.from({ length: 300 }, () => "9800.00"),
    ];
    const s = benfordTest(skewed);
    expect(s.conformity).toBe("NONCONFORMITY");
    expect(s.excess[0]).toBe(9);
    expect(benfordTest(["1", "2"]).conformity).toBe("TOO_FEW");
  });

  it("counts round amounts among the larger ones", () => {
    expect(
      roundAmountShare(["50000", "12345.67", "20000.00", "999", "15500"]),
    ).toEqual({ considered: 4, round: 2, share: "50.0" });
    expect(roundAmountShare(["5"]).share).toBeNull();
  });
});

describe("payroll anomalies", () => {
  it("finds pay after leaving or before joining, jumps in pay and two records with one name", () => {
    const slip = (
      employeeId: string,
      name: string,
      period: string,
      gross: string,
    ) => ({ employeeId, name, period, gross });
    const r = payrollAnomalies(
      [
        slip("a", "Asha Rao", "2026-06", "50000"),
        slip("a", "Asha Rao", "2026-07", "50000"),
        slip("a", "Asha Rao", "2026-08", "50000"),
        slip("a", "Asha Rao", "2026-09", "70000"),
        slip("b", "Ravi K", "2026-09", "30000"),
        slip("c", "Meena S", "2026-08", "40000"),
        slip("d", "meena  s", "2026-08", "40000"),
      ],
      [
        { id: "a", name: "Asha Rao", joined: "2025-01-01", left: null },
        { id: "b", name: "Ravi K", joined: "2025-01-01", left: "2026-08-15" },
        { id: "c", name: "Meena S", joined: "2026-09-01", left: null },
        { id: "d", name: "Meena S", joined: "2026-01-01", left: null },
      ],
    );
    expect(r.map((x) => [x.kind, x.employeeId, x.period])).toEqual([
      ["PAY_JUMP", "a", "2026-09"],
      ["PAID_AFTER_LEAVING", "b", "2026-09"],
      ["PAID_BEFORE_JOINING", "c", "2026-08"],
      ["SAME_NAME", "c", "2026-08"],
      ["SAME_NAME", "d", "2026-08"],
    ]);
    expect(r[0]!.reason).toBe(
      "Gross pay 40% above the average of the 3 months before.",
    );
  });
});

describe("approval anomalies", () => {
  const base = (o: Partial<ApprovalFact>): ApprovalFact => ({
    id: "x",
    label: "Bill B-1",
    total: "1000",
    requestedById: "u1",
    decidedById: "u2",
    approverIds: ["u2"],
    requestedAt: "2026-09-01T05:00:00Z",
    decidedAt: "2026-09-01T06:00:00Z",
    status: "APPROVED",
    thresholds: ["50000"],
    ...o,
  });
  it("finds self approval, quick and late decisions, totals just under a threshold and one approver for one requester", () => {
    const r = approvalAnomalies([
      base({ id: "1", approverIds: ["u1"], decidedById: "u1" }),
      base({ id: "2", decidedAt: "2026-09-01T05:00:20Z" }),
      // 17:00 UTC is 22:30 in India.
      base({ id: "3", decidedAt: "2026-09-01T17:00:00Z" }),
      base({
        id: "4",
        total: "48500",
        status: "PENDING",
        decidedAt: null,
        decidedById: null,
        approverIds: [],
      }),
    ]);
    expect(r.map((x) => [x.kind, x.requestId])).toEqual([
      ["SELF_APPROVED", "1"],
      ["QUICK", "2"],
      ["OFF_HOURS", "3"],
      ["JUST_BELOW_THRESHOLD", "4"],
    ]);
    expect(r[2]!.reason).toBe("Approved at 22:30.");
    const pair = approvalAnomalies(
      Array.from({ length: 6 }, (_, i) =>
        base({ id: `p${i}`, requestedById: "r", approverIds: ["a"] }),
      ),
    );
    expect(pair).toEqual([
      {
        kind: "SAME_PAIR",
        requestId: null,
        label: "6 of 6 requests",
        severity: "WARNING",
        reason: "One approver decided 100% of one person's requests.",
        people: ["r", "a"],
      },
    ]);
  });
});

describe("supplier concentration", () => {
  it("measures the top shares and the HHI", () => {
    const r = supplierConcentration([
      { id: "a", name: "A", amount: "50" },
      { id: "b", name: "B", amount: "30" },
      { id: "c", name: "C", amount: "20" },
      { id: "d", name: "D", amount: "-5" },
    ]);
    expect(r).toMatchObject({
      total: "100.00",
      suppliers: 3,
      topShare: "50.0",
      top3Share: "100.0",
      hhi: "3800",
      level: "HIGH",
    });
    expect(
      supplierConcentration(
        Array.from({ length: 10 }, (_, i) => ({
          id: `${i}`,
          name: `${i}`,
          amount: "10",
        })),
      ).level,
    ).toBe("LOW");
    expect(supplierConcentration([]).level).toBe("LOW");
  });
});
