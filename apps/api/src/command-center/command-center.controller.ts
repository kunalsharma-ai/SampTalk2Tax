import { Controller, Get, Param, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import {
  AuthUser,
  CurrentOrg,
  CurrentUser,
  OrgContext,
  RequirePermission,
} from "../auth/decorators";
import { ZodPipe } from "../common/zod";
import { CommandCenterService } from "./command-center.service";

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-04-01");
const Filters = z
  .object({
    from: date.optional(),
    to: date.optional(),
    departmentId: z.string().uuid("Not a department").optional(),
    projectId: z.string().uuid("Not a project").optional(),
    tagKey: z
      .string()
      .regex(/^[a-z][a-z0-9_]{0,31}$/, "Not a tag")
      .optional(),
    tagValue: z.string().trim().max(40).optional(),
    segment: z.enum(["KEY", "OTHER", "DOMESTIC", "INTERNATIONAL"]).optional(),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/, "Use a currency code like USD")
      .optional(),
  })
  .strict();
const Metric = z.enum([
  "revenue",
  "grossProfit",
  "operatingExpenses",
  "ebitda",
  "netProfit",
]);

/** The CEO command centre (CMD-001 to CMD-038). */
@ApiTags("command-center")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/command-center")
export class CommandCenterController {
  constructor(private readonly cc: CommandCenterService) {}

  @Get()
  @RequirePermission("reports.read")
  get(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Query(new ZodPipe(Filters)) f: z.infer<typeof Filters>,
  ) {
    return this.cc.dashboard(org, user.id, f);
  }

  /** Why a figure moved: contributors, supporting postings, what to look into and do. */
  @Get("explain/:metric")
  @RequirePermission("reports.read")
  explain(
    @CurrentOrg() org: OrgContext,
    @Param("metric", new ZodPipe(Metric)) metric: z.infer<typeof Metric>,
    @Query(new ZodPipe(Filters)) f: z.infer<typeof Filters>,
  ) {
    return this.cc.explain(org, metric, f);
  }
}
