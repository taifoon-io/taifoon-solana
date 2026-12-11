// Taifoon on Solana: discover the walls, read a wall's 402, plan the x402 `exact` transaction the payer's own account signs and simulate it
// on mainnet, have the facilitator check it, send it to the wall, then read the grade, the listing, the payout and the proof. Nothing
// here holds a key, signs or settles: the payer signs with its own key, and the wall settles through the facilitator its 402 names.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

/** the network, token, programs and facilitators, vendored from the coord language (scripts/vendor.mjs) */
export const RAIL = JSON.parse(readFileSync(new URL('../coord-lang/solana.json', import.meta.url), 'utf8'));
export const SCHEME = RAIL.scheme;

const COORD = () => process.env.TAIFOON_COORD ?? 'https://coord.taifoon.dev';
const b64json = (s) => JSON.parse(Buffer.from(s, 'base64').toString('utf8'));
const toB64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64');

// ── base58, the ed25519 curve check, program-derived addresses ────────────────────────────────────────────────────────
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
export function b58encode(bytes) {
  const b = Buffer.from(bytes); let n = BigInt(`0x${b.toString('hex') || '0'}`); let s = '';
  while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
  for (const x of b) { if (x === 0) s = `1${s}`; else break; }
  return s;
}
export function b58decode(s, size = null) {
  let n = 0n;
  for (const ch of String(s)) { const i = B58.indexOf(ch); if (i < 0) throw new Error('not_base58'); n = n * 58n + BigInt(i); }
  let hex = n === 0n ? '' : n.toString(16); if (hex.length % 2) hex = `0${hex}`;
  let lead = 0; for (const ch of String(s)) { if (ch === '1') lead++; else break; }
  let out = Buffer.concat([Buffer.alloc(lead), Buffer.from(hex, 'hex')]);
  if (size !== null) { if (out.length > size) throw new Error('too_long'); out = Buffer.concat([Buffer.alloc(size - out.length), out]); }
  return out;
}
export const isAddress = (s) => { try { return b58decode(String(s)).length === 32 && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(String(s)); } catch { return false; } }; // a malformed string is not an address
export const isSignature = (s) => { try { return b58decode(String(s)).length === 64 && /^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(String(s)); } catch { return false; } }; // a malformed string is not a signature

const P = 2n ** 255n - 19n;
const mod = (a) => ((a % P) + P) % P;
const pow = (b, e) => { let r = 1n; b = mod(b); while (e > 0n) { if (e & 1n) r = r * b % P; b = b * b % P; e >>= 1n; } return r; };
const D = mod(-121665n * pow(121666n, P - 2n));
const SQRT_M1 = pow(2n, (P - 1n) / 4n);
/** whether 32 bytes decode to a point on ed25519 (a program-derived address must not) */
export function isOnCurve(bytes) {
  const b = Buffer.from(bytes); if (b.length !== 32) return false;
  const le = Buffer.from(b).reverse(); const sign = (b[31] & 0x80) !== 0;
  le[0] &= 0x7f; const y = BigInt(`0x${le.toString('hex')}`);
  if (y >= P) return false;
  const y2 = y * y % P; const u = mod(y2 - 1n); const v = mod(D * y2 + 1n);
  const x2 = u * pow(v, P - 2n) % P;
  if (x2 === 0n) return !sign;
  let x = pow(x2, (P + 3n) / 8n);
  if (x * x % P !== x2) { x = x * SQRT_M1 % P; if (x * x % P !== x2) return false; }
  return true;
}
export function findProgramAddress(seeds, programId) {
  const prog = b58decode(programId, 32);
  for (let bump = 255; bump >= 0; bump--) {
    const h = createHash('sha256'); for (const s of seeds) h.update(Buffer.from(s)); h.update(Buffer.from([bump])); h.update(prog); h.update(Buffer.from('ProgramDerivedAddress'));
    const a = h.digest(); if (!isOnCurve(a)) return [a, bump];
  }
  throw new Error('no_viable_bump');
}
/** the associated token account of (owner, mint), base58 */
export const associatedTokenAccount = (owner, mint = RAIL.token.mint, tokenProgram = RAIL.programs.token) =>
  b58encode(findProgramAddress([b58decode(owner, 32), b58decode(tokenProgram, 32), b58decode(mint, 32)], RAIL.programs.associated_token)[0]);

