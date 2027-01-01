import { D } from "@talk2tax/accounting-engine";
import { nextWeekday, type VendorTaxProfile } from "./information-returns";

/**
 * US backup withholding (TAX-037, IRC section 3406): a business must withhold 24% of a reportable
 * payment when the payee has not given a taxpayer identification number (TIN), or when the IRS
 * has sent a notice (a "B notice" or notice of an incorrect TIN) saying to. The tax withheld goes
 * on the payee's 1099 (box 4) and on the business's annual Form 945.
 *
 * Written from IRS Publication 1281, the Form 945 instructions and the General Instructions for
 * Certain Information Returns as known on US_BACKUP_WITHHOLDING_CHECKED_ON. It needs review by a
 * US tax adviser before anyone relies on it. Talk2Tax files nothing with the IRS.
 */
export const US_BACKUP_WITHHOLDING_CHECKED_ON = "2027-01-01";

/** The backup withholding rate since 2018 (the fourth lowest individual rate). */
export const BACKUP_WITHHOLDING_RATE = "24";

/** Below this much for the year, the Form 945 tax can be paid with the return instead of deposited. */
export const FORM_945_PAY_WITH_RETURN_BELOW = "2500";

export type BackupWithholdingReason = "NO_W9" | "NO_TIN" | "IRS_NOTICE";
export type BackupWithholdingStatus =
  "WITHHOLD" | "NOT_REQUIRED" | "EXEMPT" | "NOT_REPORTABLE" | "NO_DETAILS";

export const BACKUP_WITHHOLDING_REASON_LABEL: Readonly<
  Record<BackupWithholdingReason, string>
> = {
  NO_W9: "No W-9 received",
  NO_TIN: "The W-9 gave no taxpayer number",
  IRS_NOTICE: "The IRS sent a notice (B notice or incorrect TIN)",
};

export interface BackupWithholdingProfile extends VendorTaxProfile {
  /** The day the IRS notice that this payee's TIN is missing or incorrect arrived, while it stands. */
  irsNoticeOn: string | null;
}

/**
 * Whether payments to a vendor must have backup withholding taken, and why. Vendors with no W-9
 * details recorded cannot be judged: record what they supply (or that no W-9 came) first.
 */
export function backupWithholdingFor(
  profile: BackupWithholdingProfile | null,
): {
  status: BackupWithholdingStatus;
  reason: BackupWithholdingReason | null;
  text: string;
} {
  if (!profile)
    return {
      status: "NO_DETAILS",
      reason: null,
      text: "Record the W-9 details (or that none came) to decide",
    };
  if (profile.formKind === "NONE")
    return {
      status: "NOT_REPORTABLE",
      reason: null,
      text: "Payments for goods are not reportable, so no backup withholding",
    };
  const corporate = [
    "C_CORPORATION",
    "S_CORPORATION",
    "LLC_C",
    "LLC_S",
  ].includes(profile.classification);
  if (profile.classification === "EXEMPT_PAYEE")
    return { status: "EXEMPT", reason: null, text: "Exempt payee" };
  if (corporate && !profile.isAttorney)
    return {
      status: "EXEMPT",
      reason: null,
      text: "Corporations are exempt payees (except for legal services)",
    };
  if (profile.irsNoticeOn)
    return {
      status: "WITHHOLD",
      reason: "IRS_NOTICE",
      text: `${BACKUP_WITHHOLDING_REASON_LABEL.IRS_NOTICE}, received ${profile.irsNoticeOn}`,
    };
  if (!profile.w9ReceivedOn)
    return {
      status: "WITHHOLD",
      reason: "NO_W9",
      text: BACKUP_WITHHOLDING_REASON_LABEL.NO_W9,
    };
  if (!profile.tinLast4)
    return {
      status: "WITHHOLD",
      reason: "NO_TIN",
      text: BACKUP_WITHHOLDING_REASON_LABEL.NO_TIN,
    };
  return {
    status: "NOT_REQUIRED",
    reason: null,
    text: "W-9 with a taxpayer number on file",
  };
}

/** 24% of the payment, to the cent (half away from zero). */
export function backupWithholdingAmount(gross: string): string {
  const g = new D(gross);
  if (!g.isFinite() || g.lessThanOrEqualTo(0))
    throw new Error("The payment must be more than zero");
  return g
    .times(BACKUP_WITHHOLDING_RATE)
    .dividedBy(100)
    .toDecimalPlaces(2, D.ROUND_HALF_UP)
    .toFixed(2);
}

export interface BackupWithholdingFact {
  contactId: string;
  date: string;
  amount: string;
}

/**
 * Form 945 for a calendar year: the backup withholding taken, by month and by payee (each payee's
 * 1099 box 4), when the return is due, and whether the tax can be paid with it (under $2,500 for
 * the year) or must be deposited on the monthly or semiweekly schedule.
 */
export function form945(year: number, facts: BackupWithholdingFact[]) {
  const inYear = facts.filter((f) => f.date.startsWith(`${year}-`));
  const total = inYear.reduce((s, f) => s.plus(f.amount), new D(0));
  const months = Array.from({ length: 12 }, (_, i) => {
    const key = `${year}-${String(i + 1).padStart(2, "0")}`;
    return {
      month: key,
      amount: inYear
        .filter((f) => f.date.startsWith(key))
        .reduce((s, f) => s.plus(f.amount), new D(0))
        .toFixed(2),
    };
  });
  const perPayee = new Map<string, InstanceType<typeof D>>();
  for (const f of inYear)
    perPayee.set(
      f.contactId,
      (perPayee.get(f.contactId) ?? new D(0)).plus(f.amount),
    );
  const payWithReturn = total.lessThan(FORM_945_PAY_WITH_RETURN_BELOW);
  return {
    year,
    total: total.toFixed(2),
    withholdings: inYear.length,
    months,
    box4: [...perPayee.entries()].map(([contactId, amount]) => ({
      contactId,
      amount: amount.toFixed(2),
    })),
    dueDate: nextWeekday(`${year + 1}-01-31`),
    /** If every deposit was made on time and in full, the return may be filed by 10 February. */
    dueDateIfDepositedOnTime: nextWeekday(`${year + 1}-02-10`),
    payWithReturn,
    depositNote: payWithReturn
      ? "Under $2,500 for the year: the tax can be paid with Form 945."
      : "Deposit the tax through EFTPS on your monthly or semiweekly schedule; see the Form 945 instructions.",
  };
}
