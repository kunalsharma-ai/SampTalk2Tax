import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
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
  RequirePermission,
} from "../auth/decorators";
import { openApi, ZodPipe } from "../common/zod";
import { AgentWorkforceService } from "./agent-workforce.service";

const Reason = z.string().trim().min(3, "Say why").max(500);

const CreateObject = z
  .object({
    agent: z.string().max(40).nullable().optional(),
    request: z.string().trim().max(1000).nullable().optional(),
    title: z.string().trim().max(200).nullable().optional(),
    dependsOn: z.array(z.string().uuid()).max(5).optional(),
    maxAttempts: z.number().int().min(1).max(5).optional(),
  })
  .strict();
const CreateBody = CreateObject.refine(
  (b) => !!b.agent || (b.request?.length ?? 0) >= 3,
  { message: "Say what the task is about, or pick an agent" },
);

const ListQuery = z
  .object({
    status: z
      .enum([
        "WAITING",
        "QUEUED",
        "RUNNING",
        "RETRYING",
        "DONE",
        "ESCALATED",
        "CANCELLED",
      ])
      .optional(),
    agent: z.string().max(40).optional(),
    limit: z.coerce.number().int().min(1).max(200).default(50),
  })
  .strict();

const SettingBody = z
  .object({
    enabled: z.boolean(),
    level: z.union([z.literal(1), z.literal(3), z.literal(4)]),
  })
  .strict();

const AuthoriseBody = z
  .object({
    agent: z.string().max(40),
    kind: z.string().max(40),
    maxPerDay: z.number().int(),
    maxAmount: z.string().trim().max(20).nullable(),
    expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "A date"),
    note: z.string().trim().min(3, "Say what it is for").max(500),
  })
  .strict();

const DecideBody = z
  .object({
    decision: z.enum(["APPROVE", "REJECT"]),
    note: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

/** The AI finance workforce (AGENT-002..051, AGENT-055..059). */
@ApiTags("agent-workforce")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/agent-workforce")
export class AgentWorkforceController {
  constructor(private readonly svc: AgentWorkforceService) {}

  @Get()
  @RequirePermission("reports.read")
  overview(@CurrentOrg() org: OrgContext) {
    return this.svc.overview(org);
  }

  @Put("agents/:agent")
  @RequirePermission("org.manage")
  @ApiBody({ schema: openApi(SettingBody) })
  setting(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("agent") agent: string,
    @Body(new ZodPipe(SettingBody)) body: z.infer<typeof SettingBody>,
  ) {
    return this.svc.saveSetting(org, user, agent, body);
  }

  @Post("authorisations")
  @RequirePermission("org.manage")
  @ApiBody({ schema: openApi(AuthoriseBody) })
  authorise(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(AuthoriseBody)) body: z.infer<typeof AuthoriseBody>,
  ) {
    return this.svc.authorise(org, user, body);
  }

  @Post("authorisations/:id/revoke")
  @HttpCode(200)
  @RequirePermission("org.manage")
  revoke(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body(new ZodPipe(z.object({ reason: Reason }).strict()))
    body: { reason: string },
  ) {
    return this.svc.revoke(org, user, id, body.reason);
  }

  @Get("tasks")
  @RequirePermission("reports.read")
  list(
    @CurrentOrg() org: OrgContext,
    @Query(new ZodPipe(ListQuery)) q: z.infer<typeof ListQuery>,
  ) {
    return this.svc.list(org, q);
  }

  @Post("tasks")
  @RequirePermission("reports.read")
  @ApiBody({ schema: openApi(CreateObject) })
  create(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(CreateBody)) body: z.infer<typeof CreateBody>,
  ) {
    return this.svc.create(org, user, body);
  }

  @Get("tasks/:id")
  @RequirePermission("reports.read")
  get(@CurrentOrg() org: OrgContext, @Param("id") id: string) {
    return this.svc.get(org, id);
  }

  @Post("tasks/:id/cancel")
  @HttpCode(200)
  @RequirePermission("reports.read")
  cancel(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body(new ZodPipe(z.object({ reason: Reason }).strict()))
    body: { reason: string },
  ) {
    return this.svc.cancel(org, user, id, body.reason);
  }

  @Post("proposals/:id/decide")
  @HttpCode(200)
  @RequirePermission("reports.read")
  @ApiBody({ schema: openApi(DecideBody) })
  decide(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body(new ZodPipe(DecideBody)) body: z.infer<typeof DecideBody>,
  ) {
    return this.svc.decide(org, user, id, {
      decision: body.decision,
      note: body.note ?? null,
    });
  }
}
