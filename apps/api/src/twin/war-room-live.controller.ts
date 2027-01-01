import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { hasPermission } from "@talk2tax/security";
import {
  AuthUser,
  CurrentOrg,
  CurrentUser,
  OrgContext,
  RequirePermission,
} from "../auth/decorators";
import { DomainError } from "../common/errors";
import { openApi, ZodPipe } from "../common/zod";
import { WarRoomLiveService } from "./war-room-live.service";

const HeartbeatBody = z
  .object({ editing: z.boolean().default(false) })
  .strict();

/**
 * The war room, live (WAR-001): presence and the room's state, polled by each open page. And
 * written briefs (WAR-016). Anyone who can read reports can be present and read briefs; asking
 * the AI for one needs scenarios.manage or scenarios.approve.
 */
@ApiTags("digital-twin")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/twin/scenarios/:id")
export class WarRoomLiveController {
  constructor(private readonly svc: WarRoomLiveService) {}

  /** "I am here": answers who else is, who is editing, and the room's state. */
  @Post("presence")
  @HttpCode(200)
  @RequirePermission("reports.read")
  @ApiBody({ schema: openApi(HeartbeatBody) })
  heartbeat(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodPipe(HeartbeatBody)) body: z.infer<typeof HeartbeatBody>,
  ) {
    return this.svc.heartbeat(org.id, user, id, body.editing);
  }

  @Get("presence")
  @RequirePermission("reports.read")
  presence(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.svc.presence(org.id, user, id);
  }

  @Delete("presence")
  @RequirePermission("reports.read")
  leave(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.svc.leave(org.id, user, id);
  }

  @Get("ai-brief")
  @RequirePermission("reports.read")
  brief(@CurrentOrg() org: OrgContext, @Param("id", ParseUUIDPipe) id: string) {
    return this.svc.latestBrief(org.id, id);
  }

  @Post("ai-brief")
  @RequirePermission("reports.read")
  writeBrief(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    if (
      !hasPermission(org.role, "scenarios.manage") &&
      !hasPermission(org.role, "scenarios.approve")
    )
      throw new DomainError(
        "FORBIDDEN",
        "Only people who manage or approve scenarios can ask the AI for a brief",
        HttpStatus.FORBIDDEN,
      );
    return this.svc.writeBrief(org.id, user, id);
  }
}
