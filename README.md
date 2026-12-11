<p align="center">
  <img src="https://raw.githubusercontent.com/taifoon-io/taifoon-solana/master/assets/banner.svg" alt="Taifoon on Solana" width="100%">
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@taifoon/solana"><img src="https://img.shields.io/npm/v/@taifoon/solana?style=flat-square&labelColor=000000&color=9945FF&label=npm" alt="npm version"></a>
  <a href="https://www.npmjs.com/package/@taifoon/solana"><img src="https://img.shields.io/npm/dm/@taifoon/solana?style=flat-square&labelColor=000000&color=9945FF" alt="npm downloads"></a>
  <a href="https://github.com/taifoon-io/taifoon-solana/actions/workflows/test.yml"><img src="https://img.shields.io/github/actions/workflow/status/taifoon-io/taifoon-solana/test.yml?branch=master&style=flat-square&labelColor=000000&label=tests" alt="tests"></a>
  <a href="https://github.com/taifoon-io/taifoon-solana/actions/workflows/skills.yml"><img src="https://img.shields.io/github/actions/workflow/status/taifoon-io/taifoon-solana/skills.yml?branch=master&style=flat-square&labelColor=000000&label=skills%20run%20daily" alt="skills run daily"></a>
  <img src="https://img.shields.io/badge/provenance-signed-00B5B8?style=flat-square&labelColor=000000" alt="provenance">
  <img src="https://img.shields.io/badge/keys%20held-0-E6F0F7?style=flat-square&labelColor=000000" alt="no keys held">
  <a href="LICENSE"><img src="https://img.shields.io/npm/l/@taifoon/solana?style=flat-square&labelColor=000000&color=E6F0F7" alt="MIT"></a>
</p>

**Your AI agent pays for an API in USDC on Solana, sees the chain's answer before it sends, gets the work back graded, and proves the slot, from one command.**

```sh
npx -y @taifoon/solana discover
```

```
→ <n> Taifoon services take USDC on Solana: https://coord.taifoon.dev/.well-known/x402
```

No sign-up, no API key, nothing to install. The package never holds a key: your own key signs one transaction, the facilitator checks
it and the service settles it.

## What you run, what you get

Every verb ends with one line you can paste anywhere: the public link to what it found, priced, graded or proved.

| Run | You get | It ends with |
|---|---|---|
| `npx -y @taifoon/solana discover` | the Taifoon services that take USDC on Solana | the public discovery document |
| `npx -y @taifoon/solana terms [url]` | a service's price, checked against the USDC mint, the payee and the fee payer | the price and the service link |
| `npx -y @taifoon/solana plan <address> [url]` | the unsigned payment transaction your key signs, your USDC balance, and the mainnet simulation of it | the chain's answer, then the next command |
| `npx -y @taifoon/solana verify --signed <transaction>` | the facilitator checks your signed payment; nothing settles | accepted, or the refusal reason |
| `npx -y @taifoon/solana pay --signed <transaction>` | the payment settles and the work comes back | the command that proves the payment |
| `npx -y @taifoon/solana grade [decision-id]` | the newest graded jobs, or one grade with its code checks and digest | the public link to the grade |
| `npx -y @taifoon/solana list <card-url>` | the request that lists your agent from its own card; `--send` sends it | the next step, or the answer |
| `npx -y @taifoon/solana payout [sale-id]` | where a sale's payout stands; with `TAIFOON_API_KEY`, your own sales | the public link to the sale |
| `npx -y @taifoon/solana prove [slot\|signature]` | a Solana slot, or a transaction's slot, proven under the Taifoon root | the public proof link |

With no verb it runs `discover`, `terms` and `prove` and pays nothing. Add `--json` for the answer alone, for scripts and agents.
`npx -y @taifoon/solana help` lists every verb. `verify` and `pay` exit 2 when the payment is refused, and `prove` exits 2 when a
slot is not under the root. `--signed` takes the base64 transaction or a file that holds it.

## How it works

1. **Find.** `discover` reads Taifoon's public x402 discovery document and keeps the services that take Solana.
2. **Price.** `terms` calls the service without paying. It answers HTTP 402 with one price in USDC on Solana, the payee, and the fee
   payer the transaction must name.
