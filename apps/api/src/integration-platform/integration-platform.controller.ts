import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiTags } from "@nestjs/swagger";
import { CONTACT_FIELDS } from "@talk2tax/accounting-engine";
import { z } from "zod";
import {
  AuthUser,
  CurrentOrg,
  CurrentUser,
  OrgContext,
  RequirePermission,
} from "../auth/decorators";
import { openApi, ZodPipe } from "../common/zod";
import { IntegrationPlatformService } from "./integration-platform.service";

const scopes = z.array(z.string().trim().min(1).max(40)).max(20);
const secret = z.string().max(4000, "The key or token is too long").nullish();
const CreateBody = z
  .object({
    connector: z.string().trim().min(1, "Choose a connector").max(40),
    name: z
      .string()
      .trim()
      .min(1, "Name the connection")
      .max(80, "Keep the name under 80 characters"),
    mode: z.enum(["SANDBOX", "LIVE"]),
    scopes,
    credential: secret,
    requestsPerMinute: z.number().int().nullish(),
  })
  .strict();
const Mapping = z
  .array(
    z
      .object({
        from: z.string().trim().min(1, "Enter the provider's field").max(80),
        to: z.enum(CONTACT_FIELDS),
        transform: z.enum(["NONE", "TRIM", "UPPER", "LOWER"]),
      })
      .strict(),
  )
  .max(20);
const UpdateBody = z
  .object({
    name: z
      .string()
      .trim()
      .max(80, "Keep the name under 80 characters")
      .optional(),
    scopes: scopes.optional(),
    mapping: Mapping.optional(),
    requestsPerMinute: z.number().int().optional(),
    enabled: z.boolean().optional(),
    credential: secret,
  })
  .strict();
const Entity = z.enum(["CUSTOMER", "VENDOR"]);
const SyncBody = z.object({ entity: Entity }).strict();
const SandboxBody = z
  .object({
    failNext: z.enum(["RATE_LIMIT", "TRANSIENT", "AUTH"]).nullish(),
    edit: z
      .object({
        externalId: z.string().trim().min(1).max(200),
        field: z
          .string()
          .trim()
          .regex(
            /^[A-Za-z_]\w*(\.[A-Za-z_]\w*)*$/,
            "Enter a field such as address.city",
          )
          .max(80),
        value: z.string().max(200),
      })
      .strict()
      .nullish(),
    remove: z.string().trim().max(200).nullish(),
    reset: z.boolean().optional(),
  })
  .strict();
const id = new ZodPipe(z.string().uuid("Not a connection id"));
const EntityQuery = z.object({ entity: Entity }).strict();

/** The integration platform (INTG-001, INTG-038 to INTG-049). Owners and admins only. */
@ApiTags("integration-platform")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/integration-platform")
export class IntegrationPlatformController {
  constructor(private readonly platform: IntegrationPlatformService) {}

  @Get("connectors")
  @RequirePermission("org.manage")
  connectors() {
    return this.platform.connectors();
  }

  @Get("connections")
  @RequirePermission("org.manage")
  list() {
    return this.platform.list();
  }

  @Post("connections")
  @RequirePermission("org.manage")
  @ApiBody({ schema: openApi(CreateBody) })
  create(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(CreateBody)) body: z.infer<typeof CreateBody>,
  ) {
    return this.platform.create(org, user.id, body);
  }

  @Get("connections/:connectionId")
  @RequirePermission("org.manage")
  get(@Param("connectionId", id) connectionId: string) {
    return this.platform.get(connectionId);
  }

  @Put("connections/:connectionId")
  @RequirePermission("org.manage")
  @ApiBody({ schema: openApi(UpdateBody) })
  update(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("connectionId", id) connectionId: string,
    @Body(new ZodPipe(UpdateBody)) body: z.infer<typeof UpdateBody>,
  ) {
    return this.platform.update(org, user.id, connectionId, body);
  }

  @Delete("connections/:connectionId")
  @RequirePermission("org.manage")
  remove(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("connectionId", id) connectionId: string,
  ) {
    return this.platform.remove(org, user.id, connectionId);
  }

  @Post("connections/:connectionId/sync")
  @HttpCode(200)
  @RequirePermission("org.manage")
  @ApiBody({ schema: openApi(SyncBody) })
  sync(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("connectionId", id) connectionId: string,
    @Body(new ZodPipe(SyncBody)) body: z.infer<typeof SyncBody>,
  ) {
    return this.platform.sync(org, user.id, connectionId, body.entity);
  }

  @Get("connections/:connectionId/runs")
  @RequirePermission("org.manage")
  runs(@Param("connectionId", id) connectionId: string) {
    return this.platform.runs(connectionId);
  }

  @Get("connections/:connectionId/reconciliation")
  @RequirePermission("org.manage")
  reconciliation(
    @CurrentOrg() org: OrgContext,
    @Param("connectionId", id) connectionId: string,
    @Query(new ZodPipe(EntityQuery)) q: z.infer<typeof EntityQuery>,
  ) {
    return this.platform.reconciliation(org, connectionId, q.entity);
  }

  @Post("connections/:connectionId/sandbox")
  @HttpCode(200)
  @RequirePermission("org.manage")
  @ApiBody({ schema: openApi(SandboxBody) })
  sandbox(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("connectionId", id) connectionId: string,
    @Body(new ZodPipe(SandboxBody)) body: z.infer<typeof SandboxBody>,
  ) {
    return this.platform.sandbox(org, user.id, connectionId, body);
  }
}
