import { D } from "./money";

/**
 * Vendor contract renewals (PROC-015, PROC-030). A contract coming to its end needs a decision in
 * time: renew it (a new contract from the day after, usually with changed prices) or record that it
 * will not be renewed. Contracts that end with neither have lapsed: bills after the end are no
 * longer checked against any terms.
 */

/** Days before the end from which a renewal is due, unless set otherwise. */
export const RENEWAL_WINDOW_DAYS = 60;
/** Ended contracts without a decision are listed for this many days after the end. */
export const LAPSED_LOOKBACK_DAYS = 90;

export type VendorRenewalState =
  | "NOT_DUE"
  | "DUE"
  | "LAPSED"
  | "RENEWED"
  | "NOT_RENEWING"
  | "TERMINATED";

export interface VendorRenewalInput {
  startDate: string;
  endDate: string;
  status: "ACTIVE" | "TERMINATED";
  /** Recorded when someone decided not to renew. */
  notRenewing: boolean;
  /** A contract for the same vendor that renews this one, if any. */
  renewedBy: { reference: string; startDate: string } | null;
}

export interface VendorRenewalView {
  state: VendorRenewalState;
  /** Days from today to the last day; negative once ended. */
  daysLeft: number;
  /** The first day of the renewal window. */
  dueFrom: string;
}

const DAY = 86_400_000;
const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const shift = (iso: string, n: number) =>
  new Date(day(iso) + n * DAY).toISOString().slice(0, 10);

/** Where a contract stands on renewal today. */
export function vendorRenewalState(
  c: VendorRenewalInput,
  today: string,
  windowDays = RENEWAL_WINDOW_DAYS,
): VendorRenewalView {
  const daysLeft = Math.round((day(c.endDate) - day(today)) / DAY); // not money
  const dueFrom = shift(c.endDate, -windowDays);
  const state: VendorRenewalState =
    c.status === "TERMINATED"
      ? "TERMINATED"
      : c.renewedBy
        ? "RENEWED"
        : c.notRenewing
          ? "NOT_RENEWING"
          : today > c.endDate
            ? "LAPSED"
            : today >= dueFrom
              ? "DUE"
              : "NOT_DUE";
  return { state, daysLeft, dueFrom };
}

/** Whether a contract belongs on the renewals list today. */
export function onVendorRenewalList(
  c: VendorRenewalInput,
  today: string,
  windowDays = RENEWAL_WINDOW_DAYS,
): boolean {
  const v = vendorRenewalState(c, today, windowDays);
  if (v.state === "TERMINATED" || v.state === "NOT_DUE") return false;
  return today <= c.endDate || today <= shift(c.endDate, LAPSED_LOOKBACK_DAYS);
}

/** The renewed price list: each unit price changed by a percentage, rounded to 2 places. */
export function renewedPrices<T extends { unitPrice: string }>(
  prices: readonly T[],
  changePercent: string,
): (T & { previousUnitPrice: string })[] {
  const factor = new D(changePercent).div(100).plus(1);
  return prices.map((p) => ({
    ...p,
    previousUnitPrice: p.unitPrice,
    unitPrice: new D(p.unitPrice).times(factor).toDecimalPlaces(2).toFixed(),
  }));
}

/** Problems with renewing: what is wrong, in plain words; empty when it can go ahead. */
export function vendorRenewalIssues(
  c: Pick<VendorRenewalInput, "status" | "endDate" | "renewedBy">,
  input: { endDate: string; changePercent?: string | null },
): string[] {
  const issues: string[] = [];
  if (c.status === "TERMINATED")
    issues.push("A terminated contract cannot be renewed; record a new one");
  if (c.renewedBy) issues.push(`Already renewed by ${c.renewedBy.reference}`);
  const start = shift(c.endDate, 1);
  if (input.endDate < start)
    issues.push(`The renewal starts on ${start}; it must end on or after that`);
  if (input.changePercent != null) {
    if (!/^-?\d{1,3}(\.\d{1,2})?$/.test(input.changePercent))
      issues.push("Give the price change as a percentage such as 5 or -2.5");
    else if (new D(input.changePercent).lte(-100))
      issues.push("A price change must leave prices above zero");
  }
  return issues;
}

/** The first day of a renewal: the day after the old contract ends. */
export function renewalStart(endDate: string): string {
  return shift(endDate, 1);
}
