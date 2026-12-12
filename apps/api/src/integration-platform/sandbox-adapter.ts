import type { IntegrationConnectionDoc } from "../db/collections/integration-platform";

/**
 * The sandbox adapter (INTG-049): a provider that answers like a real one, with fixed records per
 * connector, changes and removals made from the sandbox tools, and failures to simulate, so
 * mapping, retries, rate limits and reconciliation can be tried without the provider's credentials.
 */
export type ProviderRecord = Record<string, unknown> & { id: string };

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfterSeconds: number | null = null,
  ) {
    super(message);
  }
}

const CUSTOMERS = [
  {
    displayName: "Aarav Retail Pvt Ltd",
    email: "accounts@aarav-retail.example",
    phone: "+91 22 4000 1001",
    address: {
      line1: "12 Linking Road",
      city: "Mumbai",
      postcode: "400050",
      country: "in",
    },
  },
  {
    displayName: "Bluefin Analytics LLP",
    email: "finance@bluefin.example",
    phone: "+91 80 4000 2002",
    address: {
      line1: "3 MG Road",
      city: "Bengaluru",
      postcode: "560001",
      country: "in",
    },
  },
  {
    displayName: "Cedar & Co Ltd",
    email: "ap@cedarco.example",
    phone: "+44 20 7000 3003",
    address: {
      line1: "8 King Street",
      city: "London",
      postcode: null,
      country: "gb",
    },
  },
  {
    displayName: "Delta Foods Inc",
    email: "payables@deltafoods.example",
    phone: null,
    address: {
      line1: "500 Market St",
      city: "San Francisco",
      postcode: null,
      country: "us",
    },
  },
];
const VENDORS = [
  {
    displayName: "Everline Logistics",
    email: "billing@everline.example",
    phone: "+91 11 4000 5005",
    address: {
      line1: "Plot 9 Okhla",
      city: "New Delhi",
      postcode: "110020",
      country: "in",
    },
  },
  {
    displayName: "Fernhill Paper Mills",
    email: "sales@fernhill.example",
    phone: null,
    address: {
      line1: "Industrial Area",
      city: "Pune",
      postcode: "411001",
      country: "in",
    },
  },
  {
    displayName: "Granite Cloud Services",
    email: "invoices@granite.example",
    phone: null,
    address: {
      line1: "1 Harbour Way",
      city: "Singapore",
      postcode: null,
      country: "sg",
    },
  },
];

/** The sandbox's records of one kind for a connection, with the sandbox tools' changes applied. */
export function sandboxRecords(
  c: Pick<IntegrationConnectionDoc, "connector" | "sandbox">,
  entity: "CUSTOMER" | "VENDOR",
): ProviderRecord[] {
  const base = entity === "CUSTOMER" ? CUSTOMERS : VENDORS;
  const prefix = `${c.connector}-${entity === "CUSTOMER" ? "C" : "V"}`;
  const removed = new Set(c.sandbox?.removed ?? []);
  return base
    .map(
      (r, i) =>
        ({ id: `${prefix}-${i + 1}`, ...structuredClone(r) }) as ProviderRecord,
    )
    .filter((r) => !removed.has(r.id))
    .map((r) => {
      for (const e of c.sandbox?.edits ?? []) {
        if (e.externalId !== r.id) continue;
        const path = e.field.split(".");
        let o = r as Record<string, unknown>;
        for (const p of path.slice(0, -1))
          o = (o[p] ??= {}) as Record<string, unknown>;
        o[path[path.length - 1]!] = e.value;
      }
      return r;
    });
}

/** Throws the failure the sandbox tools asked for, as the provider would answer it. */
export function sandboxFailure(
  kind: "RATE_LIMIT" | "TRANSIENT" | "AUTH",
): never {
  if (kind === "RATE_LIMIT")
    throw new ProviderError("Too many requests: slow down", 429, 1);
  if (kind === "TRANSIENT")
    throw new ProviderError("The service is unavailable, try again", 503);
  throw new ProviderError("The access token has expired", 401);
}

/** The mapping a new connection starts with: the sandbox's (and most providers') record shape. */
export const STARTING_MAPPING = [
  { from: "displayName", to: "name", transform: "TRIM" },
  { from: "email", to: "email", transform: "LOWER" },
  { from: "phone", to: "phone", transform: "TRIM" },
  { from: "address.line1", to: "address", transform: "TRIM" },
  { from: "address.city", to: "city", transform: "TRIM" },
  { from: "address.postcode", to: "pincode", transform: "TRIM" },
  { from: "address.country", to: "countryCode", transform: "UPPER" },
] as const;
