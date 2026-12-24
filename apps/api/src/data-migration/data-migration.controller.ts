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
  Res,
} from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from "@nestjs/swagger";
import {
  DATE_ORDERS,
  MIGRATION_FILE_KINDS,
  MIGRATION_SOURCES,
} from "@talk2tax/accounting-engine";
import type { Response } from "express";
import { z } from "zod";
import {
  AuthUser,
  CurrentOrg,
  CurrentUser,
  OrgContext,
  RequirePermission,
} from "../auth/decorators";
import { openApi, ZodPipe } from "../common/zod";
import { DataMigrationService } from "./data-migration.service";

const bytesOf = (body: unknown): Buffer =>
  typeof body === "string" || Array.isArray(body) || !Buffer.isBuffer(body)
    ? Buffer.alloc(0)
    : body;
const id = new ParseUUIDPipe();
const CreateBody = z
  .object({
    name: z.string().trim().min(1, "Name the migration").max(120),
    source: z.enum(MIGRATION_SOURCES),
    dateOrder: z.enum(DATE_ORDERS).optional(),
  })
  .strict();
const FileQuery = z
  .object({
    kind: z.enum(MIGRATION_FILE_KINDS),
    fileName: z.string().trim().min(1, "Name the file").max(255),
  })
  .strict();
const KindParam = new ZodPipe(z.enum(MIGRATION_FILE_KINDS));
const MappingBody = z
  .object({
    accounts: z
      .array(
        z
          .object({
            key: z.string().min(1).max(200),
            accountId: z.uuid().nullable(),
          })
          .strict(),
      )
      .max(2000)
      .optional(),
    taxes: z
      .array(
        z
          .object({
            code: z.string().min(1).max(200),
            taxRateId: z.uuid().nullable(),
          })
          .strict(),
      )
      .max(500)
      .optional(),
    contacts: z
      .array(
        z
          .object({
            name: z.string().min(1).max(200),
            action: z.enum([
              "MATCH",
              "CREATE_CUSTOMER",
              "CREATE_VENDOR",
              "NONE",
            ]),
            contactId: z.uuid().nullable().default(null),
          })
          .strict(),
      )
      .max(2000)
      .optional(),
    openingDate: z.iso.date().nullable().optional(),
    replaceOpening: z.boolean().optional(),
  })
  .strict();
const CommitBody = z
  .object({
    planHash: z.string().regex(/^[0-9a-f]{16}$/, "Preview the migration first"),
  })
  .strict();

/** Data migration from QuickBooks, Xero, Zoho Books, Tally, Excel or CSV (MIGR-001..020). */
@ApiTags("data-migration")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/migrations")
export class DataMigrationController {
  constructor(private readonly migrations: DataMigrationService) {}

  @Get()
  @RequirePermission("journals.read")
  list() {
    return this.migrations.list();
  }

  @Post()
  @RequirePermission("journals.post")
  @ApiBody({ schema: openApi(CreateBody) })
  create(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(CreateBody)) body: z.infer<typeof CreateBody>,
  ) {
    return this.migrations.create(org, user, body);
  }

  @Get(":migrationId")
  @RequirePermission("journals.read")
  get(
    @CurrentOrg() org: OrgContext,
    @Param("migrationId", id) migrationId: string,
  ) {
    return this.migrations.get(org, migrationId);
  }

  /** Stage a file: the CSV or .xlsx is the body. */
  @Post(":migrationId/files")
  @RequirePermission("journals.post")
  @ApiConsumes("application/octet-stream")
  upload(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("migrationId", id) migrationId: string,
    @Query(new ZodPipe(FileQuery)) q: z.infer<typeof FileQuery>,
    @Body() body: unknown,
  ) {
    return this.migrations.upload(org, user, migrationId, {
      kind: q.kind,
      fileName: q.fileName,
      content: bytesOf(body),
    });
  }

  @Delete(":migrationId/files/:kind")
  @RequirePermission("journals.post")
  removeFile(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("migrationId", id) migrationId: string,
    @Param("kind", KindParam)
    kind: z.infer<(typeof FileQuery)["shape"]["kind"]>,
  ) {
    return this.migrations.removeFile(org, user, migrationId, kind);
  }

  @Put(":migrationId/mapping")
  @RequirePermission("journals.post")
  @ApiBody({ schema: openApi(MappingBody) })
  mapping(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("migrationId", id) migrationId: string,
    @Body(new ZodPipe(MappingBody)) body: z.infer<typeof MappingBody>,
  ) {
    return this.migrations.setMapping(org, user, migrationId, body);
  }

  @Post(":migrationId/commit")
  @HttpCode(200)
  @RequirePermission("journals.post")
  @ApiBody({ schema: openApi(CommitBody) })
  commit(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("migrationId", id) migrationId: string,
    @Body(new ZodPipe(CommitBody)) body: z.infer<typeof CommitBody>,
  ) {
    return this.migrations.commit(org, user, migrationId, body);
  }

  @Post(":migrationId/discard")
  @HttpCode(200)
  @RequirePermission("journals.post")
  discard(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("migrationId", id) migrationId: string,
  ) {
    return this.migrations.discard(org, user, migrationId);
  }

  @Post(":migrationId/reverse")
  @HttpCode(200)
  @RequirePermission("journals.post")
  reverse(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("migrationId", id) migrationId: string,
  ) {
    return this.migrations.reverse(org, user, migrationId);
  }

  @Get(":migrationId/report")
  @RequirePermission("journals.read")
  report(
    @CurrentOrg() org: OrgContext,
    @Param("migrationId", id) migrationId: string,
  ) {
    return this.migrations.report(org, migrationId);
  }

  @Get(":migrationId/report.csv")
  @RequirePermission("journals.read")
  async reportCsv(
    @CurrentOrg() org: OrgContext,
    @Param("migrationId", id) migrationId: string,
    @Res() res: Response,
  ) {
    const out = Buffer.from(
      await this.migrations.reportCsv(org, migrationId),
      "utf8",
    );
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="migration-report.csv"',
    );
    res.setHeader("Content-Length", String(out.length));
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    res.end(out);
  }
}
