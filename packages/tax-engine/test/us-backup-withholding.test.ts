import { describe, expect, it } from "vitest";
import {
  backupWithholdingAmount,
  backupWithholdingFor,
  form945,
  type BackupWithholdingProfile,
} from "../src";

const w9: BackupWithholdingProfile = {
  contactId: "v1",
  classification: "INDIVIDUAL",
  tinType: "SSN",
  tinLast4: "1234",
  w9ReceivedOn: "2026-03-01",
  formKind: "NEC",
  isAttorney: false,
  irsNoticeOn: null,
};

describe("US backup withholding (TAX-037)", () => {
  it("withholds for reportable payees with no W-9, no TIN or an IRS notice, and not for exempt payees", () => {
    expect(backupWithholdingFor(null).status).toBe("NO_DETAILS");
    expect(backupWithholdingFor(w9)).toMatchObject({
      status: "NOT_REQUIRED",
      reason: null,
    });
    expect(
      backupWithholdingFor({ ...w9, w9ReceivedOn: null, tinLast4: null }),
    ).toMatchObject({ status: "WITHHOLD", reason: "NO_W9" });
    expect(backupWithholdingFor({ ...w9, tinLast4: null })).toMatchObject({
      status: "WITHHOLD",
      reason: "NO_TIN",
    });
    expect(
      backupWithholdingFor({ ...w9, irsNoticeOn: "2026-10-05" }),
    ).toMatchObject({
      status: "WITHHOLD",
      reason: "IRS_NOTICE",
      text: expect.stringContaining("2026-10-05"),
    });
    expect(
      backupWithholdingFor({ ...w9, formKind: "NONE", w9ReceivedOn: null })
        .status,
    ).toBe("NOT_REPORTABLE");
    expect(
      backupWithholdingFor({
        ...w9,
        classification: "C_CORPORATION",
        w9ReceivedOn: null,
      }).status,
    ).toBe("EXEMPT");
    expect(
      backupWithholdingFor({
        ...w9,
        classification: "C_CORPORATION",
        isAttorney: true,
        w9ReceivedOn: null,
      }).status,
    ).toBe("WITHHOLD");
    expect(
      backupWithholdingFor({
        ...w9,
        classification: "EXEMPT_PAYEE",
        irsNoticeOn: "2026-10-05",
      }).status,
    ).toBe("EXEMPT");
  });

  it("takes 24% to the cent", () => {
    expect(backupWithholdingAmount("1000.00")).toBe("240.00");
    expect(backupWithholdingAmount("0.10")).toBe("0.02");
    expect(backupWithholdingAmount("333.33")).toBe("80.00");
    expect(() => backupWithholdingAmount("0")).toThrow();
  });

  it("adds up Form 945 by month and payee, with its due dates", () => {
    const r = form945(2026, [
      { contactId: "a", date: "2026-01-15", amount: "240.00" },
      { contactId: "b", date: "2026-01-20", amount: "1200.00" },
      { contactId: "a", date: "2026-11-02", amount: "2000.00" },
      { contactId: "a", date: "2025-12-31", amount: "999.00" },
    ]);
    expect(r).toMatchObject({
      total: "3440.00",
      withholdings: 3,
      dueDate: "2027-02-01",
      dueDateIfDepositedOnTime: "2027-02-10",
      payWithReturn: false,
    });
    expect(r.months[0]).toEqual({ month: "2026-01", amount: "1440.00" });
    expect(r.months[10]).toEqual({ month: "2026-11", amount: "2000.00" });
    expect(r.box4).toEqual([
      { contactId: "a", amount: "2240.00" },
      { contactId: "b", amount: "1200.00" },
    ]);
    expect(
      form945(2026, [{ contactId: "a", date: "2026-05-01", amount: "100.00" }])
        .payWithReturn,
    ).toBe(true);
  });
});