// ── transport ─────────────────────────────────────────────────────────────────────────────────────────────────────────
async function getJson(url, init) {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) });
  const text = await r.text();
  let body; try { body = JSON.parse(text); } catch { body = { text: text.slice(0, 500) }; } // a non-JSON answer is kept as text for the refusal reason
  return { status: r.status, headers: r.headers, body };
}
/** a read of the coord API; TAIFOON_API_KEY (a free key, POST /v1/register) gives it its own allowance */
export const coord = async (path, init = {}) => (await getJson(`${COORD()}${path}`,
  process.env.TAIFOON_API_KEY ? { ...init, headers: { 'x-api-key': process.env.TAIFOON_API_KEY, ...init.headers } } : init)).body;

/** the healthiest public RPC of the network, as the coord rotation reads it (SOLANA_RPC overrides) */
export async function rpcUrl() {
  if (process.env.SOLANA_RPC) return process.env.SOLANA_RPC;
  const d = await coord(`/v1/rpc/${RAIL.chain_id}`);
  if (!d.best) throw new Error('no_rpc');
  return d.best;
}
export async function rpc(method, params = []) {
  const { body } = await getJson(await rpcUrl(), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  if (body.error) throw new Error(`${method}: ${body.error.message}`);
  return body.result;
}

// ── the walls ─────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * The accepts entries of a 402 that pay on Solana, each checked against the vendored rail; `refused` names the ones that do not.
 * A discovery-document entry is a summary without the window, so `catalog` checks only what it carries.
 */
export function solanaAccepts(accepts = [], { catalog = false } = {}) {
  const ok = []; const refused = [];
  for (const a of accepts) {
    if (a.network !== RAIL.network) continue;
    const why = a.scheme !== SCHEME ? 'invalid_scheme'
      : a.asset !== RAIL.token.mint ? 'asset_mismatch'
      : !catalog && !(Number(a.maxTimeoutSeconds) > 0) ? 'invalid_payment_requirements'
      : !/^[1-9][0-9]*$/.test(String(a.amount)) ? 'invalid_payment_requirements'
      : !isAddress(a.payTo) ? 'invalid_payment_requirements'
      : !catalog && !isAddress(a.extra?.feePayer) ? 'fee_payer_missing'
      : null;
    (why ? refused : ok).push(why ? { scheme: a.scheme, reason: why } : a);
  }
  return { ok, refused };
}

/** Every resource in Taifoon's x402 discovery document that takes a payment on Solana, with its Solana accepts entries. */
export async function discover() {
  const d = await coord('/.well-known/x402');
  return (d.resourceCatalog ?? []).map((r) => ({ resource: r.resource, method: r.method, description: r.description, accepts: solanaAccepts(r.accepts, { catalog: true }).ok }))
    .filter((r) => r.accepts.length);
}

/** A wall's live 402: called with no payment, its PAYMENT-REQUIRED terms decoded and its Solana entries checked. */
export async function terms(url, { method = 'POST', body = {} } = {}) {
  const init = { method, headers: { 'content-type': 'application/json' }, ...(method === 'GET' ? {} : { body: JSON.stringify(body) }) };
  const r = await getJson(url, init);
  const header = r.headers.get('payment-required');
  const req = header ? b64json(header) : r.body?.x402 ?? r.body;
  const { ok, refused } = solanaAccepts(req?.accepts);
  return { status: r.status, x402Version: req?.x402Version ?? null, resource: req?.resource ?? { url }, accepts: ok, refused };
}

// ── the transaction ───────────────────────────────────────────────────────────────────────────────────────────────────
const cu16 = (n) => { const o = []; let v = n; for (;;) { if (v < 0x80) { o.push(v); return Buffer.from(o); } o.push((v & 0x7f) | 0x80); v >>= 7; } };
const u64 = (n) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };
const SIG_BYTES = 64;

/**
 * The unsigned x402 `exact` transaction of an accepts entry, as the wall verifies it: a compute-unit limit, a compute-unit price, then one
 * SPL TransferChecked of the asset from the payer's token account to the payee's, the facilitator's fee payer first and the payer second.
 * Both signature slots are zero: the payer fills its own, the facilitator the fee payer's. Returns base64 wire bytes.
 */
