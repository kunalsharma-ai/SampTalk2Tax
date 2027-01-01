import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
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
import { FilingRunsService } from "./filing-runs.service";

const Key = z
  .string()
  .regex(
    /^[A-Z0-9_]{2,30}:[A-Za-z0-9 \-]{4,20}$/,
    "Not a compliance calendar key",
  );
const NoteBody = z.object({ note: z.string().trim().max(2000).nullish() });
const ConfirmBody = z.object({
  filedOn: z.iso.date(),
  reference: z.string().trim().min(3).max(100),
  note: z.string().trim().max(1000).nullish(),
});
const CancelBody = z.object({
  reason: z.string().trim().min(3, "Say why").max(500),
});

/**
 * Filing runs (WFLOW-022). reports.read sees them; accounts.manage prepares (records, exceptions,
 * review, package, confirmation); only org.manage (owners and admins) authorises submission.
 */
@ApiTags("compliance")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/compliance/filing-runs")
export class FilingRunsController {
  constructor(private readonly svc: FilingRunsService) {}

  private key(k: string) {
    return new ZodPipe(Key).transform(k) as string;
  }

  @Get()
  @RequirePermission("reports.read")
  board(@CurrentOrg() org: OrgContext) {
    return this.svc.board(org);
  }

  @Get(":key")
  @RequirePermission("reports.read")
  get(@CurrentOrg() org: OrgContext, @Param("key") key: string) {
    return this.svc.get(org, this.key(key));
  }

  @Post(":key/start")
  @HttpCode(201)
  @RequirePermission("accounts.manage")
  start(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("key") key: string,
  ) {
    return this.svc.start(org, user, this.key(key));
  }

  @Post(":key/records")
  @HttpCode(200)
  @RequirePermission("accounts.manage")
  @ApiBody({ schema: openApi(NoteBody) })
  records(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("key") key: string,
    @Body(new ZodPipe(NoteBody)) b: z.infer<typeof NoteBody>,
  ) {
    return this.svc.sign(org, user, this.key(key), "RECORDS", b.note ?? null);
  }

  @Post(":key/exceptions")
  @HttpCode(200)
  @RequirePermission("accounts.manage")
  @ApiBody({ schema: openApi(NoteBody) })
  exceptions(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("key") key: string,
    @Body(new ZodPipe(NoteBody)) b: z.infer<typeof NoteBody>,
  ) {
    return this.svc.sign(
      org,
      user,
      this.key(key),
      "EXCEPTIONS",
      b.note ?? null,
    );
  }

  @Post(":key/review")
  @HttpCode(200)
  @RequirePermission("accounts.manage")
  @ApiBody({ schema: openApi(NoteBody) })
  review(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("key") key: string,
    @Body(new ZodPipe(NoteBody)) b: z.infer<typeof NoteBody>,
  ) {
    return this.svc.sign(org, user, this.key(key), "REVIEW", b.note ?? null);
  }

  @Post(":key/package")
  @HttpCode(200)
  @RequirePermission("accounts.manage")
  preparePackage(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("key") key: string,
  ) {
    return this.svc.preparePackage(org, user, this.key(key));
  }

  @Post(":key/authorise")
  @HttpCode(200)
  @RequirePermission("org.manage")
  @ApiBody({ schema: openApi(NoteBody) })
  authorise(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("key") key: string,
    @Body(new ZodPipe(NoteBody)) b: z.infer<typeof NoteBody>,
  ) {
    return this.svc.authorise(org, user, this.key(key), b.note ?? null);
  }

  @Post(":key/confirm")
  @HttpCode(200)
  @RequirePermission("accounts.manage")
  @ApiBody({ schema: openApi(ConfirmBody) })
  confirm(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("key") key: string,
    @Body(new ZodPipe(ConfirmBody)) b: z.infer<typeof ConfirmBody>,
  ) {
    return this.svc.confirm(org, user, this.key(key), b);
  }

  @Post(":key/cancel")
  @HttpCode(200)
  @RequirePermission("accounts.manage")
  @ApiBody({ schema: openApi(CancelBody) })
  cancel(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("key") key: string,
    @Body(new ZodPipe(CancelBody)) b: z.infer<typeof CancelBody>,
  ) {
    return this.svc.cancel(org, user, this.key(key), b.reason);
  }
}
