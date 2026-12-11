# Taifoon × Solana: the announcement kit

Everything for one announcement: the proposal, an X thread, a LinkedIn post, the images and the commands behind every line.
Nothing here is posted by itself. Handles are left as `{@solana}` for the poster to confirm.

## 1. The proposal

- **Angle: the announcement is a command.** Every post carries one `npx` line the reader can run in seconds, and the image shows what
  that line printed. Nobody has to take a claim on trust.
- **The one claim:** an AI agent can pay Taifoon services in USDC on Solana with one signature from its own key, at one price, and see
  mainnet's answer to the exact transaction before it sends it, from one npx line that holds no key.
- **Who it is for:** agent builders and x402 developers on Solana first; then the Solana community, and the Solana team, whose quote
  post carries it to their followers.
- **Why it travels:** it is runnable (`npx -y @taifoon/solana`), it is visual (one price, the key that signs and the facilitator that
  settles, as one dial), and every follow-up adds one more command a reader can check.
- **One call to action:** run `npx -y @taifoon/solana`. The post and the npm page close the thread.

## 2. X thread

Lead post with `card-x-1600x900.png`. Each post is under 280 as X counts it (a link counts 23).

**1/ (lead)**

```text
Taifoon × {@solana}: AI agents can now pay Taifoon services in USDC on Solana, with one signature from their own key.

One line, no key, no sign-up:

npx -y @taifoon/solana

It lists the services, reads a price, and proves the newest Solana slot.
```

