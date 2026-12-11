#!/usr/bin/env node
// Writes coord-lang/solana.json from the coord language's generated exports. That file is the only place this repo gets its
// network, token and facilitators from; nothing in src/ or bin/ types one.
//   COORD_GEN=<coord checkout>/lang/gen node scripts/vendor.mjs          write the file
//   COORD_GEN=<coord checkout>/lang/gen node scripts/vendor.mjs --check  fail when the committed file differs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'coord-lang', 'solana.json');
const NETWORK = 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp';
// The three programs a payment transaction names. They are Solana protocol constants that the coord register does not carry for mainnet
// (chain-kinds `solana.programs` is empty there), so they are written here once and travel in the vendored file, which cue/solana.cue checks.
const PROGRAMS = {
  token: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
  associated_token: 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL',
  compute_budget: 'ComputeBudget111111111111111111111111111111',
};
// The compute budget of the payment transaction: one transfer needs well under the limit, and the price stays under the facilitators' ceiling.
const COMPUTE = { unit_limit: 30000, unit_price_micro_lamports: 1 };
const GEN = process.env.COORD_GEN;
if (!GEN) { process.stderr.write('vendor: set COORD_GEN to the lang/gen folder of a coord checkout\n'); process.exit(2); }
const J = (f) => JSON.parse(readFileSync(join(GEN, f), 'utf8'));

const payIn = J('pay-in.json');
const settle = J('settle-rule.json');
const kinds = J('chain-kinds.json');
const door = (payIn.doors ?? []).find((d) => d.network === NETWORK);
if (!door) throw new Error(`vendor: the pay-in register has no door on ${NETWORK}`);
const token = settle.pay_tokens?.[NETWORK];
if (!token?.address) throw new Error(`vendor: the settle rule names no pay token on ${NETWORK}`);
const chain = kinds.chains?.[NETWORK] ?? kinds[NETWORK];
if (typeof chain?.solana?.warmbed !== 'number') throw new Error(`vendor: the chain table names no rotation id for ${NETWORK}`);

// every facilitator that settles `exact` v2 here, names its fee payer and is not marked unsound; the door's own comes first
const rows = Object.entries(payIn.facilitators ?? {})
  .filter(([, f]) => (f.settles?.v2 ?? []).includes(NETWORK) && (f.schemes?.[NETWORK] ?? []).includes('exact') && f.fee_payer?.[NETWORK] && !f.unsound)
  .map(([id, f]) => ({ id, url: f.url, docs: f.terms, fee_payer: f.fee_payer[NETWORK], body: f.body ?? 'standard', default: id === door.settled_by }))
  .sort((a, b) => Number(b.default) - Number(a.default) || a.id.localeCompare(b.id));
if (!rows.some((r) => r.default)) throw new Error(`vendor: the door's facilitator ${door.settled_by} is not a usable row on ${NETWORK}`);

const doc = {
  generated_from: 'coord lang/gen/pay-in.json (doors, facilitators), lang/gen/settle-rule.json (pay_tokens) and lang/gen/chain-kinds.json (the rotation id), by scripts/vendor.mjs; never edit by hand',
  network: NETWORK,
  chain_id: chain.solana.warmbed,
  token: { symbol: token.symbol, mint: token.address, decimals: token.decimals },
  programs: PROGRAMS,
  compute: COMPUTE,
  x402_version: 2,
  scheme: 'exact',
  facilitators: rows,
  gas: door.gas ?? null,
};
const text = `${JSON.stringify(doc, null, 2)}\n`;
if (process.argv.includes('--check')) {
  const now = readFileSync(OUT, 'utf8');
  if (now !== text) { process.stderr.write('vendor: coord-lang/solana.json differs from the coord language (node scripts/vendor.mjs)\n'); process.exit(1); }
  process.stdout.write('vendor: coord-lang/solana.json is current\n');
} else { writeFileSync(OUT, text); process.stdout.write(`vendor: wrote ${OUT}\n`); }
