import { defineCollection, GuardViolation } from "@talk2tax/document-db";

/**
 * Professional tax schedules an organisation enters for states that are not built in (PAY-025).
 * Kept as entered: a change is a new schedule from a later month, and a mistake is withdrawn.
 */
export interface PtScheduleSlabDoc {
  above: string | null;
  monthly: string;
  february?: string;
}

export interface PtScheduleDoc {
  id: string;
  orgId: string;
  stateCode: string;
  effectiveFrom: string;
  slabs: { GENERAL: PtScheduleSlabDoc[]; WOMAN: PtScheduleSlabDoc[] };
  source: string;
  status: "ACTIVE" | "WITHDRAWN";
  withdrawnReason: string | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const ptSchedules = defineCollection<PtScheduleDoc>({
  name: "pt_schedules",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "stateCode",
      "effectiveFrom",
      "slabs",
      "source",
      "status",
      "createdById",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      stateCode: { bsonType: "string", pattern: "^\\d{2}$" },
      effectiveFrom: {
        bsonType: "string",
        pattern: "^\\d{4}-(0[1-9]|1[0-2])$",
      },
      status: { enum: ["ACTIVE", "WITHDRAWN"] },
      source: { bsonType: "string", minLength: 1, maxLength: 500 },
    },
  },
  indexes: [
    {
      key: { orgId: 1, stateCode: 1, effectiveFrom: 1 },
      name: "org_state_from_active",
      unique: true,
      partialFilterExpression: { status: "ACTIVE" },
    },
  ],
  guards: {
    beforeInsert(d) {
      if (d.status !== "ACTIVE" || d.withdrawnReason !== null)
        throw new GuardViolation("A schedule starts active");
    },
    afterUpdate(before, after) {
      if (before.status === "WITHDRAWN")
        throw new GuardViolation("A withdrawn schedule stays withdrawn");
      if (
        JSON.stringify(before.slabs) !== JSON.stringify(after.slabs) ||
        before.stateCode !== after.stateCode ||
        before.effectiveFrom !== after.effectiveFrom ||
        before.source !== after.source
      )
        throw new GuardViolation(
          "A schedule is kept as entered; enter a new one from a later month instead",
        );
      if (after.status === "WITHDRAWN" && !after.withdrawnReason?.trim())
        throw new GuardViolation("Say why the schedule is withdrawn");
    },
    beforeDelete() {
      throw new GuardViolation(
        "Professional tax schedules are kept; withdraw one instead",
      );
    },
  },
});
