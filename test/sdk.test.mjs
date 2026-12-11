// Offline: the payment transaction is held to the Solana libraries' own encoding, the 402 checks to the spec's reason codes, the envelope
// and the facilitator body to their shapes, and the simulation request to the call the send makes (a local RPC stands in for the chain).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, randomBytes, sign, verify as edVerify } from 'node:crypto';
import { createServer } from 'node:http';
import { ComputeBudgetProgram, PublicKey, TransactionMessage, VersionedTransaction } from '@solana/web3.js';
import { createTransferCheckedInstruction, getAssociatedTokenAddressSync } from '@solana/spl-token';
import { RAIL, SCHEME, associatedTokenAccount, b58decode, b58encode, buildTransaction, envelope, facilitatorBody, facilitatorFor,
  isAddress, isSignature, paymentHeader, parseTransaction, plan, readPaymentHeader, simulate, solanaAccepts, transactionPayload, verify } from '../src/index.mjs';

const key = () => b58encode(randomBytes(32));
const FEE_PAYER = RAIL.facilitators.find((f) => f.default).fee_payer;
const PAYEE = key();
const BLOCKHASH = key();
const entry = (over = {}) => ({ scheme: SCHEME, network: RAIL.network, amount: '1452', asset: RAIL.token.mint, payTo: PAYEE, maxTimeoutSeconds: 300, extra: { feePayer: FEE_PAYER }, ...over });
/** a signer: its address and the function that signs message bytes */
function signer() {
  const k = generateKeyPairSync('ed25519');
  const address = b58encode(k.publicKey.export({ format: 'der', type: 'spki' }).subarray(-32));
  return { address, sign: (m) => sign(null, m, k.privateKey), publicKey: k.publicKey };
}

test('the rail is the vendored one: a Solana network, the mint, three programs and facilitators with exactly one default', () => {
  assert.match(RAIL.network, /^solana:/);
  assert.equal(SCHEME, 'exact');
  assert.ok(isAddress(RAIL.token.mint));
  for (const p of Object.values(RAIL.programs)) assert.ok(isAddress(p));
  assert.equal(RAIL.facilitators.filter((f) => f.default).length, 1);
  for (const f of RAIL.facilitators) assert.ok(isAddress(f.fee_payer) && ['standard', 'top-level'].includes(f.body));
});

test('base58 reads back and an address is 32 bytes, a signature 64', () => {
  const a = key(); assert.equal(b58encode(b58decode(a, 32)), a);
  assert.ok(isAddress(a)); assert.ok(!isAddress('0OIl')); assert.ok(!isAddress(`${a}${a}`));
  assert.ok(isSignature(b58encode(randomBytes(64)))); assert.ok(!isSignature(a));
});

test('the token account is the associated one the Solana library derives', () => {
  for (let i = 0; i < 6; i++) {
    const owner = key();
    assert.equal(associatedTokenAccount(owner), getAssociatedTokenAddressSync(new PublicKey(RAIL.token.mint), new PublicKey(owner), true).toBase58());
  }
});

test('the transaction is the message the library compiles for the same instructions (the same header and the same instructions over the same accounts), with both signature slots empty', () => {
  const payer = signer();
  const t = buildTransaction(entry(), { payer: payer.address, blockhash: BLOCKHASH });
  const mint = new PublicKey(RAIL.token.mint);
  const ref = new TransactionMessage({
    payerKey: new PublicKey(FEE_PAYER), recentBlockhash: BLOCKHASH,
    instructions: [ComputeBudgetProgram.setComputeUnitLimit({ units: RAIL.compute.unit_limit }), ComputeBudgetProgram.setComputeUnitPrice({ microLamports: RAIL.compute.unit_price_micro_lamports }),
      createTransferCheckedInstruction(getAssociatedTokenAddressSync(mint, new PublicKey(payer.address), true), mint, getAssociatedTokenAddressSync(mint, new PublicKey(PAYEE), true), new PublicKey(payer.address), 1452n, RAIL.token.decimals)],
  }).compileToV0Message();
  const ours = VersionedTransaction.deserialize(Buffer.from(t.transaction, 'base64'));
  assert.equal(ours.version, 0);
  assert.equal(ours.signatures.length, 2);
  assert.ok(ours.signatures.every((s) => s.every((x) => x === 0)));
  // the library may order the accounts of one kind differently; what a wall verifies is the header and each instruction resolved to its accounts
  const resolved = (m) => ({ header: m.header, blockhash: m.recentBlockhash, signers: m.staticAccountKeys.slice(0, 2).map((k) => k.toBase58()),
    instructions: m.compiledInstructions.map((i) => ({ program: m.staticAccountKeys[i.programIdIndex].toBase58(), accounts: [...i.accountKeyIndexes].map((x) => m.staticAccountKeys[x].toBase58()), data: Buffer.from(i.data).toString('hex') })) });
  assert.deepEqual(resolved(ours.message), resolved(ref));
});

