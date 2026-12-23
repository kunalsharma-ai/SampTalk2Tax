import { defineCollection } from "@talk2tax/document-db";

/** One recorded covenant test: the value on a date, kept as the record shown to the lender. */
export interface CovenantTestRecord {
  asOf: string;
  value: string | null;
  status: "MET" | "AT_RISK" | "BREACHED";
  headroom: string | null;
  note: string | null;
  recordedById: string;
  recordedAt: Date;
}

/** Loan covenants (TRS-019): a limit the lender set on a ratio or amount, tested against the books. */
export interface DebtCovenantDoc {
  id: string;
  orgId: string;
  /** The loan the covenant belongs to; null = all borrowing (for example a facility agreement). */
  loanId: string | null;
  kind:
    | "DEBT_TO_EQUITY"
    | "LEVERAGE"
    | "DSCR"
    | "INTEREST_COVER"
    | "CURRENT_RATIO"
    | "MIN_NET_WORTH"
    | "MIN_CASH";
  threshold: string;
  warnPercent: number;
  frequency: "QUARTERLY" | "HALF_YEARLY" | "ANNUAL";
  lender: string | null;
  note: string | null;
  active: boolean;
  tests: CovenantTestRecord[];
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const debtCovenants = defineCollection<DebtCovenantDoc>({
  name: "debt_covenants",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "loanId",
      "kind",
      "threshold",
      "warnPercent",
      "frequency",
      "active",
      "tests",
      "createdById",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      loanId: { bsonType: ["string", "null"] },
      kind: {
        enum: [
          "DEBT_TO_EQUITY",
          "LEVERAGE",
          "DSCR",
          "INTEREST_COVER",
          "CURRENT_RATIO",
          "MIN_NET_WORTH",
          "MIN_CASH",
        ],
      },
      threshold: {
        bsonType: "string",
        pattern: "^[0-9]{1,15}(\\.[0-9]{1,4})?$",
      },
      warnPercent: { bsonType: ["int", "long"], minimum: 0, maximum: 50 },
      frequency: { enum: ["QUARTERLY", "HALF_YEARLY", "ANNUAL"] },
      lender: { bsonType: ["string", "null"], maxLength: 120 },
      note: { bsonType: ["string", "null"], maxLength: 500 },
      active: { bsonType: "bool" },
      tests: {
        bsonType: "array",
        items: {
          bsonType: "object",
          required: ["asOf", "status", "recordedById", "recordedAt"],
          properties: {
            status: { enum: ["MET", "AT_RISK", "BREACHED"] },
            note: { bsonType: ["string", "null"], maxLength: 500 },
          },
        },
      },
    },
  },
  indexes: [{ key: { orgId: 1, active: 1 }, name: "org_active" }],
});