export function buildTransaction(accept, { payer, blockhash }) {
  const feePayer = accept.extra?.feePayer;
  if (!isAddress(payer)) throw new Error('payer_not_address');
  if (!isAddress(feePayer) || !isAddress(accept.payTo) || !isAddress(accept.asset) || !isAddress(blockhash)) throw new Error('accept_not_buildable');
  if (payer === feePayer) throw new Error('payer_is_fee_payer');
  const tokenProgram = RAIL.programs.token;
  const source = associatedTokenAccount(payer, accept.asset, tokenProgram);
  const destination = associatedTokenAccount(accept.payTo, accept.asset, tokenProgram);
  // writable signer, readonly signer, writable accounts, readonly accounts
  const keys = [feePayer, payer, source, destination, accept.asset, RAIL.programs.compute_budget, tokenProgram];
  const at = (k) => keys.indexOf(k);
  const ix = (program, accounts, data) => Buffer.concat([Buffer.from([at(program)]), cu16(accounts.length), Buffer.from(accounts.map(at)), cu16(data.length), data]);
  const limit = Buffer.alloc(5); limit[0] = 2; limit.writeUInt32LE(RAIL.compute.unit_limit, 1);
  const price = Buffer.concat([Buffer.from([3]), u64(RAIL.compute.unit_price_micro_lamports)]);
  const transfer = Buffer.concat([Buffer.from([12]), u64(accept.amount), Buffer.from([RAIL.token.decimals])]);
  const message = Buffer.concat([
    Buffer.from([0x80, 2, 1, 3]), // a v0 message: two signers (one readonly), three readonly accounts that sign nothing
    cu16(keys.length), ...keys.map((k) => b58decode(k, 32)), b58decode(blockhash, 32),
    cu16(3), ix(RAIL.programs.compute_budget, [], limit), ix(RAIL.programs.compute_budget, [], price), ix(tokenProgram, [source, accept.asset, destination, payer], transfer),
    cu16(0), // no address lookups
  ]);
  return { transaction: Buffer.concat([cu16(2), Buffer.alloc(SIG_BYTES * 2), message]).toString('base64'), source, destination, keys };
}

/** A transaction (legacy or v0, base64 wire bytes) read back: its signature slots, fee payer and instructions. Throws on bytes that are not one. */
export function parseTransaction(b64) {
  const b = Buffer.from(String(b64), 'base64'); let o = 0;
  const need = (n) => { if (o + n > b.length) throw new Error('truncated'); };
  const cu = () => { let v = 0; for (let s = 0; s < 21; s += 7) { need(1); const x = b[o++]; v |= (x & 0x7f) << s; if (!(x & 0x80)) return v; } throw new Error('bad_length'); };
  const nSig = cu(); need(SIG_BYTES * nSig);
  const sigs = Array.from({ length: nSig }, (_, i) => b.subarray(o + SIG_BYTES * i, o + SIG_BYTES * (i + 1))); o += SIG_BYTES * nSig;
  const messageAt = o;
  need(1); let version = 'legacy'; if (b[o] & 0x80) { if ((b[o] & 0x7f) !== 0) throw new Error('version'); version = 0; o++; }
  need(3); const required = b[o]; o += 3;
  const nKeys = cu(); const keys = []; for (let i = 0; i < nKeys; i++) { need(32); keys.push(b58encode(b.subarray(o, o + 32))); o += 32; }
  need(32); o += 32;
  const nIx = cu(); const instructions = [];
  for (let i = 0; i < nIx; i++) {
    need(1); const p = b[o++]; const na = cu(); need(na); const idx = [...b.subarray(o, o + na)]; o += na; const nd = cu(); need(nd); const data = Buffer.from(b.subarray(o, o + nd)); o += nd;
    instructions.push({ program: keys[p] ?? null, accounts: idx.map((x) => keys[x] ?? null), data });
  }
  if (version === 0) { const nl = cu(); for (let i = 0; i < nl; i++) { need(32); o += 32; for (let k = 0; k < 2; k++) { const n = cu(); need(n); o += n; } } }
  if (o !== b.length) throw new Error('trailing_bytes');
  return { version, required, feePayer: keys[0], keys, instructions, signatures: sigs.map((s) => s.some((x) => x !== 0)), message: b.subarray(messageAt) };
}