test('what a wall verifies reads back: the fee payer first, the limit and the price, then one transfer of the price into the payee\'s account', () => {
  const payer = signer();
  const t = buildTransaction(entry(), { payer: payer.address, blockhash: BLOCKHASH });
  const x = parseTransaction(t.transaction);
  assert.equal(x.feePayer, FEE_PAYER);
  assert.equal(x.keys[1], payer.address);
  assert.deepEqual(x.instructions.map((i) => i.program), [RAIL.programs.compute_budget, RAIL.programs.compute_budget, RAIL.programs.token]);
  const [limit, price, transfer] = x.instructions;
  assert.equal(limit.data.readUInt32LE(1), RAIL.compute.unit_limit);
  assert.equal(price.data.readBigUInt64LE(1), BigInt(RAIL.compute.unit_price_micro_lamports));
  assert.equal(transfer.data[0], 12);
  assert.equal(transfer.data.readBigUInt64LE(1), 1452n);
  assert.equal(transfer.data[9], RAIL.token.decimals);
  assert.deepEqual(transfer.accounts, [associatedTokenAccount(payer.address), RAIL.token.mint, associatedTokenAccount(PAYEE), payer.address]);
  assert.deepEqual(x.signatures, [false, false]);
});

test('the payer\'s own signature in slot 1 is a valid signature over the message, and the transaction still reads back', () => {
  const payer = signer();
  const t = buildTransaction(entry(), { payer: payer.address, blockhash: BLOCKHASH });
  const wire = Buffer.from(t.transaction, 'base64');
  const message = wire.subarray(1 + 128);
  wire.set(payer.sign(message), 1 + 64);
  const x = parseTransaction(wire.toString('base64'));
  assert.deepEqual(x.signatures, [false, true]);
  assert.ok(edVerify(null, x.message, payer.publicKey, wire.subarray(1 + 64, 1 + 128)));
  assert.ok(VersionedTransaction.deserialize(wire).signatures[1].some((b) => b !== 0));
});

test('a transaction that cannot be built names why, and bytes that are no transaction do not parse', () => {
  const payer = key();
  assert.throws(() => buildTransaction(entry(), { payer: 'nope', blockhash: BLOCKHASH }), /payer_not_address/);
  assert.throws(() => buildTransaction(entry(), { payer: FEE_PAYER, blockhash: BLOCKHASH }), /payer_is_fee_payer/);
  assert.throws(() => buildTransaction(entry({ extra: {} }), { payer, blockhash: BLOCKHASH }), /accept_not_buildable/);
  assert.throws(() => parseTransaction('AAAA'));
  assert.throws(() => parseTransaction(Buffer.concat([Buffer.from(buildTransaction(entry(), { payer, blockhash: BLOCKHASH }).transaction, 'base64'), Buffer.from([1])]).toString('base64')), /trailing_bytes/);
});