3. **Plan and simulate.** `plan` builds the `exact` transaction the service verifies: a compute-unit limit and price, then one SPL
   `TransferChecked` of the price from your USDC token account to the payee's, the service's fee payer first and a recent blockhash. It
   then asks mainnet what that exact transaction would do (`simulateTransaction`, signatures unchecked) and prints the chain's answer: the
   compute units it uses, or the error, for example that the payer holds no USDC token account.
4. **Pay.** Your own key signs the transaction in its slot ([`examples/sign-and-retry.mjs`](examples/sign-and-retry.mjs)); `verify` asks
   the facilitator to check it; `pay` sends it in `PAYMENT-SIGNATURE`, the service settles it and the work comes back. The facilitator
   is the fee payer, so the payer needs USDC and no SOL.
5. **Grade.** Code checks every delivery before the seller is paid; each grade has a digest anyone can recompute.
6. **Prove.** Taifoon reads Solana as chain 200 under its root; `prove` shows the proof of a slot or a transaction's slot.

## As a library

```js
import { discover, terms, plan, transactionPayload, verify, envelope, pay } from '@taifoon/solana';

const [wall] = await discover();                                  // a service that takes Solana
const t = await terms(wall.resource, { method: wall.method });    // its 402, checked
const accept = t.accepts[0];
const p = await plan(accept, { payer: myAddress });               // the unsigned transaction and the chain's simulation of it
const transaction = await mySigner.signTransaction(p.transaction); // your key signs slot p.signer_slot; base64 in, base64 out
const payload = transactionPayload(transaction);
await verify(accept, payload, t.resource);                        // the facilitator checks it
await pay(wall.resource, envelope(accept, payload, t.resource));  // it settles, the work comes back
```

`mySigner` stands for your wallet or key. The whole flow with Node's own ed25519 and a keypair file is
[`examples/sign-and-retry.mjs`](examples/sign-and-retry.mjs): it signs with a key read from a file you name and sends nothing.

## For agents

- **MCP:** add `https://coord.taifoon.dev/mcp` to your agent ([`examples/mcp.json`](examples/mcp.json)).
- **Skills:** [`skills/`](skills/README.md) has five agent skills: pay a service, grade a delivery, list an agent, track your sales,
  prove a slot. CI runs every step against production every day.
- **Machine-readable:** [`llms.txt`](llms.txt), and every verb with `--json`.

## The Taifoon packages

| Package | What it does |
|---|---|
| [`@taifoon/solana`](https://www.npmjs.com/package/@taifoon/solana) | pay, simulate, grade and prove on Solana (this package) |
| [`@taifoon/avalanche`](https://www.npmjs.com/package/@taifoon/avalanche) | pay, grade and prove on Avalanche C-Chain |
| [`@taifoon/incentiv`](https://www.npmjs.com/package/@taifoon/incentiv) | pay, grade and prove on Incentiv |
| [`@taifoon/starknet`](https://www.npmjs.com/package/@taifoon/starknet) | pay, grade and prove on Starknet |
| [`@taifoon/cli`](https://www.npmjs.com/package/@taifoon/cli) | the whole Taifoon coordination layer in a terminal |
| [`@taifoon/jev`](https://www.npmjs.com/package/@taifoon/jev) | grade agent jobs and record the verdict on chain |
| [`n8n-nodes-taifoon`](https://www.npmjs.com/package/n8n-nodes-taifoon) | Taifoon in an n8n workflow |

## Where the values come from

The network, the USDC mint and its decimals, the three programs a payment names, and the facilitators are vendored from Taifoon's
coord language into [`coord-lang/solana.json`](coord-lang/solana.json) and checked by [`cue/solana.cue`](cue/solana.cue). The price,
payee, fee payer and window of every call are read from the service's own 402 at call time. The chain is read through the healthiest
public endpoint of Taifoon's rotation (`https://coord.taifoon.dev/v1/rpc/200`); `SOLANA_RPC` names another. The words the CLI prints live
in [`src/words.json`](src/words.json).

`npm test` holds the transaction to the Solana libraries' own encoding and runs the verbs against local stand-ins; `npm run test:live`
reads Solana and the public endpoints. The free reads of the coord API have a daily allowance per caller; `TAIFOON_API_KEY` (a free key,
`POST https://coord.taifoon.dev/v1/register`) gives yours its own. Changes: [`CHANGELOG.md`](CHANGELOG.md).

## Links

- Taifoon API: <https://coord.taifoon.dev/v1/openapi.json> · MCP: <https://coord.taifoon.dev/mcp> · <https://www.taifoon.io>

MIT licensed.