/** the payer's USDC token account and its balance in token units: `account` null when it does not exist, `units` null when the chain cannot be read */
export async function balanceOf(payer, mint = RAIL.token.mint) {
  const account = associatedTokenAccount(payer, mint);
  try {
    const info = await rpc('getAccountInfo', [account, { encoding: 'base64', commitment: 'confirmed' }]);
    if (!info?.value) return { account, exists: false, units: '0' };
    const bal = await rpc('getTokenAccountBalance', [account, { commitment: 'confirmed' }]);
    return { account, exists: true, units: String(bal?.value?.amount ?? '0') };
  } catch { return { account, exists: null, units: null }; } // a plan stays readable when the RPC is down: the balance is then unread
}

/**
 * The chain's own answer to a transaction: simulateTransaction with signatures unchecked and the blockhash replaced, the exact call the
 * send makes. `ok` with the compute units it consumed, or the error the chain returned with the tail of its program log.
 */
export async function simulate(transactionB64) {
  try {
    const r = await rpc('simulateTransaction', [transactionB64, { encoding: 'base64', sigVerify: false, replaceRecentBlockhash: true, commitment: 'confirmed' }]);
    const v = r?.value ?? {};
    return v.err ? { ok: false, error: v.err, logs: (v.logs ?? []).slice(-4), units_consumed: v.unitsConsumed ?? null, slot: r.context?.slot ?? null }
      : { ok: true, units_consumed: v.unitsConsumed ?? null, slot: r.context?.slot ?? null };
  } catch (e) { return { ok: false, error: 'rpc_unavailable', detail: e.message }; } // no answer is reported as such, never as a pass
}

/**
 * The payment the payer's own account signs: the unsigned transaction of the 402 entry (fee payer = the entry's feePayer, a recent
 * blockhash), the payer's USDC balance, and the mainnet simulation of it. Nothing is signed or sent.
 */
export async function plan(accept, { payer, withChain = true } = {}) {
  if (accept.scheme !== SCHEME) throw new Error('plan_takes_exact');
  if (!isAddress(payer)) throw new Error('payer_not_address');
  const blockhash = withChain ? (await rpc('getLatestBlockhash', [{ commitment: 'confirmed' }]))?.value?.blockhash : b58encode(Buffer.alloc(32, 1));
  if (!blockhash) throw new Error('no_blockhash');
  const built = buildTransaction(accept, { payer, blockhash });
  const balance = withChain ? await balanceOf(payer, accept.asset) : null;
  const reason = !balance ? null : balance.exists === null ? 'balance_unread' : !balance.exists ? 'no_usdc_account' : BigInt(balance.units) < BigInt(accept.amount) ? 'short_balance' : null;
  return {
    scheme: SCHEME, payer, fee_payer: accept.extra.feePayer, pay_to: accept.payTo, amount: String(accept.amount),
    transaction: built.transaction, signer_slot: 1,
    token_accounts: { from: built.source, to: built.destination },
    balance: balance ? { ...balance, enough: reason === null } : null, balance_reason: reason,
    simulation: withChain ? await simulate(built.transaction) : null,
  };
}

// ── verify, pay ───────────────────────────────────────────────────────────────────────────────────────────────────────
/** the payload of a signed payment: the base64 transaction the payer signed, checked for shape only */
export function transactionPayload(transaction) {
  const t = String(transaction ?? '').trim();
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(t)) throw new Error('transaction_not_base64');
  return { transaction: t };
}
/** the x402 v2 payment envelope of an accepts entry and its payload */
export const envelope = (accept, payload, resource) => ({ x402Version: RAIL.x402_version, ...(resource ? { resource } : {}), accepted: accept, payload });
export const paymentHeader = (env) => toB64(env);
/** the envelope inside a PAYMENT-SIGNATURE value */
export const readPaymentHeader = (value) => b64json(value);

/** the facilitator whose fee payer a 402 entry names, else the vendored default */
export const facilitatorFor = (accept) => RAIL.facilitators.find((f) => f.fee_payer === accept?.extra?.feePayer) ?? RAIL.facilitators.find((f) => f.default);

