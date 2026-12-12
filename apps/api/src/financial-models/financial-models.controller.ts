import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import {
  AuthUser,
  CurrentOrg,
  CurrentUser,
  OrgContext,
  RequirePermission,
} from "../auth/decorators";
import { openApi, ZodPipe } from "../common/zod";
import { FinancialModelsService } from "./financial-models.service";

const num = z.string().trim().max(24);
const ym = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use a month like 2027-04");
const Assumptions = z
  .object({
    startMonth: ym,
    months: z.number().int(),
    monthlyRevenue: num,
    revenueGrowthPercent: num,
    grossMarginPercent: num,
    opex: z
      .array(
        z
          .object({
            name: z.string().trim().max(80),
            monthly: num,
            yearlyIncreasePercent: num,
          })
          .strict(),
      )
      .max(30),
    headcount: z
      .array(
        z
          .object({
            role: z.string().trim().max(80),
            count: z.number().int(),
            monthlyCostPerHead: num,
            fromMonth: ym,
            toMonth: ym.nullable(),
          })
          .strict(),
      )
      .max(50),
    capex: z
      .array(
        z
          .object({
            name: z.string().trim().max(80),
            amount: num,
            month: ym,
            usefulLifeMonths: z.number().int(),
          })
          .strict(),
      )
      .max(50),
    existingDepreciation: num,
    receivableDays: z.number().int(),
    inventoryDays: z.number().int(),
    payableDays: z.number().int(),
    taxRatePercent: num,
    interestRatePercent: num,
    debtRepaymentMonthly: num,
  })
  .strict();
const Opening = z
  .object({
    cash: num,
    receivables: num,
    inventory: num,
    fixedAssets: num,
    otherAssets: num,
    payables: num,
    taxPayable: num,
    debt: num,
    otherLiabilities: num,
  })
  .strict();
const Scenario = z.enum(["BASE", "UPSIDE", "DOWNSIDE", "OTHER"]);
const Note = z.string().trim().max(300, "Keep the note under 300 characters");
const CreateBody = z
  .object({
    name: z.string().trim().min(1, "Name the model").max(120),
    scenario: Scenario,
    note: Note,
    assumptions: Assumptions,
    opening: Opening.nullish(),
  })
  .strict();
const VersionBody = z
  .object({
    scenario: Scenario,
    note: Note,
    assumptions: Assumptions,
    opening: Opening.nullish(),
    refreshOpening: z.boolean().optional(),
  })
  .strict();
const VersionQuery = z
  .object({ version: z.coerce.number().int().min(1).optional() })
  .strict();
const CompareQuery = z
  .object({
    a: z.coerce.number().int().min(1),
    b: z.coerce.number().int().min(1),
  })
  .strict();
const SensitivityQuery = z
  .object({
    version: z.coerce.number().int().min(1).optional(),
    step: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();
const UnitBody = z
  .object({
    revenuePerCustomerMonthly: num,
    grossMarginPercent: num,
    monthlyChurnPercent: num,
    acquisitionCost: num,
  })
  .strict();
const id = new ZodPipe(z.string().uuid("Not a financial model id"));

/** Three-statement financial models (FPA-005 to FPA-034). */
@ApiTags("planning")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/financial-models")
export class FinancialModelsController {
  constructor(private readonly models: FinancialModelsService) {}

  @Get()
  @RequirePermission("reports.read")
  list() {
    return this.models.list();
  }

  @Get("suggestion")
  @RequirePermission("reports.read")
  suggestion(@CurrentOrg() org: OrgContext) {
    return this.models.suggestion(org);
  }

  @Post("unit-economics")
  @HttpCode(200)
  @RequirePermission("reports.read")
  @ApiBody({ schema: openApi(UnitBody) })
  unit(
    @CurrentOrg() org: OrgContext,
    @Body(new ZodPipe(UnitBody)) body: z.infer<typeof UnitBody>,
  ) {
    return this.models.unitEconomics(org, body);
  }

  @Post()
  @RequirePermission("budgets.manage")
  @ApiBody({ schema: openApi(CreateBody) })
  create(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(CreateBody)) body: z.infer<typeof CreateBody>,
  ) {
    return this.models.create(org, user.id, body);
  }

  @Get(":modelId")
  @RequirePermission("reports.read")
  get(
    @CurrentOrg() org: OrgContext,
    @Param("modelId", id) modelId: string,
    @Query(new ZodPipe(VersionQuery)) q: z.infer<typeof VersionQuery>,
  ) {
    return this.models.get(org, modelId, q.version);
  }

  @Post(":modelId/versions")
  @RequirePermission("budgets.manage")
  @ApiBody({ schema: openApi(VersionBody) })
  addVersion(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("modelId", id) modelId: string,
    @Body(new ZodPipe(VersionBody)) body: z.infer<typeof VersionBody>,
  ) {
    return this.models.addVersion(org, user.id, modelId, body);
  }

  @Post(":modelId/roll-forward")
  @RequirePermission("budgets.manage")
  rollForward(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("modelId", id) modelId: string,
  ) {
    return this.models.rollForward(org, user.id, modelId);
  }

  @Get(":modelId/compare")
  @RequirePermission("reports.read")
  compare(
    @CurrentOrg() org: OrgContext,
    @Param("modelId", id) modelId: string,
    @Query(new ZodPipe(CompareQuery)) q: z.infer<typeof CompareQuery>,
  ) {
    return this.models.compare(org, modelId, q.a, q.b);
  }

  @Get(":modelId/sensitivity")
  @RequirePermission("reports.read")
  sensitivity(
    @CurrentOrg() org: OrgContext,
    @Param("modelId", id) modelId: string,
    @Query(new ZodPipe(SensitivityQuery)) q: z.infer<typeof SensitivityQuery>,
  ) {
    return this.models.sensitivity(org, modelId, q.version, q.step);
  }
}