test('a 402 entry off the rail is refused with the spec\'s reason; on it, kept', () => {
  const { ok, refused } = solanaAccepts([entry(), entry({ asset: key() }), entry({ maxTimeoutSeconds: 0 }), entry({ amount: '0' }), entry({ scheme: 'upto' }),
    entry({ payTo: 'x' }), entry({ extra: {} }), { ...entry(), network: 'eip155:1' }]);
  assert.deepEqual(ok, [entry()]);
  assert.deepEqual(refused.map((r) => r.reason), ['asset_mismatch', 'invalid_payment_requirements', 'invalid_payment_requirements', 'invalid_scheme', 'invalid_payment_requirements', 'fee_payer_missing']);
});

test('a discovery-document entry carries no window or fee payer and is kept; a live 402 entry without them is refused', () => {
  const summary = entry({ maxTimeoutSeconds: undefined, extra: undefined });
  assert.equal(solanaAccepts([summary], { catalog: true }).ok.length, 1);
  assert.equal(solanaAccepts([summary]).refused.length, 1);
});

test('a payload must be base64 and nothing else', () => {
  assert.deepEqual(transactionPayload(' AAAA\n'), { transaction: 'AAAA' });
  assert.throws(() => transactionPayload('not base64!'), /transaction_not_base64/);
  assert.throws(() => transactionPayload(undefined), /transaction_not_base64/);
});

test('the payment header is the x402 v2 envelope, base64 JSON, and reads back', () => {
  const env = envelope(entry(), { transaction: 'AAAA' }, { url: 'https://example.com/x' });
  assert.deepEqual(JSON.parse(Buffer.from(paymentHeader(env), 'base64').toString()), { x402Version: 2, resource: { url: 'https://example.com/x' }, accepted: entry(), payload: { transaction: 'AAAA' } });
  assert.deepEqual(readPaymentHeader(paymentHeader(env)), env);
});

test('the facilitator is the one whose fee payer the wall names; with none, the vendored default', () => {
  for (const f of RAIL.facilitators) assert.equal(facilitatorFor(entry({ extra: { feePayer: f.fee_payer } })).id, f.id);
  assert.equal(facilitatorFor(entry({ extra: { feePayer: key() } })).default, true);
});

test('the /verify body carries the standard fields, and resource and accepted at the top level when the row says so', () => {
  const env = envelope(entry(), { transaction: 'AAAA' }, { url: 'https://example.com/x' });
  for (const body of ['standard', 'top-level']) {
    const b = facilitatorBody(env, entry(), { body });
    assert.deepEqual([b.x402Version, b.paymentPayload, b.paymentRequirements], [2, env, entry()]);
    if (body === 'top-level') assert.deepEqual([b.resource.url, b.accepted], ['https://example.com/x', entry()]);
    else assert.equal(b.accepted, undefined);
  }
});

