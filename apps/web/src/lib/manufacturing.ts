import type { Choice } from "@/lib/inventory";

/** Manufacturing (INV-014/015/016): the shapes the manufacturing API returns. */
export type ItemRef = { id: string; code: string; name: string; unit: string };

export interface BomSummary {
  id: string;
  version: number;
  status: "ACTIVE" | "SUPERSEDED" | "ARCHIVED";
  item: ItemRef;
  outputQuantity: string;
  components: number;
  unitCost: string | null;
  createdAt: string;
}

export interface BomDetail {
  id: string;
  version: number;
  status: BomSummary["status"];
  note: string | null;
  item: ItemRef;
  outputQuantity: string;
  quantity: string;
  components: {
    item: ItemRef;
    quantity: string;
    scrapPercent: string | null;
    required: string;
    unitCost: string | null;
    cost: string | null;
  }[];
  conversion: {
    label: string;
    amount: string;
    account: Choice;
    forQuantity: string;
  }[];
  rollup: {
    material: string;
    conversion: string;
    total: string;
    unitCost: string;
    complete: boolean;
    missingCosts: string[];
  };
  versions: {
    id: string;
    version: number;
    status: BomSummary["status"];
    createdAt: string;
  }[];
  can: { manageBoms: boolean; produce: boolean };
}

export type OrderStatus = "OPEN" | "COMPLETED" | "CLOSED" | "CANCELLED";
export const ORDER_STATUS: Record<
  OrderStatus,
  { label: string; tone: "accent" | "positive" | "neutral" | "warning" }
> = {
  OPEN: { label: "In progress", tone: "accent" },
  COMPLETED: { label: "Completed", tone: "positive" },
  CLOSED: { label: "Closed", tone: "warning" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export interface OrderSummary {
  id: string;
  number: string;
  status: OrderStatus;
  item: ItemRef;
  plannedQuantity: string;
  completedQuantity: string;
  startDate: string;
  wip: string;
}

export const EVENT_LABEL = {
  ISSUE: "Materials issued",
  CONVERSION: "Labour and overhead",
  COMPLETION: "Goods finished",
  CLOSE: "Closed",
} as const;

export interface OrderDetail {
  id: string;
  number: string;
  status: OrderStatus;
  note: string | null;
  startDate: string;
  item: ItemRef;
  bom: {
    id: string;
    version: number;
    outputQuantity: string;
    status: BomSummary["status"];
  };
  plannedQuantity: string;
  accounts: { wip: Choice; variance: Choice };
  position: {
    material: string;
    conversion: string;
    completedQuantity: string;
    completedValue: string;
    closedVariance: string;
    balance: string;
    unitCost: string | null;
  };
  expected: {
    material: string;
    conversion: string;
    total: string;
    unitCost: string;
    complete: boolean;
  };
  conversionAppliedFor: string;
  materials: {
    item: ItemRef;
    required: string;
    issued: string;
    toIssue: string;
    onHand: string;
    usage: { allowed: string; quantity: string; value: string | null };
  }[];
  events: {
    kind: keyof typeof EVENT_LABEL;
    date: string;
    item: ItemRef | null;
    quantity: string | null;
    value: string;
    label: string;
    movementId: string | null;
  }[];
  can: { manageBoms: boolean; produce: boolean; act: boolean };
}

export interface ManufacturingAccounts {
  wip: Choice[];
  absorbed: Choice[];
  variance: Choice[];
}
