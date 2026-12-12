import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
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
import { ProjectCashService } from "./project-cash.service";

const LinkBody = z
  .object({ purchaseOrderId: z.string().uuid("Choose a purchase order") })
  .strict();
const CloseBody = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-04-01"),
    note: z
      .string()
      .trim()
      .max(500, "Keep the note under 500 characters")
      .nullish(),
  })
  .strict();
const id = new ZodPipe(z.string().uuid("Not a cost sheet id"));
const sub = new ZodPipe(z.string().uuid("Not an id"));

/** Project purchasing, cash flow and closure (PROJ-005, 006, 011, 012, 019). */
@ApiTags("project-finance")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/job-costing/sheets/:id/purchasing")
export class ProjectCashController {
  constructor(private readonly pc: ProjectCashService) {}

  @Get()
  @RequirePermission("purchases.read")
  get(@CurrentOrg() org: OrgContext, @Param("id", id) sheetId: string) {
    return this.pc.get(org, sheetId);
  }

  @Post("orders")
  @HttpCode(200)
  @RequirePermission("budgets.manage")
  @ApiBody({ schema: openApi(LinkBody) })
  link(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
    @Body(new ZodPipe(LinkBody)) b: z.infer<typeof LinkBody>,
  ) {
    return this.pc.linkOrder(org, user.id, sheetId, b.purchaseOrderId);
  }

  @Delete("orders/:orderId")
  @RequirePermission("budgets.manage")
  unlink(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
    @Param("orderId", sub) orderId: string,
  ) {
    return this.pc.unlinkOrder(org, user.id, sheetId, orderId);
  }

  /** Close the project after the closure checks; blocking checks need a note. */
  @Post("close")
  @HttpCode(200)
  @RequirePermission("budgets.manage")
  @ApiBody({ schema: openApi(CloseBody) })
  close(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
    @Body(new ZodPipe(CloseBody)) b: z.infer<typeof CloseBody>,
  ) {
    return this.pc.close(org, user.id, sheetId, b);
  }

  @Post("reopen")
  @HttpCode(200)
  @RequirePermission("budgets.manage")
  reopen(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
  ) {
    return this.pc.reopen(org, user.id, sheetId);
  }
}