/** a local server standing in for a remote: the handler gets the parsed request body and answers [status, body] */
async function serve(handler) {
  const seen = [];
  const server = createServer((req, res) => {
    let raw = ''; req.on('data', (c) => { raw += c; });
    req.on('end', () => { const body = raw ? JSON.parse(raw) : null; seen.push({ url: req.url, body }); const [status, out] = handler(body, seen.length - 1); res.writeHead(status); res.end(typeof out === 'string' ? out : JSON.stringify(out)); });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}`, seen, close: () => server.close() };
}

test('verify reports the facilitator\'s refusal reason, from either spelling, and an answer that is not JSON', async () => {
  const answers = [[200, { isValid: false, invalidReason: 'receiver_mismatch' }], [400, { isValid: false, error: 'bad body' }], [502, 'upstream down'], [200, { isValid: true, payer: PAYEE }]];
  const s = await serve((_, i) => answers[i]);
  process.env.TAIFOON_FACILITATOR = s.url;
  try {
    const run = () => verify(entry(), { transaction: 'AAAA' }, { url: 'https://example.com/x' });
    assert.deepEqual(await run(), { status: 200, isValid: false, reason: 'receiver_mismatch', payer: null });
    assert.equal(s.seen[0].url, '/verify');
    assert.equal((await run()).reason, 'bad body');
    assert.deepEqual(await run(), { status: 502, isValid: false, reason: 'upstream down', payer: null });
    assert.equal((await run()).isValid, true);
  } finally { delete process.env.TAIFOON_FACILITATOR; s.close(); }
});

/** a chain stand-in: a blockhash, the payer's token account (absent or holding `units`), and a simulation answer */
function chain({ units = null, simulation }) {
  return serve((b) => {
    const result = { getLatestBlockhash: { context: { slot: 7 }, value: { blockhash: BLOCKHASH, lastValidBlockHeight: 9 } },
      getAccountInfo: { context: { slot: 7 }, value: units === null ? null : { lamports: 1, data: ['', 'base64'], owner: RAIL.programs.token } },
      getTokenAccountBalance: { context: { slot: 7 }, value: { amount: String(units), decimals: RAIL.token.decimals } },
      simulateTransaction: { context: { slot: 7 }, value: simulation } }[b.method];
    return [200, { jsonrpc: '2.0', id: 1, result }];
  });
}

test('a plan simulates the exact transaction with signatures unchecked and the blockhash replaced, and reports the chain\'s answer', async () => {
  const c = await chain({ units: 5_000, simulation: { err: null, logs: [], unitsConsumed: 6200 } });
  process.env.SOLANA_RPC = c.url;
  try {
    const p = await plan(entry(), { payer: signer().address });
    assert.equal(p.simulation.ok, true);
    assert.equal(p.simulation.units_consumed, 6200);
    assert.deepEqual(p.balance, { account: p.token_accounts.from, exists: true, units: '5000', enough: true });
    assert.equal(p.balance_reason, null);
    const sim = c.seen.find((r) => r.body.method === 'simulateTransaction').body.params;
    assert.equal(sim[0], p.transaction);
    assert.deepEqual([sim[1].sigVerify, sim[1].replaceRecentBlockhash, sim[1].encoding], [false, true, 'base64']);
    assert.equal(p.signer_slot, 1);
  } finally { delete process.env.SOLANA_RPC; c.close(); }
});

test('a payer with no USDC account, or too little, gets the chain\'s refusal and the reason beside it', async () => {
  const error = { InstructionError: [2, 'InvalidAccountData'] };
  const none = await chain({ units: null, simulation: { err: error, logs: ['a', 'b', 'c', 'd', 'e'], unitsConsumed: 499 } });
  process.env.SOLANA_RPC = none.url;
  try {
    const p = await plan(entry(), { payer: signer().address });
    assert.deepEqual([p.balance.exists, p.balance.units, p.balance.enough, p.balance_reason], [false, '0', false, 'no_usdc_account']);
    assert.deepEqual(p.simulation, { ok: false, error, logs: ['b', 'c', 'd', 'e'], units_consumed: 499, slot: 7 });
  } finally { delete process.env.SOLANA_RPC; none.close(); }
  const short = await chain({ units: 10, simulation: { err: error, logs: [], unitsConsumed: 1 } });
  process.env.SOLANA_RPC = short.url;
  try { assert.equal((await plan(entry(), { payer: signer().address })).balance_reason, 'short_balance'); } finally { delete process.env.SOLANA_RPC; short.close(); }
});

test('a chain that does not answer is reported as unread, never as a pass', async () => {
  process.env.SOLANA_RPC = 'http://127.0.0.1:9';
  try {
    assert.equal((await simulate('AAAA')).error, 'rpc_unavailable');
    assert.equal((await simulate('AAAA')).ok, false);
  } finally { delete process.env.SOLANA_RPC; }
});

test('a plan refuses a missing payer and an entry of another scheme', async () => {
  await assert.rejects(plan(entry(), { withChain: false }), /payer_not_address/);
  await assert.rejects(plan(entry({ scheme: 'other' }), { payer: key(), withChain: false }), /plan_takes_exact/);
});

test('an offline plan needs no chain: no balance, no simulation', async () => {
  const p = await plan(entry(), { payer: key(), withChain: false });
  assert.equal(p.simulation, null);
  assert.equal(p.balance, null);
});
