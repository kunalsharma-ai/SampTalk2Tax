import { Controller, Get, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import {
  CurrentOrg,
  OrgContext,
  RequireFeature,
  RequirePermission,
} from "../auth/decorators";
import { ZodPipe } from "../common/zod";
import { DEFAULT_FX_RISK_PARAMS, FxRiskService } from "./fx-risk.service";

const amount = z.string().regex(/^\d{1,13}(\.\d{1,2})?$/);
const RiskQuery = z
  .object({
    movePercent: z
      .string()
      .regex(/^\d{1,2}(\.\d{1,2})?$/)
      .optional(),
    maxOpen: amount.optional(),
    lossAmount: amount.optional(),
  })
  .strict();

/** Currency risk monitoring (TRS-014) and FX exposure findings (TRS-022). */
@ApiTags("fx")
@ApiBearerAuth()
@RequireFeature("MULTI_CURRENCY")
@Controller("v1/orgs/:orgId/fx/risk")
export class FxRiskController {
  constructor(private readonly risk: FxRiskService) {}

  @Get()
  @RequirePermission("reports.read")
  get(
    @CurrentOrg() org: OrgContext,
    @Query(new ZodPipe(RiskQuery)) q: z.infer<typeof RiskQuery>,
  ) {
    return this.risk.risk(org, { ...DEFAULT_FX_RISK_PARAMS, ...q });
  }
}
