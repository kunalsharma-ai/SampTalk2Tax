/** A provider refused or could not be reached; the message is safe to show. */
export class BankVerifyError extends Error {
  constructor(
    message: string,
    public readonly status: number | null,
  ) {
    super(message);
    this.name = "BankVerifyError";
  }
}

export interface ValidationAnswer {
  id: string;
  status: string;
  accountStatus: string | null;
  registeredName: string | null;
}

/**
 * The RazorpayX fund account validation API (a small credit to the account that returns the name
 * the bank holds). Basic auth with the organisation's key id and secret; the organisation's own
 * RazorpayX account pays the credit.
 */
export class RazorpayXClient {
  constructor(
    private readonly baseUrl: string,
    private readonly creds: { keyId: string; keySecret: string },
    private readonly timeoutMs: number,
  ) {}

  private async call(
    method: "GET" | "POST",
    path: string,
    body?: unknown,
  ): Promise<Record<string, unknown>> {
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl.replace(/\/$/, "")}${path}`, {
        method,
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          authorization: `Basic ${Buffer.from(`${this.creds.keyId}:${this.creds.keySecret}`).toString("base64")}`,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
        redirect: "error",
      });
    } catch (e) {
      throw new BankVerifyError(
        `The verification provider could not be reached (${(e as Error).name === "TimeoutError" ? "timed out" : "connection failed"})`,
        null,
      );
    }
    const text = await res.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    const o =
      json && typeof json === "object" && !Array.isArray(json)
        ? (json as Record<string, unknown>)
        : {};
    if (!res.ok) {
      const err =
        o.error && typeof o.error === "object"
          ? (o.error as Record<string, unknown>)
          : {};
      const detail =
        typeof err.description === "string"
          ? err.description
          : `HTTP ${res.status}`;
      throw new BankVerifyError(
        `The verification provider refused the request: ${detail.slice(0, 300)}`,
        res.status,
      );
    }
    return o;
  }

  private answer(o: Record<string, unknown>): ValidationAnswer {
    const results =
      o.results && typeof o.results === "object"
        ? (o.results as Record<string, unknown>)
        : {};
    if (typeof o.id !== "string" || typeof o.status !== "string")
      throw new BankVerifyError(
        "The verification provider answered in an unexpected shape",
        null,
      );
    return {
      id: o.id.slice(0, 100),
      status: o.status,
      accountStatus:
        typeof results.account_status === "string"
          ? results.account_status
          : null,
      registeredName:
        typeof results.registered_name === "string"
          ? results.registered_name.slice(0, 200)
          : null,
    };
  }

  async validate(input: {
    sourceAccount: string;
    name: string;
    ifsc: string;
    accountNumber: string;
    reference: string;
  }): Promise<ValidationAnswer> {
    return this.answer(
      await this.call("POST", "/fund_accounts/validations", {
        account_number: input.sourceAccount,
        fund_account: {
          account_type: "bank_account",
          bank_account: {
            name: input.name,
            ifsc: input.ifsc,
            account_number: input.accountNumber,
          },
        },
        amount: 100,
        currency: "INR",
        notes: { reference: input.reference },
      }),
    );
  }

  async get(id: string): Promise<ValidationAnswer> {
    return this.answer(
      await this.call(
        "GET",
        `/fund_accounts/validations/${encodeURIComponent(id)}`,
      ),
    );
  }
}
