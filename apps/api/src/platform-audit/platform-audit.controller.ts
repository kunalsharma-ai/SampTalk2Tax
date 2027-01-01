import { Controller, Get, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { RequirePlatform } from "../auth/decorators";
import { ZodPipe } from "../common/zod";
import { AUDIT_KINDS, PlatformAuditService } from "./platform-audit.service";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
const Search = z
  .object({
    kind: z.enum(AUDIT_KINDS).optional(),
    action: z
      .string()
      .regex(/^[a-z_]+\.[a-z_.]+$/, "Not an action")
      .max(80)
      .optional(),
    actor: z.string().trim().min(2).max(120).optional(),
    orgId: z.string().uuid("Not an organisation id").optional(),
    from: day.optional(),
    to: day.optional(),
    before: z
      .string()
      .regex(/^\d{1,19}$/, "Not an event id")
      .optional(),
    limit: z.coerce.number().int().min(1).max(200).default(50),
  })
  .strict();

/** Audit log search for platform staff (ADMIN-013): staff actions, support access and security events only. */
@ApiTags("admin")
@ApiBearerAuth()
@Controller("v1/admin/audit")
export class PlatformAuditController {
  constructor(private readonly audit: PlatformAuditService) {}

  @Get()
  @RequirePlatform("platform.read")
  search(@Query(new ZodPipe(Search)) q: z.infer<typeof Search>) {
    return this.audit.search(q);
  }

  @Get("actions")
  @RequirePlatform("platform.read")
  actions() {
    return this.audit.actions();
  }
}
