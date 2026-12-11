// Live, against Solana mainnet and Taifoon's public endpoints (LIVE=1). Reads and simulations only: nothing is signed with a key of ours, sent or paid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { RAIL, SCHEME, b58encode, coord, discover, parseTransaction, plan, prove, rpc, terms, verify } from '../src/index.mjs';

const live = { skip: process.env.LIVE !== '1' && 'set LIVE=1 to read the live endpoints' };
const fresh = () => b58encode(randomBytes(32));
const first = async () => {
  const walls = await discover();
  assert.ok(walls.length > 0);
  return walls.find((x) => x.method === 'POST' && x.resource.includes('/v1/x402/class/')) ?? walls[0];
};
const accepted = async () => { const w = await first(); const t = await terms(w.resource, { method: w.method }); return { t, accept: t.accepts[0] }; };

test('the chain answers as the vendored rail says: the mint has its decimals and belongs to the token program', live, async () => {
  const supply = await rpc('getTokenSupply', [RAIL.token.mint]);
  assert.equal(supply.value.decimals, RAIL.token.decimals);
  const info = await rpc('getAccountInfo', [RAIL.token.mint, { encoding: 'base64' }]);
  assert.equal(info.value.owner, RAIL.programs.token);
});

test('the discovery document lists walls that take Solana, and a wall answers 402 with an exact entry that names a vendored facilitator\'s fee payer', live, async () => {
  const { t, accept } = await accepted();
  assert.equal(t.status, 402);
  assert.equal(accept.scheme, SCHEME);
  assert.ok(RAIL.facilitators.some((f) => f.fee_payer === accept.extra.feePayer));
});

test('a plan for a payer with no USDC is simulated on mainnet and the chain refuses it; nothing is signed', live, async () => {
  const { accept } = await accepted();
  const p = await plan(accept, { payer: fresh() });
  assert.equal(parseTransaction(p.transaction).feePayer, accept.extra.feePayer);
  assert.equal(p.balance.exists, false);
  assert.equal(p.balance_reason, 'no_usdc_account');
  assert.equal(p.simulation.ok, false);
  assert.ok(p.simulation.error.InstructionError, 'the chain names the failing instruction');
});

test('the facilitator refuses a dummy payload with a reason, and does not crash', live, async () => {
  const { t, accept } = await accepted();
  const v = await verify(accept, { transaction: 'AAAA' }, t.resource);
  assert.equal(v.isValid, false);
  assert.ok(v.reason.length > 0);
});

test('the facilitator decodes the planned transaction signed by a key with no USDC: it refuses the payment, not the layout', live, async () => {
  const { t, accept } = await accepted();
  const k = generateKeyPairSync('ed25519');
  const payer = b58encode(k.publicKey.export({ format: 'der', type: 'spki' }).subarray(-32));
  const p = await plan(accept, { payer, withChain: false });
  const wire = Buffer.from(p.transaction, 'base64');
  wire.set(sign(null, wire.subarray(1 + 128), k.privateKey), 1 + 64);
  const v = await verify(accept, { transaction: wire.toString('base64') }, t.resource);
  assert.equal(v.isValid, false);
  assert.doesNotMatch(v.reason, /could_not_be_decoded|instructions|compute|fee_payer|program_not/);
});

test('a Solana slot is proven under the Taifoon root (or the read says its free allowance is used)', live, async () => {
  const clock = await coord(`/v1/clock/${RAIL.chain_id}`);
  assert.equal(clock.chain, RAIL.chain_id);
  assert.ok(clock.ours > 0);
  try {
    const p = await prove();
    assert.equal(p.network, RAIL.network);
    assert.ok(p.block.hash);
    assert.ok(p.block.siblings_to_root > 0);
  } catch (e) { assert.equal(e.message, 'rate_limited'); }
});
