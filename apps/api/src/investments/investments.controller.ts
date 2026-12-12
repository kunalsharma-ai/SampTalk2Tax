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
import { InvestmentsService } from "./investments.service";

const id = z.string().uuid("Not an investment id");
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-04-01");
const num = z.string().trim().max(20);
const account = (message: string) => z.string().uuid(message);
const InvestmentBody = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Give the investment a name")
      .max(120, "Keep the name under 120 characters"),
    kind: z.enum([
      "MUTUAL_FUND",
      "LISTED_SHARE",
      "BOND",
      "TREASURY_BILL",
      "COMMERCIAL_PAPER",
      "OTHER",
    ]),
    issuer: z
      .string()
      .trim()
      .min(1, "Name the issuer or fund house")
      .max(120, "Keep it under 120 characters"),
    identifier: z
      .string()
      .trim()
      .max(40, "Keep it under 40 characters")
      .nullish(),
    maturityDate: date.nullish(),
    couponRate: num.nullish(),
    investmentAccountId: account("Choose the investment account"),
    bankAccountId: account("Choose the bank account"),
    incomeAccountId: account("Choose the income account"),
    gainAccountId: account("Choose the account for gains and losses on sale"),
  })
  .strict();
const EventBody = z
  .object({
    kind: z.enum(["BUY", "SELL", "INCOME", "PRICE"]),
    date,
    units: num.nullish(),
    amount: num.nullish(),
    price: num.nullish(),
    incomeKind: z.enum(["DIVIDEND", "INTEREST", "OTHER"]).nullish(),
  })
  .strict();
const ReverseBody = z.object({ date }).strict();

/**
 * Investments (TRS-012): holdings at cost, trades and income posted to the books, recorded prices
 * and the portfolio with fixed deposits. Reading needs journals.read; recording needs loans.manage.
 */
@ApiTags("investments")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/investments")
export class InvestmentsController {
  constructor(private readonly svc: InvestmentsService) {}

  @Get()
  @RequirePermission("journals.read")
  list(@CurrentOrg() org: OrgContext) {
    return this.svc.list(org);
  }

  @Get("accounts")
  @RequirePermission("journals.read")
  accounts() {
    return this.svc.accountChoices();
  }

  @Get(":id")
  @RequirePermission("journals.read")
  get(
    @CurrentOrg() org: OrgContext,
    @Param("id", new ZodPipe(id)) investmentId: string,
  ) {
    return this.svc.get(org, investmentId);
  }

  @Post()
  @RequirePermission("loans.manage")
  @ApiBody({ schema: openApi(InvestmentBody) })
  create(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(InvestmentBody)) b: z.infer<typeof InvestmentBody>,
  ) {
    return this.svc.create(org, user.id, b);
  }

  /** A purchase, a sale, income received (each posted) or a market price (not posted). */
  @Post(":id/events")
  @RequirePermission("loans.manage")
  @ApiBody({ schema: openApi(EventBody) })
  record(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(id)) investmentId: string,
    @Body(new ZodPipe(EventBody)) b: z.infer<typeof EventBody>,
  ) {
    return this.svc.record(org, user.id, investmentId, b);
  }

  @Post(":id/events/:eventId/reverse")
  @HttpCode(200)
  @RequirePermission("loans.manage")
  @ApiBody({ schema: openApi(ReverseBody) })
  reverse(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(id)) investmentId: string,
    @Param("eventId", new ZodPipe(z.string().uuid())) eventId: string,
    @Body(new ZodPipe(ReverseBody)) b: z.infer<typeof ReverseBody>,
  ) {
    return this.svc.reverse(org, user.id, investmentId, eventId, b);
  }
}