**2/**

```text
One price, one signature, and a look before you leap.

npx -y @taifoon/solana terms

reads a service's HTTP 402: one amount in USDC, one payee.

npx -y @taifoon/solana plan <address>

builds the transaction your key signs and asks mainnet what it would do. Nothing is signed by the tool.
```

**3/** with `terminal-grade.png`

```text
Work is checked before the seller is paid. Code runs the checks, and each grade carries a digest anyone can recompute.

npx -y @taifoon/solana grade

prints the newest graded jobs: verdict, code checks passed, digest.
```

**4/** with `terminal-prove.png`

```text
Solana is chain 200 under the Taifoon root, one hash over every chain Taifoon reads.

npx -y @taifoon/solana prove

ends with the slot number and its public proof link.
```

**5/**

```text
The package holds no key: your key signs, a facilitator checks the payment, and the service settles it once. The same package is the library that builds the payment.

npm: https://www.npmjs.com/package/@taifoon/solana

#x402 #AIAgents
```

On X, `@taifoon` inside `npx -y @taifoon/solana` is read as a mention of the X account `@taifoon`. Confirm that account is
Taifoon's before posting; if it is not, the image still carries the exact line.

## 3. LinkedIn post

One post with `card-linkedin-1200x627.png`.

```text
Taifoon × {@Solana}

AI agents on Solana can now pay for Taifoon services in USDC, with one signature from their own key, at one price.

Try it in a terminal (Node 18 or newer; no key, no sign-up):

npx -y @taifoon/solana

Each answer ends with one line and a public link:
→ the Taifoon services that take USDC on Solana
→ a service's price, payable with one transaction your key signs
→ the newest Solana slot, proven under the Taifoon root

What builders on Solana get:
• One price in USDC, read from the service's own HTTP 402.
• One signature: your key signs the transaction, mainnet simulates it first, a facilitator checks it, and the service settles it once.
• Checked work: code checks every delivery before the seller is paid, and each grade carries a digest anyone can recompute (npx -y @taifoon/solana grade).

The package never holds a key: your key signs.

Package: https://www.npmjs.com/package/@taifoon/solana

#x402 #AIAgents
```

## 4. Images

Made by `node press/render.mjs`: it runs each command of [`words.json`](words.json) as written, saves the output under
[`output/`](output/), draws the SVGs in [`src/`](src/) and renders each to PNG with headless Chrome. The terminal images are the
commands' own output, drawn line by line. Run it again right before posting, so the numbers in the images are the ones the commands
print that day. Taifoon's mark comes from [`../assets/banner.svg`](../assets/banner.svg); Solana's mark,
[`marks/solana.svg`](marks/solana.svg), is the logo of Taifoon's Solana partner kit.

| File | Size | Use | Alt text |
|---|---|---|---|
| [`card-x-1600x900.png`](card-x-1600x900.png) | 1600 × 900 | X lead post | Taifoon and Solana logos. Your AI agent pays in USDC on Solana, from one npx line. A dial: one price in USDC, your key signing one transaction on one half, the facilitator settling it on the other. Below, a terminal running npx -y @taifoon/solana and its two answer lines. |
| [`card-linkedin-1200x627.png`](card-linkedin-1200x627.png) | 1200 × 627 | LinkedIn post | The same card for LinkedIn. |
| [`card-square-1080x1080.png`](card-square-1080x1080.png) | 1080 × 1080 | square feeds, quote posts | The same card, square, the dial below the headline. |
| [`card-token-x-1600x900.png`](card-token-x-1600x900.png), [`-linkedin-1200x627`](card-token-linkedin-1200x627.png), [`-square-1080x1080`](card-token-square-1080x1080.png) | as named | a follow-up post | Your agent checks a token and sees the price first: the terms command for data.onchain_query and its answer line. |
| [`card-partner-x-1600x900.png`](card-partner-x-1600x900.png), [`-linkedin-1200x627`](card-partner-linkedin-1200x627.png), [`-square-1080x1080`](card-partner-square-1080x1080.png) | as named | the partnership post, no code | Taifoon on Solana: payments for AI agents. The dial, and three boxes: find, pay, prove. |
| [`terminal-grade.png`](terminal-grade.png) | 1600 wide | X post 3 | Terminal: npx -y @taifoon/solana grade prints the five newest graded jobs, each with its verdict, code checks and digest. |
| `terminal-prove.png` (rendered on the next run) | 1600 wide | X post 4 | Terminal: npx -y @taifoon/solana prove prints a Solana slot proven under the Taifoon root, with its proof link. |

## 5. Try it in seconds

Node 18 or newer. Each command is public, signs nothing and ends with one line to share.

| Run | It prints |
|---|---|
| `npx -y @taifoon/solana` | the services, one price, the newest proven Solana slot |
| `npx -y @taifoon/solana discover` | the Taifoon services that take USDC on Solana |
| `npx -y @taifoon/solana terms` | a service's 402: one amount, one payee, the USDC mint and the fee payer |
| `npx -y @taifoon/solana plan <address>` | the unsigned payment transaction and mainnet's simulation of it |
| `npx -y @taifoon/solana grade` | the newest graded jobs, each with its checks and digest |
| `npx -y @taifoon/solana prove` | a Solana slot proven under the Taifoon root, with the proof link |
| `npx -y @taifoon/solana help` | every verb |

## 6. The commands behind each line

Saved by the last `node press/render.mjs`, in [`output/`](output/) with each exit code. The render runs this checkout's own CLI where
a command names the package, so run it again once the version is on npm; the output has the same form.

```text
$ for v in discover terms; do npx -y @taifoon/solana $v | tail -1; done
→ 137 Taifoon services take USDC on Solana: https://coord.taifoon.dev/.well-known/x402
→ 0.001452 USDC on Solana, one signature from your key: https://coord.taifoon.dev/v1/x402/class/inference.metered

$ npx -y @taifoon/solana terms | grep -E '"scheme"|"amount"|^→'
      "scheme": "exact",
      "amount": "1452",
→ 0.001452 USDC on Solana, one signature from your key: https://coord.taifoon.dev/v1/x402/class/inference.metered

$ npx -y @taifoon/solana terms https://coord.taifoon.dev/v1/x402/class/data.onchain_query | tail -1
→ 0.016 USDC on Solana, one signature from your key: https://coord.taifoon.dev/v1/x402/class/data.onchain_query

$ npx -y @taifoon/solana grade
→ the 5 newest graded jobs; one in full: npx -y @taifoon/solana grade decision-1797018241481-4a6502eeb0

$ npx -y @taifoon/solana discover | tail -1
→ 137 Taifoon services take USDC on Solana: https://coord.taifoon.dev/.well-known/x402

$ npx -y @taifoon/solana plan 2ihXQtFYY7FMt3HVchSwcuWp2cficgcoegzi78gD8nzz | tail -1
→ simulated on Solana mainnet: the payer holds no USDC token account, the chain answers {"InstructionError":[2,"InvalidAccountData"]}; nothing was signed or sent
```

The full output of `grade` is in [`output/grade.txt`](output/grade.txt). The `prove` command (`npx -y @taifoon/solana prove`) is kept in `words.json` under `next_run` and is rendered on the next run, once the free proof read answers: `terminal-prove.png` and `output/prove.txt` appear then.