/** The body /verify takes. A facilitator that reads a v2 body's `resource` and `accepted` at the top level (its `body`) gets them beside the standard fields. */
export function facilitatorBody(env, accept, facilitator = facilitatorFor(accept)) {
  const body = { x402Version: env.x402Version, paymentPayload: env, paymentRequirements: accept };
  if (facilitator.body === 'top-level' && env.x402Version === 2) {
    const r = env.resource;
    body.resource = r && typeof r.url === 'string'
      ? { url: r.url, description: String(r.description ?? accept.description ?? ''), mimeType: String(r.mimeType ?? 'application/json') }
      : { url: String(accept.resource ?? ''), description: String(accept.description ?? ''), mimeType: 'application/json' };
    body.accepted = accept;
  }
  return body;
}

/** The facilitator's /verify of a payment: read-only, it changes no state and settles nothing. A refusal comes back as its reason, never a throw. */
export async function verify(accept, payload, resource) {
  const f = facilitatorFor(accept);
  const { status, body } = await getJson(`${process.env.TAIFOON_FACILITATOR ?? f.url}/verify`, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(facilitatorBody(envelope(accept, payload, resource), accept, f)) });
  const reason = body.invalidReason ?? body.invalid_reason ?? body.invalidMessage ?? body.error ?? body.message ?? body.text ?? null;
  return { status, isValid: body.isValid === true, ...(body.isValid === true ? {} : { reason: String(reason ?? `http_${status}`) }), payer: body.payer ?? null };
}

/** Send a signed payment to the wall; the wall settles it through its facilitator and answers with the work */
export async function pay(url, env, { method = 'POST', body = {} } = {}) {
  const r = await getJson(url, { method, headers: { 'content-type': 'application/json', 'payment-signature': paymentHeader(env) }, ...(method === 'GET' ? {} : { body: JSON.stringify(body) }) });
  const pr = r.headers.get('payment-response');
  return { status: r.status, settlement: pr ? b64json(pr) : null, body: r.body };
}

// ── grade, list, payout, prove ────────────────────────────────────────────────────────────────────────────────────────
/** a grade: the Jev decision a delivery got; with no id, the graded jobs across the layer */
export const grade = (decisionId) => coord(decisionId ? `/v1/judge/decisions/${encodeURIComponent(decisionId)}` : '/v1/jev/jobs');

/** List an agent by the URL of its own card. Returns the request; with `send` and a key it is posted. */
export async function listAgent({ cardUrl, apiKey, send = false }) {
  const request = { method: 'POST', url: `${COORD()}/v1/agents/register`, body: { card_url: cardUrl } };
  if (!send) return { request };
  if (!apiKey) throw new Error('key_needed');
  const { status, body } = await getJson(request.url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': apiKey }, body: JSON.stringify(request.body) });
  return { request, status, answer: body };
}

/** the payout state of a sale: what the buyer paid, the grade and the seller's leg; with no id and a seller's key, its own sales */
export const payout = (saleId, { apiKey } = {}) => coord(saleId ? `/v1/resale/sales/${encodeURIComponent(saleId)}` : `/v1/resale/sales${apiKey ? '?mine=1' : ''}`,
  apiKey ? { headers: { 'x-api-key': apiKey } } : undefined);

/** A Solana slot (the newest under the root by default) and its proof under the Taifoon root; with a transaction signature, that transaction's proof too */
export async function prove({ block, tx } = {}) {
  const clock = await coord(`/v1/clock/${RAIL.chain_id}`);
  const txProof = tx ? await coord(`/v1/proof/tx/${RAIL.chain_id}/${tx}`) : null;
  const b = block ?? txProof?.block_number ?? clock.ours;
  const p = await coord(`/v1/root/proof/${RAIL.chain_id}/${b}`);
  for (const r of [clock, txProof, p]) if (r && r.ok === false && r.code) throw new Error(r.code); // a refusal of the read is its code, never an unproven block
  return {
    network: RAIL.network, clock: { status: clock.status, ours: clock.ours, tip: clock.tip, block_time_s: clock.block_time_s },
    proven: p.proven !== false && (p.block_siblings?.length ?? 0) > 0,
    block: { number: p.block_number, hash: p.block_hash, siblings_to_root: p.block_siblings?.length ?? 0, twig_root: p.twig_root, mini_mmr_root: p.mini_mmr_root },
    ...(txProof ? { tx: { signature: tx, ok: txProof.ok, proven: txProof.proven, proof_state: txProof.proof_state, checks: txProof.checks } } : {}),
    read: `${COORD()}/v1/root/proof/${RAIL.chain_id}/${b}`,
  };
}
