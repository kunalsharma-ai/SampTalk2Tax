import { Controller, Get, Param, ParseUUIDPipe, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { BILL_PIPELINE_STEPS } from "@talk2tax/accounting-engine";
import { z } from "zod";
import { CurrentOrg, OrgContext, RequirePermission } from "../auth/decorators";
import { ZodPipe } from "../common/zod";
import { BillPipelineService } from "./bill-pipeline.service";

const BoardQuery = z.object({
  step: z.enum([...BILL_PIPELINE_STEPS, "THROUGH"]).optional(),
});

/** The bill pipeline (WFLOW-020): where each bill stands from arriving to being paid. Read only. */
@ApiTags("purchases")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/purchases/bill-pipeline")
export class BillPipelineController {
  constructor(private readonly svc: BillPipelineService) {}

  @Get()
  @RequirePermission("purchases.read")
  board(
    @CurrentOrg() org: OrgContext,
    @Query(new ZodPipe(BoardQuery)) q: z.infer<typeof BoardQuery>,
  ) {
    return this.svc.board(org, q);
  }

  @Get(":documentId")
  @RequirePermission("purchases.read")
  forBill(
    @CurrentOrg() org: OrgContext,
    @Param("documentId", ParseUUIDPipe) id: string,
  ) {
    return this.svc.forBill(org, id);
  }
}
