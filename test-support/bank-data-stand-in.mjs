/**
 * A local stand-in for the parts of the GoCardless Bank Account Data API that Talk2Tax calls
 * (UX-013), for tests and previews only. The API's real client talks to it when it runs with
 * BANK_DATA_API_URL pointing here. It checks the secret id and key, hands out tokens, lists a
 * few made-up banks, keeps agreements and requisitions in memory, serves a plain consent page
 * and returns booked transactions in the provider's shape. Nothing reaches GoCardless or a bank.
 *
 *   const bank = await startBankDataStandIn(4561);
 *   bank.approve(requisitionId);                       // as if the account holder consented
 *   bank.accounts.get('acc-gbp-1').booked.push({ … }); // add transactions
 *
 * Run on its own for the browser tests and previews: node test-support/bank-data-stand-in.mjs
 * (port 4561, or STANDIN_PORT).
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';

export async function startBankDataStandIn(port = 0, opts = {}) {
  const keys = { secretId: opts.secretId ?? 'standin-secret-id-0001', secretKey: opts.secretKey ?? 'standin-secret-key-0001' };
  const tokens = new Set();
  const institutions = [
    { id: 'STANDIN_BANK_GB', name: 'Stand-in Bank', bic: 'STNDGB2L', transaction_total_days: '540', countries: ['GB'], logo: 'https://example.com/logo.png' },
    { id: 'STANDIN_BUILDING_SOCIETY_GB', name: 'Stand-in Building Society', bic: 'STBSGB21', transaction_total_days: '90', countries: ['GB'], logo: '' },
    { id: 'STANDIN_BANK_IN', name: 'Stand-in Bank India', bic: 'STNDINBB', transaction_total_days: '365', countries: ['IN'], logo: '' },
  ];
  const agreements = new Map();
  const requisitions = new Map();
  /** Accounts every consent covers, with their booked transactions. */
  const accounts = new Map([
    [
      'acc-gbp-1',
      {
        details: { iban: 'GB33BUKB20201555555555', currency: 'GBP', name: 'Business Current Account', ownerName: 'Stand-in Ltd' },
        booked: [
          {
            transactionId: 'tx-1001',
            bookingDate: daysAgo(3),
            transactionAmount: { amount: '-120.50', currency: 'GBP' },
            creditorName: 'Office Supplies Ltd',
            remittanceInformationUnstructured: 'Invoice OS-77',
            endToEndId: 'E2E-1001',
          },
          {
            transactionId: 'tx-1002',
            bookingDate: daysAgo(2),
            transactionAmount: { amount: '2400.00', currency: 'GBP' },
            debtorName: 'Acme Customer plc',
            remittanceInformationUnstructured: 'INV-0042',
          },
          { internalTransactionId: 'int-1003', valueDate: daysAgo(1), transactionAmount: { amount: '-15.00', currency: 'GBP' }, remittanceInformationUnstructuredArray: ['Monthly account fee'] },
        ],
      },
    ],
    ['acc-eur-1', { details: { iban: 'DE89370400440532013000', currency: 'EUR', product: 'Euro Account' }, booked: [] }],
  ]);
  const requests = [];
  let base = '';

  function daysAgo(n) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - n);
    return d.toISOString().slice(0, 10);
  }

  const json = (res, status, body) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  const authed = (req) => {
    const h = req.headers.authorization ?? '';
    return h.startsWith('Bearer ') && tokens.has(h.slice(7));
  };

  function approve(requisitionId) {
    const r = requisitions.get(requisitionId);
    if (!r) return null;
    r.status = 'LN';
    r.accounts = [...accounts.keys()];
    return r;
  }

  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const url = new URL(req.url ?? '/', 'http://x');
      const p = url.pathname.replace(/^\/api\/v2/, '');
      requests.push({ method: req.method ?? 'GET', path: p + url.search, body });
      let b = {};
      try {
        b = body ? JSON.parse(body) : {};
      } catch {
        return json(res, 400, { summary: 'Invalid JSON', status_code: 400 });
      }

      if (req.method === 'POST' && p === '/token/new/') {
        if (b.secret_id !== keys.secretId || b.secret_key !== keys.secretKey)
          return json(res, 401, { summary: 'Authentication failed', detail: 'No active account found with the given credentials', status_code: 401 });
        const access = randomBytes(24).toString('hex');
        tokens.add(access);
        return json(res, 200, { access, access_expires: 86400, refresh: randomBytes(24).toString('hex'), refresh_expires: 2592000 });
      }

      // The consent page the account holder opens; "Allow" approves and goes back to Talk2Tax.
      let m = /^\/consent\/([\w-]+)$/.exec(p);
      if (m && requisitions.has(m[1])) {
        const r = requisitions.get(m[1]);
        if (req.method === 'POST') {
          approve(r.id);
          return res.writeHead(303, { location: r.redirect }).end();
        }
        return res
          .writeHead(200, { 'content-type': 'text/html' })
          .end(
            `<!doctype html><title>Stand-in bank consent</title><h1>Stand-in bank consent</h1><p>Allow Talk2Tax to read your account details and transactions?</p><form method="post"><button>Allow</button></form>`,
          );
      }

      if (p === '/favicon.ico') return res.writeHead(204).end();
      if (!authed(req)) return json(res, 401, { summary: 'Invalid token', detail: 'Token is invalid or expired', status_code: 401 });

      if (req.method === 'GET' && p === '/institutions/') {
        const country = (url.searchParams.get('country') ?? '').toUpperCase();
        return json(
          res,
          200,
          institutions.filter((i) => i.countries.includes(country)),
        );
      }
      if (req.method === 'POST' && p === '/agreements/enduser/') {
        if (!institutions.some((i) => i.id === b.institution_id))
          return json(res, 400, { institution_id: { summary: 'Unknown Institution ID', detail: `Get Institution IDs from /institutions/?country={$COUNTRY_CODE}` }, status_code: 400 });
        const a = {
          id: randomUUID(),
          created: new Date().toISOString(),
          institution_id: b.institution_id,
          max_historical_days: b.max_historical_days,
          access_valid_for_days: b.access_valid_for_days,
          access_scope: b.access_scope,
        };
        agreements.set(a.id, a);
        return json(res, 201, a);
      }
      if (req.method === 'POST' && p === '/requisitions/') {
        if (!institutions.some((i) => i.id === b.institution_id)) return json(res, 400, { summary: 'Unknown Institution ID', status_code: 400 });
        if ([...requisitions.values()].some((r) => r.reference === b.reference)) return json(res, 400, { reference: { summary: 'Client reference must be unique' }, status_code: 400 });
        const id = randomUUID();
        const r = {
          id,
          created: new Date().toISOString(),
          redirect: b.redirect,
          status: 'CR',
          institution_id: b.institution_id,
          agreement: b.agreement ?? null,
          reference: b.reference,
          accounts: [],
          link: '',
        };
        r.link = `${base}/consent/${id}`;
        requisitions.set(id, r);
        return json(res, 201, r);
      }
      m = /^\/requisitions\/([\w-]+)\/$/.exec(p);
      if (req.method === 'GET' && m) {
        const r = requisitions.get(m[1]);
        return r ? json(res, 200, r) : json(res, 404, { summary: 'Not found.', detail: 'Not found.', status_code: 404 });
      }
      m = /^\/accounts\/([\w-]+)\/(details|transactions)\/$/.exec(p);
      if (req.method === 'GET' && m) {
        const a = accounts.get(m[1]);
        if (!a) return json(res, 404, { summary: 'Account ID not found', status_code: 404 });
        if (m[2] === 'details') return json(res, 200, { account: a.details });
        const from = url.searchParams.get('date_from') ?? '0000-00-00';
        const to = url.searchParams.get('date_to') ?? '9999-99-99';
        const inRange = (t) => {
          const d = t.bookingDate ?? t.valueDate;
          return d >= from && d <= to;
        };
        return json(res, 200, { transactions: { booked: a.booked.filter(inRange), pending: [] } });
      }
      json(res, 404, { summary: 'Not in the stand-in', status_code: 404 });
    });
  });
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  return { url: base, keys, institutions, agreements, requisitions, accounts, requests, approve, daysAgo, close: () => new Promise((r) => server.close(r)) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const s = await startBankDataStandIn(Number(process.env.STANDIN_PORT ?? 4561));
  console.log(`Bank data stand-in on ${s.url}`);
}
