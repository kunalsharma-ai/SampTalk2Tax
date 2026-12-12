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
import { ResearchService } from "./research.service";

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-04-01");
const num = z.string().trim().max(24);
const QuoteBody = z
  .object({
    completes: num,
    incidencePercent: num,
    lengthMinutes: num,
    suppliers: z
      .array(
        z
          .object({
            vendorId: z.string().uuid("Choose the supplier"),
            completes: num,
            costPerComplete: num,
          })
          .strict(),
      )
      .max(20, "List at most 20 suppliers"),
    incentivePerComplete: num,
    programming: num,
    dataProcessing: num,
    otherCosts: num,
    managementPercent: num,
    marginPercent: num,
  })
  .strict();
const QuotationBody = z
  .object({
    date,
    validUntil: date,
    accountId: z.string().uuid("Choose the revenue account"),
  })
  .strict();
const FieldworkBody = z
  .object({
    date,
    vendorId: z.string().uuid("Choose the supplier").nullish(),
    interviews: num,
    completes: num,
    note: z
      .string()
      .trim()
      .max(200, "Keep the note under 200 characters")
      .nullish(),
  })
  .strict();
const id = new ZodPipe(z.string().uuid("Not a cost sheet id"));

/** The market research template (PROJ-020 to PROJ-033). */
@ApiTags("project-finance")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/job-costing")
export class ResearchController {
  constructor(private readonly research: ResearchService) {}

  @Get("research")
  @RequirePermission("journals.read")
  list(@CurrentOrg() org: OrgContext) {
    return this.research.list(org);
  }

  @Get("research-template")
  @RequirePermission("journals.read")
  template(@CurrentOrg() org: OrgContext) {
    return this.research.template(org);
  }

  /** Adds the template's research cost accounts; nothing else changes. */
  @Post("research-template/apply")
  @HttpCode(200)
  @RequirePermission("accounts.manage")
  apply(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser) {
    return this.research.applyTemplate(org, user.id);
  }

  @Get("sheets/:id/research")
  @RequirePermission("purchases.read")
  get(@CurrentOrg() org: OrgContext, @Param("id", id) sheetId: string) {
    return this.research.get(org, sheetId);
  }

  @Put("sheets/:id/research/quote")
  @RequirePermission("budgets.manage")
  @ApiBody({ schema: openApi(QuoteBody) })
  quote(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
    @Body(new ZodPipe(QuoteBody)) b: z.infer<typeof QuoteBody>,
  ) {
    return this.research.saveQuote(org, user.id, sheetId, b);
  }

  @Post("sheets/:id/research/quotation")
  @HttpCode(201)
  @RequirePermission("sales.manage")
  @ApiBody({ schema: openApi(QuotationBody) })
  quotation(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
    @Body(new ZodPipe(QuotationBody)) b: z.infer<typeof QuotationBody>,
  ) {
    return this.research.makeQuotation(org, user.id, sheetId, b);
  }

  @Post("sheets/:id/research/fieldwork")
  @HttpCode(200)
  @RequirePermission("budgets.manage")
  @ApiBody({ schema: openApi(FieldworkBody) })
  fieldwork(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
    @Body(new ZodPipe(FieldworkBody)) b: z.infer<typeof FieldworkBody>,
  ) {
    return this.research.recordFieldwork(org, user.id, sheetId, b);
  }
}
