// Sign the transaction that `plan` prints with your own key. Writes signed-transaction.txt (for `verify --signed` and `pay --signed`) and
// prints the PAYMENT-SIGNATURE value of the retried call. Nothing is sent.
//   AGENT_KEYPAIR=~/.config/solana/id.json node examples/sign-and-retry.mjs [wall-url]
// The keypair file is the 64-byte JSON array `solana-keygen` writes; it is read from that path only, never copied into a file here.
// No dependency: Node's own ed25519 signs the message bytes.
import { createPrivateKey, sign } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { b58encode } from '../src/index.mjs';

const path = process.env.AGENT_KEYPAIR;
if (!path) {
  console.error('set AGENT_KEYPAIR to the path of the paying keypair file; nothing is signed without it');
  process.exit(2);
}
const secret = Buffer.from(JSON.parse(readFileSync(path, 'utf8')));
if (secret.length !== 64) { console.error('a keypair file holds 64 bytes'); process.exit(2); }
const payer = b58encode(secret.subarray(32));
const key = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), secret.subarray(0, 32)]), format: 'der', type: 'pkcs8' });

const CLI = fileURLToPath(new URL('../bin/cli.mjs', import.meta.url));
const { plan, accept, wall } = JSON.parse(execFileSync(process.execPath, [CLI, 'plan', payer, ...process.argv.slice(2, 3), '--json'], { encoding: 'utf8' }));

// the wire form: a signature count, the signature slots, then the message; the payer's slot is `signer_slot`
const wire = Buffer.from(plan.transaction, 'base64');
const message = wire.subarray(1 + 64 * 2);
wire.set(sign(null, message, key), 1 + 64 * plan.signer_slot);
const transaction = wire.toString('base64');
writeFileSync('signed-transaction.txt', `${transaction}\n`);

const payment = { x402Version: 2, resource: { url: wall }, accepted: accept, payload: { transaction } };
console.log(JSON.stringify({
  signed: true,
  payer,
  wrote: 'signed-transaction.txt',
  'PAYMENT-SIGNATURE': Buffer.from(JSON.stringify(payment)).toString('base64'),
  next: 'check it with: npx -y @taifoon/solana verify --signed signed-transaction.txt; this script sends nothing',
}, null, 2));
