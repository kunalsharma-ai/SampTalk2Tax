/**
 * A small client for GoCardless Bank Account Data (UX-013). Each call gets a fresh access token
 * from the organisation's secret id and key; tokens are not stored. Errors carry the provider's
 * own message where it gave one, never the keys.
 */
export class BankProviderError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
  }
}

export interface Institution {
  id: string;
  name: string;
  bic: string | null;
  historyDays: number;
  logo: string | null;
}

export class GoCardlessClient {
  constructor(
    private readonly baseUrl: string,
    private readonly creds: { secretId: string; secretKey: string },
    private readonly timeoutMs: number,
  ) {}

  private url(path: string) {
    return `${this.baseUrl.replace(/\/$/, '')}${path}`;
  }

  private async call(method: 'GET' | 'POST', path: string, body: unknown, token: string | null): Promise<unknown> {
    let res: Response;
    try {
      res = await fetch(this.url(path), {
        method,
        headers: { accept: 'application/json', 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
        redirect: 'error',
      });
    } catch (e) {
      throw new BankProviderError(`The banking data provider could not be reached (${(e as Error).name === 'TimeoutError' ? 'timed out' : 'connection failed'})`, null);
    }
    const text = await res.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!res.ok) {
      const o = json && typeof json === 'object' ? (json as Record<string, unknown>) : {};
      const detail = typeof o.detail === 'string' ? o.detail : typeof o.summary === 'string' ? o.summary : `HTTP ${res.status}`;
      throw new BankProviderError(`The banking data provider refused the request: ${detail.slice(0, 300)}`, res.status);
    }
    return json;
  }

  async token(): Promise<string> {
    const r = (await this.call('POST', '/token/new/', { secret_id: this.creds.secretId, secret_key: this.creds.secretKey }, null)) as { access?: unknown };
    if (typeof r?.access !== 'string' || !r.access) throw new BankProviderError('The banking data provider gave no access token', null);
    return r.access;
  }

  async institutions(country: string): Promise<Institution[]> {
    const token = await this.token();
    const r = await this.call('GET', `/institutions/?country=${encodeURIComponent(country.toLowerCase())}`, undefined, token);
    if (!Array.isArray(r)) return [];
    return r
      .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && typeof (x as Record<string, unknown>).id === 'string')
      .map((x) => ({
        id: String(x.id).slice(0, 200),
        name: typeof x.name === 'string' ? x.name.slice(0, 300) : String(x.id),
        bic: typeof x.bic === 'string' ? x.bic : null,
        historyDays: Math.max(1, Math.min(730, Number(x.transaction_total_days) || 90)),
        logo: typeof x.logo === 'string' && x.logo.startsWith('https://') ? x.logo : null,
      }));
  }

  /** An end-user agreement and a requisition: returns the link the account holder opens to consent. */
  async startConsent(input: { institutionId: string; historyDays: number; validForDays: number; redirect: string; reference: string }) {
    const token = await this.token();
    const agreement = (await this.call(
      'POST',
      '/agreements/enduser/',
      { institution_id: input.institutionId, max_historical_days: input.historyDays, access_valid_for_days: input.validForDays, access_scope: ['balances', 'details', 'transactions'] },
      token,
    )) as { id?: unknown };
    const agreementId = typeof agreement?.id === 'string' ? agreement.id : null;
    const req = (await this.call(
      'POST',
      '/requisitions/',
      { redirect: input.redirect, institution_id: input.institutionId, reference: input.reference, agreement: agreementId ?? undefined },
      token,
    )) as { id?: unknown; link?: unknown; status?: unknown };
    if (typeof req?.id !== 'string' || typeof req.link !== 'string' || !this.safeLink(req.link)) throw new BankProviderError('The banking data provider gave no consent link', null);
    return { requisitionId: req.id, link: req.link, status: req.status, agreementId };
  }

  /** The consent link must be https, or on the provider's own address (a local stand-in in tests). */
  private safeLink(link: string) {
    try {
      const u = new URL(link);
      return u.protocol === 'https:' || u.origin === new URL(this.baseUrl).origin;
    } catch {
      return false;
    }
  }

  async requisition(id: string): Promise<{ status: unknown; accounts: string[] }> {
    const token = await this.token();
    const r = (await this.call('GET', `/requisitions/${encodeURIComponent(id)}/`, undefined, token)) as { status?: unknown; accounts?: unknown };
    return { status: r?.status, accounts: Array.isArray(r?.accounts) ? r.accounts.filter((a): a is string => typeof a === 'string').slice(0, 50) : [] };
  }

  async accountDetails(id: string): Promise<{ name: string | null; iban: string | null; currency: string | null }> {
    const token = await this.token();
    const r = (await this.call('GET', `/accounts/${encodeURIComponent(id)}/details/`, undefined, token)) as { account?: Record<string, unknown> };
    const a = r?.account ?? {};
    const s = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
    return { name: s(a.name) ?? s(a.ownerName) ?? s(a.product), iban: s(a.iban) ?? s(a.bban), currency: s(a.currency)?.toUpperCase() ?? null };
  }

  async transactions(id: string, from: string, to: string): Promise<unknown[]> {
    const token = await this.token();
    const r = (await this.call('GET', `/accounts/${encodeURIComponent(id)}/transactions/?date_from=${from}&date_to=${to}`, undefined, token)) as { transactions?: { booked?: unknown } };
    const booked = r?.transactions?.booked;
    return Array.isArray(booked) ? booked.slice(0, 10_000) : [];
  }
}
