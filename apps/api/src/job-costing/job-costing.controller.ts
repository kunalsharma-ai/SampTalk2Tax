import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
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
import { JobCostingService } from "./job-costing.service";

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-04-01");
const amount = z.string().trim().max(24, "Use an amount like 25000").nullish();
const category = z.enum(
  ["MATERIALS", "LABOUR", "SUBCONTRACT", "OVERHEAD", "OTHER"],
  { message: "Choose a cost category" },
);
const kind = z.enum(["JOB", "SERVICE", "PROJECT", "CONTRACT"], {
  message: "Choose job, service, project or contract costing",
});
const Settings = {
  kind,
  budget: z
    .object({
      MATERIALS: amount,
      LABOUR: amount,
      SUBCONTRACT: amount,
      OVERHEAD: amount,
      OTHER: amount,
    })
    .strict()
    .optional(),
  categoryAccounts: z
    .array(
      z
        .object({ accountId: z.string().uuid("Choose the account"), category })
        .strict(),
    )
    .max(100)
    .optional(),
  serviceUnit: z
    .string()
    .trim()
    .max(40, "Keep the unit under 40 characters")
    .nullish(),
  plannedUnits: z.string().trim().max(20).nullish(),
  contractValue: amount,
  estimatedCost: amount,
  revenueAccountId: z.string().uuid("Choose the revenue account").nullish(),
  contractAssetAccountId: z
    .string()
    .uuid("Choose the contract asset account")
    .nullish(),
  contractLiabilityAccountId: z
    .string()
    .uuid("Choose the contract liability account")
    .nullish(),
  note: z.string().trim().max(500, "Keep it under 500 characters").nullish(),
};
const CreateBody = z
  .object({ projectId: z.string().uuid("Choose the project"), ...Settings })
  .strict();
const UpdateBody = z
  .object({ ...Settings, status: z.enum(["OPEN", "CLOSED"]).optional() })
  .strict();
const UnitsBody = z
  .object({
    date,
    units: z.string().trim().max(20),
    note: z.string().trim().max(200).nullish(),
  })
  .strict();
const RecogniseBody = z.object({ date }).strict();
const id = new ZodPipe(z.string().uuid("Not a cost sheet id"));

/** Job, service, project and contract cost sheets (INV-017 to INV-020). */
@ApiTags("job-costing")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/job-costing")
export class JobCostingController {
  constructor(private readonly jobs: JobCostingService) {}

  @Get("accounts")
  @RequirePermission("journals.read")
  accounts() {
    return this.jobs.accountChoices();
  }

  @Get("sheets")
  @RequirePermission("journals.read")
  list(@CurrentOrg() org: OrgContext) {
    return this.jobs.list(org);
  }

  @Get("sheets/:id")
  @RequirePermission("journals.read")
  get(@CurrentOrg() org: OrgContext, @Param("id", id) sheetId: string) {
    return this.jobs.get(org, sheetId);
  }

  @Post("sheets")
  @RequirePermission("budgets.manage")
  @ApiBody({ schema: openApi(CreateBody) })
  create(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(CreateBody)) b: z.infer<typeof CreateBody>,
  ) {
    return this.jobs.create(org, user.id, b);
  }

  @Put("sheets/:id")
  @RequirePermission("budgets.manage")
  @ApiBody({ schema: openApi(UpdateBody) })
  update(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
    @Body(new ZodPipe(UpdateBody)) b: z.infer<typeof UpdateBody>,
  ) {
    return this.jobs.update(org, user.id, sheetId, b);
  }

  /** Service costing: record units delivered. */
  @Post("sheets/:id/units")
  @HttpCode(200)
  @RequirePermission("budgets.manage")
  @ApiBody({ schema: openApi(UnitsBody) })
  units(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
    @Body(new ZodPipe(UnitsBody)) b: z.infer<typeof UnitsBody>,
  ) {
    return this.jobs.deliver(org, user.id, sheetId, b);
  }

  /** Contract costing: recognise revenue to the stage of completion. */
  @Post("sheets/:id/recognise")
  @HttpCode(200)
  @RequirePermission("journals.post")
  @ApiBody({ schema: openApi(RecogniseBody) })
  recognise(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
    @Body(new ZodPipe(RecogniseBody)) b: z.infer<typeof RecogniseBody>,
  ) {
    return this.jobs.recognise(org, user.id, sheetId, b);
  }
}
