/**
 * Bank account verification (INTG-005): a vendor's Indian bank account checked with the bank
 * through a verification provider (a "penny drop": a small credit that returns the name the bank
 * holds for the account). The result is evidence for the person verifying the details, never a
 * verification by itself: the four-eyes check on bank detail changes still applies.
 */

export const BANK_VERIFICATION_PROVIDERS = ["RAZORPAYX"] as const;
export type BankVerificationProvider =
  (typeof BANK_VERIFICATION_PROVIDERS)[number];
export const BANK_VERIFICATION_PROVIDER_NAME: Readonly<
  Record<BankVerificationProvider, string>
> = Object.freeze({ RAZORPAYX: "RazorpayX account validation" });

export type BankVerificationStatus =
  "PENDING" | "ACTIVE" | "INVALID" | "FAILED";
export const BANK_VERIFICATION_STATUS_LABEL: Readonly<
  Record<BankVerificationStatus, string>
> = Object.freeze({
  PENDING: "Waiting for the bank",
  ACTIVE: "Account is active",
  INVALID: "Account is not valid",
  FAILED: "Could not be checked",
});

export type NameMatch = "MATCH" | "PARTIAL" | "MISMATCH";
export const NAME_MATCH_LABEL: Readonly<Record<NameMatch, string>> =
  Object.freeze({
    MATCH: "Name matches",
    PARTIAL: "Name partly matches",
    MISMATCH: "Name does not match",
  });

/** Words that say what kind of business it is, not who: left out when comparing names. */
const NOISE = new Set([
  "m",
  "s",
  "ms",
  "mr",
  "mrs",
  "shri",
  "smt",
  "dr",
  "pvt",
  "private",
  "ltd",
  "limited",
  "llp",
  "co",
  "company",
  "corp",
  "corporation",
  "inc",
  "and",
  "the",
  "of",
  "opc",
  "india",
  "enterprises",
  "enterprise",
]);

function words(name: string): string[] {
  let clean = "";
  for (const c of name.toLowerCase())
    clean += (c >= "a" && c <= "z") || (c >= "0" && c <= "9") ? c : " ";
  return clean.split(" ").filter((w) => w && !NOISE.has(w));
}

/**
 * How the name the bank holds compares with the account holder entered: the share of the entered
 * name's words found in the bank's name (initials count against a word they start). Every word
 * found is a match; at least half is a partial match.
 */
export function registeredNameMatch(
  entered: string,
  registered: string | null,
): { match: NameMatch; score: number } {
  const want = words(entered);
  const have = words(registered ?? "");
  if (!want.length || !have.length) return { match: "MISMATCH", score: 0 };
  let found = 0;
  const used = new Set<number>();
  for (const w of want) {
    const at = have.findIndex(
      (h, i) =>
        !used.has(i) &&
        (h === w ||
          (w.length === 1 && h.startsWith(w)) ||
          (h.length === 1 && w.startsWith(h))),
    );
    if (at >= 0) {
      used.add(at);
      found++;
    }
  }
  const score = Math.round((found / want.length) * 100); // not money
  return {
    match: score === 100 ? "MATCH" : score >= 50 ? "PARTIAL" : "MISMATCH",
    score,
  };
}

/** What the provider's answer means for the account. */
export function verificationStatus(
  providerStatus: string,
  accountStatus: string | null,
): BankVerificationStatus {
  const p = providerStatus.toLowerCase();
  if (p === "created" || p === "processing" || p === "pending")
    return "PENDING";
  if (p === "failed") return "FAILED";
  if (p === "completed")
    return (accountStatus ?? "").toLowerCase() === "active"
      ? "ACTIVE"
      : "INVALID";
  return "FAILED";
}

/** The sentence a person verifying the details sees, and can copy into their note. */
export function verificationSummary(v: {
  status: BankVerificationStatus;
  registeredName: string | null;
  nameMatch: NameMatch | null;
  provider: BankVerificationProvider;
  checkedOn: string;
}): string {
  const by = `${BANK_VERIFICATION_PROVIDER_NAME[v.provider]} on ${v.checkedOn}`;
  if (v.status === "ACTIVE")
    return `${by}: the account is active${v.registeredName ? ` and the bank holds it for "${v.registeredName}"` : ""}${v.nameMatch ? ` (${NAME_MATCH_LABEL[v.nameMatch].toLowerCase()})` : ""}.`;
  if (v.status === "INVALID")
    return `${by}: the bank says the account is not valid.`;
  if (v.status === "FAILED") return `${by}: the check could not be completed.`;
  return `${by}: waiting for the bank.`;
}
