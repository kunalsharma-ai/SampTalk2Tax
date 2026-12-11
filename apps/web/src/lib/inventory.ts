import type { StockMovementKind } from "@talk2tax/accounting-engine";

export type { StockMovementKind };
export type Choice = { id: string; code: string; name: string };

/** Inventory finance (NAV-025): the shapes the inventory API returns. */
export interface StockItemSummary {
  id: string;
  code: string;
  name: string;
  unit: string;
  onHand: string;
  value: string;
  averageCost: string;
  reorderLevel: string | null;
  belowReorder: boolean;
  status: "ACTIVE" | "ARCHIVED";
  inventoryAccountId: string;
  cogsAccountId: string;
  lastMovementDate: string | null;
  /** INV-010/011/013. */
  costingMethod: CostingMethod;
  /** STANDARD (INV-011). */
  standardCost: string | null;
  varianceAccountId: string | null;
}

/** Average (INV-012), first in first out (INV-013) or by batch (INV-010). */
export type CostingMethod = "AVERAGE" | "FIFO" | "BATCH" | "STANDARD";
export const COSTING_LABEL: Record<CostingMethod, string> = {
  AVERAGE: "Weighted average",
  FIFO: "First in, first out (FIFO)",
  BATCH: "By batch (lot)",
  STANDARD: "Standard cost",
};
export const COSTING_HELP: Record<CostingMethod, string> = {
  AVERAGE: "Every unit on hand carries the same cost, recalculated on each receipt.",
  FIFO: "Stock leaves from the oldest receipt still in stock, at that receipt's cost.",
  BATCH: "Each receipt is a named batch; you choose the batch stock leaves from, at its own cost.",
  STANDARD: "Stock is carried at a set cost per unit; what you pay above or below it is a purchase price variance.",
};

export interface StockItemList {
  items: StockItemSummary[];
  totals: { value: string; count: number; belowReorder: number };
  can: { manageItems: boolean; move: boolean };
}

/** Movement kinds as listed, including landed costs (INV-009), which are posted from their own page. */
export type ListedMovementKind = StockMovementKind | "LANDED_COST" | "CUSTOMER_RETURN" | "VENDOR_RETURN" | "REVALUATION";

export interface StockMovement {
  id: string;
  number: string;
  kind: ListedMovementKind;
  date: string;
  quantity: string;
  unitCost: string;
  value: string;
  counted: string | null;
  onHandAfter: string;
  valueAfter: string;
  counterAccount: Choice;
  reference: string | null;
  note: string | null;
  entryId: string | null;
  reversed: boolean;
  reversedOn: string | null;
  reversalEntryId: string | null;
  by: string | null;
  canReverse: boolean;
  /** Where it was recorded (INV-004); null = not in a warehouse. */
  warehouse: string | null;
  /** The issue or receipt a return is made against (INV-006/007). */
  returnOf: string | null;
  /** FIFO and batch items (INV-010/013): the batch, and the receipts stock was taken from. */
  batch: string | null;
  drawnFrom: { layerId: string; number: string; quantity: string; value: string }[];
  /** STANDARD items (INV-011): purchase price variance (positive = paid above standard). */
  variance: string | null;
  paidUnitCost: string | null;
  revaluation: { from: string; to: string; reason: string } | null;
}

export interface CostLayer {
  movementId: string;
  number: string;
  date: string;
  batch: string | null;
  received: string;
  quantity: string;
  value: string;
  unitCost: string;
}

export interface BatchBalance {
  batch: string;
  quantity: string;
  value: string;
  unitCost: string;
}

export interface WarehouseHolding {
  warehouseId: string | null;
  warehouse: string;
  code: string;
  quantity: string;
  value: string;
}

export interface StockTransfer {
  id: string;
  number: string;
  date: string;
  from: { id: string | null; name: string };
  to: { id: string; name: string };
  quantity: string;
  note: string | null;
  cancelled: boolean;
  cancelReason: string | null;
  by: string | null;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  address: string | null;
  status: "ACTIVE" | "ARCHIVED";
  items: number;
  value: string;
}

export interface WarehouseList {
  warehouses: Warehouse[];
  notInWarehouse: { items: number; value: string };
  totalValue: string;
  can: { manage: boolean; move: boolean };
}

export interface WarehouseDetail extends Omit<Warehouse, "items"> {
  items: { itemId: string; code: string; name: string; unit: string; quantity: string; value: string }[];
  can: { manage: boolean; move: boolean };
}

export interface StockItemDetail extends StockItemSummary {
  can: { manageItems: boolean; move: boolean };
  accounts: { inventory: Choice; cogs: Choice; variance: Choice | null };
  variances: { adverse: string; favourable: string; net: string };
  movements: StockMovement[];
  warehouses: WarehouseHolding[];
  transfers: StockTransfer[];
  layers: CostLayer[];
  batches: BatchBalance[];
  layersAgree: boolean;
}

export interface InventoryAccounts {
  /** New items' defaults, set by the industry configuration (INV-021). */
  defaults: { costingMethod: CostingMethod; varianceAccountId: string | null };
  inventory: Choice[];
  cogs: Choice[];
  source: (Choice & { type: string })[];
  expense: Choice[];
}

export interface InventoryValuation {
  asOf: string;
  items: {
    id: string;
    code: string;
    name: string;
    onHand: string;
    value: string;
    averageCost: string;
    belowReorder: boolean;
  }[];
  total: string;
  accounts: {
    accountId: string;
    code: string;
    name: string;
    stockValue: string;
    /** INV-015: production orders' work in progress held in the account (included in stockValue). */
    workInProgress?: string;
    ledgerBalance: string;
    difference: string;
    agrees: boolean;
  }[];
  agrees: boolean;
}

export const MOVEMENT_KIND: Record<StockMovementKind, string> = {
  RECEIPT: "Receipt",
  ISSUE: "Issue",
  WRITE_OFF: "Write-off",
  ADJUSTMENT: "Stock count",
};

export const LISTED_KIND: Record<ListedMovementKind, string> = {
  ...MOVEMENT_KIND,
  LANDED_COST: "Landed cost",
  CUSTOMER_RETURN: "Customer return",
  VENDOR_RETURN: "Return to vendor",
  REVALUATION: "Standard cost revised",
};

export interface LandedCostReceipt {
  id: string;
  number: string;
  date: string;
  item: { id: string; code: string; name: string; unit: string };
  quantity: string;
  value: string;
  reference: string | null;
  landedSoFar: string;
}

export interface LandedCostBatch {
  batch: string;
  date: string;
  description: string;
  basis: "VALUE" | "QUANTITY";
  reference: string | null;
  total: string;
  toStock: string;
  toCostOfSales: string;
  reversed: boolean;
  lines: {
    movementId: string;
    number: string;
    item: { id: string; code: string; name: string };
    receiptNumber: string;
    share: string;
    toStock: string;
    toCostOfSales: string;
    reversed: boolean;
  }[];
}

/** What each movement posts, for the form. */
export const MOVEMENT_HELP: Record<StockMovementKind, string> = {
  RECEIPT:
    "Stock bought or brought in, at the cost of one unit. Posts Dr inventory, Cr the account it came from (a payable, an accrual for goods not yet billed, the bank, or opening equity).",
  ISSUE:
    "Stock sold or used, at the average cost. Posts Dr cost of sales, Cr inventory.",
  WRITE_OFF:
    "Stock lost, damaged or obsolete, at the average cost. Posts Dr the expense you choose, Cr inventory.",
  ADJUSTMENT:
    "Enter the quantity counted. The difference is posted at the average cost against the expense you choose: a shortfall is a cost, stock found reduces it.",
};
