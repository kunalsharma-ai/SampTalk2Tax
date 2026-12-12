import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from "@nestjs/swagger";
import { VAULT_KINDS } from "@talk2tax/tax-engine";
import { z } from "zod";
import {
  AuthUser,
  CurrentOrg,
  CurrentUser,
  OrgContext,
  RequirePermission,
} from "../auth/decorators";
import { openApi, ZodPipe } from "../common/zod";
import { DocumentVaultService } from "./document-vault.service";

const bytesOf = (body: unknown): Buffer =>
  typeof body === "string" || Array.isArray(body) || !Buffer.isBuffer(body)
    ? Buffer.alloc(0)
    : body;
const ListQuery = z
  .object({
    kind: z.enum(VAULT_KINDS).optional(),
    q: z.string().trim().max(200).optional(),
    review: z
      .enum(["true", "false"])
      .optional()
      .transform((v) => v === "true"),
    expiringDays: z.coerce.number().int().min(0).max(3650).optional(),
  })
  .strict();
const FileQuery = z
  .object({
    fileName: z.string().trim().min(1, "Name the file").max(255),
    title: z.string().trim().max(200).optional(),
  })
  .strict();
const VersionQuery = z
  .object({
    fileName: z.string().trim().min(1).max(255),
    note: z
      .string()
      .trim()
      .min(3, "Say why the file changed, in at least 3 characters")
      .max(500, "Keep the note under 500 characters"),
  })
  .strict();
const CompareQuery = z
  .object({ from: z.string().uuid(), to: z.string().uuid() })
  .strict();
const UpdateBody = z
  .object({
    title: z
      .string()
      .trim()
      .max(200, "Keep the title under 200 characters")
      .optional(),
    kind: z.enum(VAULT_KINDS).optional(),
    contactId: z.string().uuid().nullish(),
    tags: z.array(z.string().trim().max(40)).max(10).optional(),
  })
  .strict();
const FIELD_KEYS = [
  "documentNumber",
  "documentDate",
  "totalAmount",
  "gstin",
  "pan",
  "dueDate",
  "expiryDate",
  "currency",
] as const;
const DecisionBody = z
  .object({
    action: z.enum(["CONFIRM", "CORRECT", "REJECT"]),
    value: z.string().max(200).nullish(),
  })
  .strict();
const id = new ZodPipe(z.string().uuid("Not a vault document id"));
const fieldKey = new ZodPipe(z.enum(FIELD_KEYS));

/** The financial document vault (DOC-001 to DOC-027). */
@ApiTags("document-vault")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/document-vault")
export class DocumentVaultController {
  constructor(private readonly vault: DocumentVaultService) {}

  @Get()
  @RequirePermission("journals.read")
  list(
    @CurrentOrg() org: OrgContext,
    @Query(new ZodPipe(ListQuery)) q: z.infer<typeof ListQuery>,
  ) {
    return this.vault.list(org, q);
  }

  /** File a document: the PDF or photo is the body. */
  @Post()
  @RequirePermission("journals.create")
  @ApiConsumes("application/octet-stream")
  file(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Query(new ZodPipe(FileQuery)) q: z.infer<typeof FileQuery>,
    @Body() body: unknown,
  ) {
    return this.vault.file(org, user, {
      fileName: q.fileName,
      title: q.title,
      content: bytesOf(body),
    });
  }

  @Get(":documentId")
  @RequirePermission("journals.read")
  get(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("documentId", id) documentId: string,
  ) {
    return this.vault.get(org, user, documentId);
  }

  @Patch(":documentId")
  @RequirePermission("journals.create")
  @ApiBody({ schema: openApi(UpdateBody) })
  update(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("documentId", id) documentId: string,
    @Body(new ZodPipe(UpdateBody)) body: z.infer<typeof UpdateBody>,
  ) {
    return this.vault.update(org, user, documentId, body);
  }

  @Post(":documentId/versions")
  @RequirePermission("journals.create")
  @ApiConsumes("application/octet-stream")
  newVersion(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("documentId", id) documentId: string,
    @Query(new ZodPipe(VersionQuery)) q: z.infer<typeof VersionQuery>,
    @Body() body: unknown,
  ) {
    return this.vault.newVersion(org, user, documentId, {
      ...q,
      content: bytesOf(body),
    });
  }

  @Get(":documentId/compare")
  @RequirePermission("journals.read")
  compare(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("documentId", id) documentId: string,
    @Query(new ZodPipe(CompareQuery)) q: z.infer<typeof CompareQuery>,
  ) {
    return this.vault.compare(org, user, documentId, q.from, q.to);
  }

  @Post(":documentId/fields/:key")
  @HttpCode(200)
  @RequirePermission("journals.create")
  @ApiBody({ schema: openApi(DecisionBody) })
  decide(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("documentId", id) documentId: string,
    @Param("key", fieldKey) key: (typeof FIELD_KEYS)[number],
    @Body(new ZodPipe(DecisionBody)) body: z.infer<typeof DecisionBody>,
  ) {
    return this.vault.decideField(org, user, documentId, key, body);
  }
}
