/**
 * A local stand-in for the RazorpayX fund account validation API that Talk2Tax calls for bank
 * account verification (INTG-005), for tests and previews only. The API's real client talks to it
 * when it runs with BANK_VERIFY_API_URL pointing here. It checks the key id and secret (HTTP basic
 * auth) and the source account, and answers each validation from the accounts it holds: a new
 * validation is "created", and reading it back gives "completed" with the account status and the
 * name the bank holds. Nothing reaches Razorpay or a bank, and no money moves.
 *
 *   const bv = await startBankVerifyStandIn(4562);
 *   bv.accounts.set('50100012345678', { status: 'active', registeredName: 'ACME TRADERS PRIVATE LIMITED' });
 *
 * Run on its own for the browser tests and previews: node test-support/bank-verify-stand-in.mjs
 * (port 4562, or STANDIN_PORT).
 */
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";

export async function startBankVerifyStandIn(port = 0, opts = {}) {
  const keys = {
    keyId: opts.keyId ?? "rzp_test_standin0001",
    keySecret: opts.keySecret ?? "standin-key-secret-0001",
    sourceAccount: opts.sourceAccount ?? "2323230000000001",
  };
  /** Bank accounts the stand-in knows, by account number. Anything else is invalid. */
  const accounts = new Map();
  const validations = new Map();
  const requests = [];
  const json = (res, status, body) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  const error = (res, status, description) =>
    json(res, status, { error: { code: "BAD_REQUEST_ERROR", description } });
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const url = new URL(req.url, "http://x");
      const p = url.pathname.replace(/^\/v1/, "");
      requests.push({ method: req.method, path: p, body });
      const auth = req.headers.authorization ?? "";
      if (
        auth !==
        `Basic ${Buffer.from(`${keys.keyId}:${keys.keySecret}`).toString("base64")}`
      )
        return error(res, 401, "The api key provided is invalid");
      if (req.method === "POST" && p === "/fund_accounts/validations") {
        let b;
        try {
          b = JSON.parse(body);
        } catch {
          return error(res, 400, "The request body is not JSON");
        }
        if (b.account_number !== keys.sourceAccount)
          return error(res, 400, "The account number is invalid");
        const bank = b.fund_account?.bank_account;
        if (
          b.fund_account?.account_type !== "bank_account" ||
          !bank?.ifsc ||
          !bank?.account_number ||
          !bank?.name
        )
          return error(res, 400, "The fund account details are incomplete");
        if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(bank.ifsc))
          return error(res, 400, "The ifsc is invalid");
        const id = `fav_${randomBytes(7).toString("hex")}`;
        const known = accounts.get(bank.account_number);
        const v = {
          id,
          entity: "fund_account.validation",
          status: "created",
          amount: b.amount ?? 100,
          currency: b.currency ?? "INR",
          fund_account: {
            account_type: "bank_account",
            bank_account: { ifsc: bank.ifsc, name: bank.name },
          },
          results: { account_status: null, registered_name: null },
          known,
          created_at: Math.floor(Date.now() / 1000),
        };
        validations.set(id, v);
        const { known: _k, ...out } = v;
        return json(res, 200, out);
      }
      const m = /^\/fund_accounts\/validations\/(fav_[0-9a-f]+)$/.exec(p);
      if (req.method === "GET" && m) {
        const v = validations.get(m[1]);
        if (!v) return error(res, 404, "The id provided does not exist");
        if (v.known?.status === "failed") v.status = "failed";
        else {
          v.status = "completed";
          v.results = v.known
            ? {
                account_status: v.known.status,
                registered_name:
                  v.known.status === "active"
                    ? (v.known.registeredName ?? null)
                    : null,
              }
            : { account_status: "invalid", registered_name: null };
        }
        const { known: _k, ...out } = v;
        return json(res, 200, out);
      }
      error(res, 404, "Not in the stand-in");
    });
  });
  await new Promise((r) => server.listen(port, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}/v1`;
  return {
    url,
    keys,
    accounts,
    validations,
    requests,
    close: () => new Promise((r) => server.close(r)),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const s = await startBankVerifyStandIn(
    Number(process.env.STANDIN_PORT ?? 4562),
  );
  console.log(`Bank verification stand-in on ${s.url}`);
}
