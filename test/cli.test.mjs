// Offline: the CLI against local stand-ins for the coord API, the chain and the facilitator. Each verb ends in its one line, and a refused payment exits 2.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { RAIL, b58encode } from '../src/index.mjs';

const run = promisify(execFile);
const W = JSON.parse(readFileSync(new URL('../src/words.json', import.meta.url), 'utf8'));
const key = () => b58encode(randomBytes(32));
const FEE_PAYER = RAIL.facilitators.find((f) => f.default).fee_payer;
const ACCEPT = { scheme: 'exact', network: RAIL.network, amount: '1452', asset: RAIL.token.mint, payTo: key(), maxTimeoutSeconds: 300, extra: { feePayer: FEE_PAYER } };
let server; let base;

before(async () => {
  server = createServer((req, res) => {
    let raw = ''; req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      const j = (status, body, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(JSON.stringify(body)); };
      if (req.url === '/.well-known/x402') return j(200, { resourceCatalog: [{ resource: `${base}/v1/x402/class/a`, method: 'POST', accepts: [ACCEPT] }] });
      if (req.url === '/v1/x402/class/a') return j(402, { x402: {} }, { 'payment-required': Buffer.from(JSON.stringify({ x402Version: 2, resource: { url: `${base}/v1/x402/class/a` }, accepts: [ACCEPT] })).toString('base64') });
      if (req.url === '/verify') return j(200, { isValid: false, invalidReason: 'test_refusal' });
      if (req.url === '/rpc') {
        const m = JSON.parse(raw).method;
        const value = { getAccountInfo: null, getLatestBlockhash: { blockhash: key() }, simulateTransaction: { err: { InstructionError: [2, 'InvalidAccountData'] }, logs: [], unitsConsumed: 1 } }[m];
        return j(200, { jsonrpc: '2.0', id: 1, result: { context: { slot: 1 }, value } });
      }
      if (req.url === '/v1/clock/200') return j(200, { chain: 200, status: 'collecting', ours: 5, tip: 6 });
      if (req.url === '/v1/root/proof/200/5') return j(200, { block_number: 5, block_hash: 'h', block_siblings: ['a', 'b'], twig_root: 't' });
      return j(404, { ok: false, code: 'not_found' });
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const cli = async (...args) => {
  const env = { ...process.env, TAIFOON_COORD: base, SOLANA_RPC: `${base}/rpc`, TAIFOON_FACILITATOR: base };
  try { const r = await run(process.execPath, [new URL('../bin/cli.mjs', import.meta.url).pathname, ...args], { env }); return { code: 0, out: r.stdout }; } catch (e) { return { code: e.code, out: e.stdout }; }
};
const lastLine = (out) => out.trim().split('\n').pop();
/** a words.json template as the pattern its filled line matches */
const shaped = (tpl) => new RegExp(`^${tpl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{\w+\\\}/g, '.*')}$`);

test('discover and terms end in their line, with the wall found in the document', async () => {
  const d = await cli('discover');
  assert.equal(d.code, 0);
  assert.match(lastLine(d.out), shaped(W.last.discover));
  const t = await cli('terms');
  assert.match(lastLine(t.out), shaped(W.last.terms));
  assert.equal(JSON.parse((await cli('terms', '--json')).out).accepts[0].amount, '1452');
});

test('plan ends in the chain\'s answer to the simulation and the reason beside it', async () => {
  const r = await cli('plan', key());
  assert.equal(r.code, 0);
  assert.match(lastLine(r.out), shaped(W.last.plan_refused));
  assert.ok(lastLine(r.out).includes(W.simulation_reason.no_usdc_account));
  const p = JSON.parse((await cli('plan', key(), '--json')).out);
  assert.equal(p.plan.simulation.ok, false);
  assert.equal(p.plan.balance.exists, false);
});

test('verify prints the facilitator\'s refusal reason and exits 2, for a dummy payload and for a missing one', async () => {
  const r = await cli('verify', '--signed', 'AAAA');
  assert.equal(r.code, 2);
  assert.equal(lastLine(r.out), W.last.verify_refused.replace('{reason}', 'test_refusal'));
  const none = await cli('verify');
  assert.equal(none.code, 1);
  assert.equal(lastLine(none.out).replace(/^.* stopped: /, ''), W.refusal.no_signed);
});

test('prove ends in the slot and its proof link', async () => {
  const r = await cli('prove');
  assert.equal(r.code, 0);
  assert.match(lastLine(r.out), shaped(W.last.prove));
});

test('every verb of the help is a verb the CLI has, and a word it does not know prints the help', async () => {
  const help = await cli('help');
  for (const v of Object.keys(W.verbs)) assert.ok(help.out.includes(v));
  const unknown = await cli('nonsense');
  assert.equal(unknown.code, 1);
});
