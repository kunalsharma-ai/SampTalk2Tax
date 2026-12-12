import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import {
  AuthUser,
  CurrentOrg,
  CurrentUser,
  OrgContext,
  RequireFeature,
  RequirePermission,
} from "../auth/decorators";
import { openApi, ZodPipe } from "../common/zod";
import { WorkforcePlanningService } from "./workforce-planning.service";

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected YYYY-MM");
const Change = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("HIRE"),
      label: z.string().trim().min(1).max(80),
      departmentId: z.uuid().nullable(),
      monthlyGross: z.string().trim().max(16),
      month,
      count: z.number().int().min(1).max(500),
    })
    .strict(),
  z.object({ kind: z.literal("LEAVER"), employeeId: z.uuid(), month }).strict(),
  z
    .object({
      kind: z.literal("INCREMENT"),
      percent: z.string().trim().max(8),
      month,
      departmentId: z.uuid().nullable().optional(),
    })
    .strict(),
]);
const ScenarioBody = z
  .object({
    name: z.string().trim().min(1).max(120),
    from: month,
    months: z.number().int().min(1).max(36),
    budget: z.string().trim().max(16).nullable().optional(),
    changes: z.array(Change).max(200),
  })
  .strict();
const ForecastQuery = z
  .object({
    from: month,
    months: z.coerce.number().int().min(1).max(36).optional(),
  })
  .strict();

/** Workforce planning: salary cost forecast (PAY-028), cost optimisation (PAY-030), budget simulations (PAY-034). */
@ApiTags("payroll")
@ApiBearerAuth()
@RequireFeature("PAYROLL")
@Controller("v1/orgs/:orgId/payroll/workforce")
export class WorkforcePlanningController {
  constructor(private readonly workforce: WorkforcePlanningService) {}

  @Get("forecast")
  @RequirePermission("payroll.read")
  forecast(
    @CurrentOrg() org: OrgContext,
    @Query(new ZodPipe(ForecastQuery)) q: z.infer<typeof ForecastQuery>,
  ) {
    return this.workforce.forecast(org.id, q.from, q.months ?? 12);
  }

  @Get("optimisation")
  @RequirePermission("payroll.read")
  optimisation(@CurrentOrg() org: OrgContext) {
    return this.workforce.optimisation(org.id);
  }

  @Get("scenarios")
  @RequirePermission("payroll.read")
  list() {
    return this.workforce.list();
  }

  /** Run a scenario without saving it. */
  @Post("simulate")
  @HttpCode(200)
  @RequirePermission("payroll.read")
  @ApiBody({ schema: openApi(ScenarioBody) })
  simulate(
    @CurrentOrg() org: OrgContext,
    @Body(new ZodPipe(ScenarioBody)) body: z.infer<typeof ScenarioBody>,
  ) {
    return this.workforce.simulate(org.id, body);
  }

  @Post("scenarios")
  @RequirePermission("payroll.manage")
  @ApiBody({ schema: openApi(ScenarioBody) })
  create(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(ScenarioBody)) body: z.infer<typeof ScenarioBody>,
  ) {
    return this.workforce.create(org.id, user, body);
  }

  @Get("scenarios/:scenarioId")
  @RequirePermission("payroll.read")
  get(
    @CurrentOrg() org: OrgContext,
    @Param("scenarioId", ParseUUIDPipe) id: string,
  ) {
    return this.workforce.get(org.id, id);
  }

  @Put("scenarios/:scenarioId")
  @RequirePermission("payroll.manage")
  @ApiBody({ schema: openApi(ScenarioBody) })
  update(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("scenarioId", ParseUUIDPipe) id: string,
    @Body(new ZodPipe(ScenarioBody)) body: z.infer<typeof ScenarioBody>,
  ) {
    return this.workforce.update(org.id, user, id, body);
  }

  @Delete("scenarios/:scenarioId")
  @RequirePermission("payroll.manage")
  remove(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("scenarioId", ParseUUIDPipe) id: string,
  ) {
    return this.workforce.remove(org.id, user, id);
  }
}
