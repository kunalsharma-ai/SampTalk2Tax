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
import { z } from "zod";
import {
  AuthUser,
  CurrentOrg,
  CurrentUser,
  OrgContext,
  RequirePermission,
} from "../auth/decorators";
import { openApi, ZodPipe } from "../common/zod";
import { RequisitionsService } from "./requisitions.service";

const id = z.string().uuid("Not a requisition id");
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-04-01");
const text = (max: number) =>
  z.string().trim().max(max, `Keep it under ${max} characters`).nullish();
const RequisitionBody = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Say what is being bought")
      .max(200, "Keep the title under 200 characters"),
    justification: text(1000),
    neededBy: date,
    lines: z
      .array(
        z
          .object({
            description: z
              .string()
              .trim()
              .max(500, "Keep each description under 500 characters"),
            quantity: z.string().trim().max(20),
            unit: text(20),
            estimatedUnitPrice: z.string().trim().max(24),
            accountId: z
              .string()
              .uuid("Choose the account it will be charged to"),
          })
          .strict(),
      )
      .min(1, "Add at least one line")
      .max(100, "Keep it to 100 lines"),
  })
  .strict();
const DecideBody = z
  .object({ decision: z.enum(["APPROVE", "REJECT"]), note: text(1000) })
  .strict();
const CancelBody = z
  .object({
    reason: z
      .string()
      .trim()
      .min(1, "Say why it is cancelled")
      .max(500, "Keep it under 500 characters"),
  })
  .strict();
const QuoteRequestBody = z
  .object({
    vendorIds: z
      .array(z.string().uuid("Not a vendor id"))
      .min(1, "Choose at least one vendor")
      .max(20, "Ask at most 20 vendors at once"),
    respondBy: date,
    message: text(2000),
  })
  .strict();
const QuoteBody = z
  .object({
    vendorId: z.string().uuid("Choose the vendor"),
    receivedOn: date,
    validUntil: date,
    leadTimeDays: z.number().int("Give whole days").min(0).max(365),
    reference: text(60),
    lines: z
      .array(
        z
          .object({
            lineId: z.string().uuid(),
            unitPrice: z.string().trim().max(24),
          })
          .strict(),
      )
      .max(100),
  })
  .strict();
const AwardBody = z
  .object({ quoteId: z.string().uuid("Choose the quote"), reason: text(500) })
  .strict();
const ListQuery = z.object({
  status: z
    .enum([
      "DRAFT",
      "SUBMITTED",
      "APPROVED",
      "REJECTED",
      "ORDERED",
      "CANCELLED",
    ])
    .optional(),
  mine: z.enum(["true", "false"]).optional(),
});

@ApiTags("procurement")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/procurement/requisitions")
export class RequisitionsController {
  constructor(private readonly requisitions: RequisitionsService) {}

  /** Requisitions, newest first, with how many wait for approval, sourcing and ordering. */
  @Get()
  @RequirePermission("purchases.read")
  list(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Query(new ZodPipe(ListQuery)) q: z.infer<typeof ListQuery>,
  ) {
    return this.requisitions.list(org, user.id, {
      status: q.status,
      mine: q.mine === "true",
    });
  }

  /** Accounts a line may be charged to. */
  @Get("accounts")
  @RequirePermission("purchases.read")
  accounts() {
    return this.requisitions.accountChoices();
  }

