import { Controller, Get, Param, ParseUUIDPipe, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { CurrentOrg, OrgContext, RequirePermission } from "../auth/decorators";
import { ZodPipe } from "../common/zod";
import { BudgetSimulationService } from "./budget-simulation.service";

const SimulationQuery = z
  .object({
    budgetId: z.string().uuid("Choose a budget from the list").optional(),
  })
  .strict();

/** A war-room scenario set against a budget (WAR-007). Reading only; needs reports.read. */
@ApiTags("digital-twin")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/twin/scenarios/:id/budget-simulation")
export class BudgetSimulationController {
  constructor(private readonly svc: BudgetSimulationService) {}

  @Get()
  @RequirePermission("reports.read")
  get(
    @CurrentOrg() org: OrgContext,
    @Param("id", ParseUUIDPipe) id: string,
    @Query(new ZodPipe(SimulationQuery)) q: z.infer<typeof SimulationQuery>,
  ) {
    return this.svc.simulate(org.id, id, q.budgetId);
  }
}
