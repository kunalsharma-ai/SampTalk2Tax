import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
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
import { ManufacturingService } from "./manufacturing.service";

const uuid = (m: string) => z.string().uuid(m);
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-04-01");
const qty = z.string().trim().max(20, "Use a quantity like 12.5");
const text = (max: number) =>
  z.string().trim().max(max, `Keep it under ${max} characters`).nullish();

const BomBody = z
  .object({
    itemId: uuid("Choose the item to make"),
    outputQuantity: qty,
    components: z
      .array(
        z
          .object({
            itemId: uuid("Choose the stock item"),
            quantity: qty,
            scrapPercent: z.string().trim().max(6).nullish(),
          })
          .strict(),
      )
      .min(1, "Add at least one component")
      .max(100, "Keep a bill under 100 components"),
    conversion: z
      .array(
        z
          .object({
            label: z
              .string()
              .trim()
              .max(80, "Keep the name under 80 characters"),
            accountId: uuid("Choose the account"),
            amount: z.string().trim().max(24, "Use an amount like 500"),
          })
          .strict(),
      )
      .max(20, "Keep it under 20 conversion costs")
      .optional(),
    note: text(500),
  })
  .strict();
const OrderBody = z
  .object({
    bomId: uuid("Choose the bill of materials"),
    quantity: qty,
    startDate: date,
    wipAccountId: uuid("Choose the work-in-progress account"),
    varianceAccountId: uuid("Choose the production variance account"),
    note: text(500),
  })
  .strict();
const IssueBody = z
  .object({
    date,
    lines: z
      .array(
        z
          .object({ itemId: uuid("Choose the stock item"), quantity: qty })
          .strict(),
      )
      .max(100)
      .optional(),
    warehouseId: z.string().uuid("Choose a warehouse").nullish(),
  })
  .strict();
const ConversionBody = z.object({ date, quantity: qty.nullish() }).strict();
const FinishBody = z
  .object({
    date,
    quantity: qty,
    final: z.boolean().optional(),
    warehouseId: z.string().uuid("Choose a warehouse").nullish(),
    batch: text(40),
  })
  .strict();
const CloseBody = z
  .object({
    date,
    reason: z
      .string()
      .trim()
      .min(1, "Say why the order is being closed")
      .max(500, "Keep it under 500 characters"),
  })
  .strict();
const BomQuery = z.object({ quantity: z.string().max(20).optional() });
const ListBomQuery = z.object({ all: z.enum(["true", "false"]).optional() });
const ListOrderQuery = z.object({
  status: z.enum(["OPEN", "COMPLETED", "CLOSED", "CANCELLED"]).optional(),
});
const id = (what: string) => new ZodPipe(z.string().uuid(`Not a ${what} id`));

/** Bills of materials and production orders (INV-014/015/016). */
@ApiTags("manufacturing")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/manufacturing")
export class ManufacturingController {
  constructor(private readonly mfg: ManufacturingService) {}

  @Get("accounts")
  @RequirePermission("journals.read")
  accounts() {
    return this.mfg.accountChoices();
  }

  @Get("boms")
  @RequirePermission("journals.read")
  boms(
    @CurrentOrg() org: OrgContext,
    @Query(new ZodPipe(ListBomQuery)) q: z.infer<typeof ListBomQuery>,
  ) {
    return this.mfg.listBoms(org, { all: q.all === "true" });
  }

  /** A bill with its cost rolled up for a quantity (default: one batch). */
  @Get("boms/:id")
  @RequirePermission("journals.read")
  bom(
    @CurrentOrg() org: OrgContext,
    @Param("id", id("bill of materials")) bomId: string,
    @Query(new ZodPipe(BomQuery)) q: z.infer<typeof BomQuery>,
  ) {
    return this.mfg.getBom(org, bomId, q.quantity);
  }

  /** Add a bill, or a new version of an item's bill. */
  @Post("boms")
  @RequirePermission("accounts.manage")
  @ApiBody({ schema: openApi(BomBody) })
  createBom(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(BomBody)) b: z.infer<typeof BomBody>,
  ) {
    return this.mfg.createBom(org, user.id, b);
  }

  @Post("boms/:id/archive")
  @HttpCode(200)
  @RequirePermission("accounts.manage")
  archiveBom(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id("bill of materials")) bomId: string,
  ) {
    return this.mfg.archiveBom(org, user.id, bomId);
  }

  @Get("orders")
  @RequirePermission("journals.read")
  orders(
    @CurrentOrg() org: OrgContext,
    @Query(new ZodPipe(ListOrderQuery)) q: z.infer<typeof ListOrderQuery>,
  ) {
    return this.mfg.listOrders(org, q.status);
  }

  @Get("orders/:id")
  @RequirePermission("journals.read")
  order(
    @CurrentOrg() org: OrgContext,
    @Param("id", id("production order")) orderId: string,
  ) {
    return this.mfg.getOrder(org, orderId);
  }

  @Post("orders")
  @RequirePermission("journals.post")
  @ApiBody({ schema: openApi(OrderBody) })
  createOrder(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(OrderBody)) b: z.infer<typeof OrderBody>,
  ) {
    return this.mfg.createOrder(org, user.id, b);
  }

  /** Issue materials to work in progress. */
  @Post("orders/:id/issue")
  @HttpCode(200)
  @RequirePermission("journals.post")
  @ApiBody({ schema: openApi(IssueBody) })
  issue(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id("production order")) orderId: string,
    @Body(new ZodPipe(IssueBody)) b: z.infer<typeof IssueBody>,
  ) {
    return this.mfg.issueMaterials(org, user.id, orderId, b);
  }

  /** Absorb labour and overhead into work in progress. */
  @Post("orders/:id/conversion")
  @HttpCode(200)
  @RequirePermission("journals.post")
  @ApiBody({ schema: openApi(ConversionBody) })
  conversion(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id("production order")) orderId: string,
    @Body(new ZodPipe(ConversionBody)) b: z.infer<typeof ConversionBody>,
  ) {
    return this.mfg.applyConversion(org, user.id, orderId, b);
  }

  /** Bring finished goods into stock. */
  @Post("orders/:id/finish")
  @HttpCode(200)
  @RequirePermission("journals.post")
  @ApiBody({ schema: openApi(FinishBody) })
  finish(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id("production order")) orderId: string,
    @Body(new ZodPipe(FinishBody)) b: z.infer<typeof FinishBody>,
  ) {
    return this.mfg.finish(org, user.id, orderId, b);
  }

  @Post("orders/:id/close")
  @HttpCode(200)
  @RequirePermission("journals.post")
  @ApiBody({ schema: openApi(CloseBody) })
  close(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id("production order")) orderId: string,
    @Body(new ZodPipe(CloseBody)) b: z.infer<typeof CloseBody>,
  ) {
    return this.mfg.close(org, user.id, orderId, b);
  }

  @Post("orders/:id/cancel")
  @HttpCode(200)
  @RequirePermission("journals.post")
  cancel(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id("production order")) orderId: string,
  ) {
    return this.mfg.cancel(org, user.id, orderId);
  }
}