  /** One requisition with its quotes and their comparison. */
  @Get(":id")
  @RequirePermission("purchases.read")
  get(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(id)) rid: string,
  ) {
    return this.requisitions.get(org, user.id, rid);
  }

  /** Ask to buy something (saved as a draft). */
  @Post()
  @RequirePermission("purchases.read")
  @ApiBody({ schema: openApi(RequisitionBody) })
  create(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(RequisitionBody)) b: z.infer<typeof RequisitionBody>,
  ) {
    return this.requisitions.create(org, user.id, b);
  }

  /** Change a draft. */
  @Put(":id")
  @RequirePermission("purchases.read")
  @ApiBody({ schema: openApi(RequisitionBody) })
  update(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(id)) rid: string,
    @Body(new ZodPipe(RequisitionBody)) b: z.infer<typeof RequisitionBody>,
  ) {
    return this.requisitions.update(org, user.id, rid, b);
  }

  /** Send a draft for approval. */
  @Post(":id/submit")
  @HttpCode(200)
  @RequirePermission("purchases.read")
  submit(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(id)) rid: string,
  ) {
    return this.requisitions.submit(org, user.id, rid);
  }

  /** Approve or reject (never your own). */
  @Post(":id/decide")
  @HttpCode(200)
  @RequirePermission("approvals.decide")
  @ApiBody({ schema: openApi(DecideBody) })
  decide(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(id)) rid: string,
    @Body(new ZodPipe(DecideBody)) b: z.infer<typeof DecideBody>,
  ) {
    return this.requisitions.decide(org, user.id, rid, b);
  }

  /** Cancel a requisition that has not been ordered. */
  @Post(":id/cancel")
  @HttpCode(200)
  @RequirePermission("purchases.read")
  @ApiBody({ schema: openApi(CancelBody) })
  cancel(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(id)) rid: string,
    @Body(new ZodPipe(CancelBody)) b: z.infer<typeof CancelBody>,
  ) {
    return this.requisitions.cancel(org, user.id, rid, b.reason);
  }

  /** Ask vendors for quotes; those with an email address are emailed the request. */
  @Post(":id/quote-requests")
  @HttpCode(200)
  @RequirePermission("purchases.manage")
  @ApiBody({ schema: openApi(QuoteRequestBody) })
  requestQuotes(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(id)) rid: string,
    @Body(new ZodPipe(QuoteRequestBody)) b: z.infer<typeof QuoteRequestBody>,
  ) {
    return this.requisitions.requestQuotes(org, user.id, rid, b);
  }

  /** Record a vendor's quote. */
  @Post(":id/quotes")
  @RequirePermission("purchases.manage")
  @ApiBody({ schema: openApi(QuoteBody) })
  recordQuote(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(id)) rid: string,
    @Body(new ZodPipe(QuoteBody)) b: z.infer<typeof QuoteBody>,
  ) {
    return this.requisitions.recordQuote(org, user.id, rid, b);
  }

  /** Remove a quote recorded by mistake. */
  @Delete(":id/quotes/:quoteId")
  @RequirePermission("purchases.manage")
  removeQuote(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(id)) rid: string,
    @Param("quoteId", new ZodPipe(z.string().uuid("Not a quote id")))
    quoteId: string,
  ) {
    return this.requisitions.removeQuote(org, user.id, rid, quoteId);
  }

  /** Award a quote: raises a draft purchase order with its prices. */
  @Post(":id/award")
  @HttpCode(200)
  @RequirePermission("purchases.manage")
  @ApiBody({ schema: openApi(AwardBody) })
  award(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(id)) rid: string,
    @Body(new ZodPipe(AwardBody)) b: z.infer<typeof AwardBody>,
  ) {
    return this.requisitions.award(org, user.id, rid, b);
  }
}

const amount = z.string().trim().max(20, "Enter an amount").nullish();
const PolicyBody = z
  .object({ secondApprovalFrom: amount, seniorApprovalFrom: amount })
  .strict();

/** The approval hierarchy for requisitions (PROC-008). */
@ApiTags("procurement")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/procurement/approval-policy")
export class ProcurementPolicyController {
  constructor(private readonly requisitions: RequisitionsService) {}

  @Get()
  @RequirePermission("purchases.read")
  get(@CurrentOrg() org: OrgContext) {
    return this.requisitions.policyOut(org);
  }

  @Put()
  @RequirePermission("org.manage")
  @ApiBody({ schema: openApi(PolicyBody) })
  set(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(PolicyBody)) b: z.infer<typeof PolicyBody>,
  ) {
    return this.requisitions.setPolicy(org, user.id, {
      secondApprovalFrom: b.secondApprovalFrom ?? null,
      seniorApprovalFrom: b.seniorApprovalFrom ?? null,
    });
  }
}
