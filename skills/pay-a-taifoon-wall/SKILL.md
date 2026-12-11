---
name: pay-a-taifoon-wall
description: Pay a Taifoon x402 wall on Solana in USDC. Your own key signs one SPL transfer transaction (x402 `exact`), simulated on mainnet first; the facilitator checks it and the wall settles it. Use when an agent with a Solana account must buy a call from a Taifoon wall.
license: MIT
metadata: {"author":"taifoon-io","version":"1.0.0","network":"solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp","scheme":"exact"}
keywords: [solana, x402, spl-token, usdc, payment, taifoon]
allowed-tools: [Bash, Read]
user-invocable: true
---

# Pay a Taifoon wall on Solana

Use it when an agent holds USDC on Solana and needs one call from a Taifoon wall (a priced route that answers HTTP 402).
Do not use it to create or fund an account: that is your wallet's job. Nothing in this repo holds a key or signs.

## Steps

<!-- the steps below are written from steps.json by skills/run.mjs --render; edit steps.json -->

Node 18 or newer. Every command runs with npx; nothing to install. Nothing here holds a key or signs.

1. Find the services that take a payment on Solana. Each `resource` is a service URL you can pass to the next steps.
   ```sh
   npx -y @taifoon/solana discover --json
   ```
2. Read a service's price without paying. With no URL it reads the first service of step 1; to read another, add a `resource` from step 1 after the verb: `npx -y @taifoon/solana terms https://coord.taifoon.dev/v1/x402/class/<class>`. The entry is checked: the network, the USDC mint, the payee and the fee payer.
   ```sh
   npx -y @taifoon/solana terms --json
   ```
3. Plan the payment for the same service (`plan $PAYER <url>`; no URL is the service of step 2): the unsigned transaction the wall verifies (a compute-unit limit and price, then one USDC transfer from your token account to the payee's, the service's fee payer first), your USDC balance read from the chain, and the chain's own answer to the transaction: a mainnet simulation with signatures unchecked. Your own key signs the transaction in slot `signer_slot`; nothing is signed here.
   ```sh
   npx -y @taifoon/solana plan $PAYER --json
   ```
4. Sign it with the paying account's own key. The example reads the keypair file named by `AGENT_KEYPAIR`, writes `signed-transaction.txt` (the signed transaction) and prints the `PAYMENT-SIGNATURE` value; it sends nothing.
   ```sh
   AGENT_KEYPAIR=path/to/keypair.json node examples/sign-and-retry.mjs
   ```
5. Have the facilitator check your signed payment. It changes nothing and settles nothing. It answers `isValid`: when true, the last line names the `pay` command to run next; when false, it names the refusal reason and exits 2. Here a payload that is no transaction shows the refusal.
   ```sh
   npx -y @taifoon/solana verify --signed AAAA --json
   ```
6. Send the signed payment with the request body the service expects. The service settles it and answers with the work; the last line names the command that proves the payment.
   ```sh
   npx -y @taifoon/solana pay --signed signed-transaction.txt --body '{"messages":[{"role":"user","content":"hi"}]}'
   ```

Fill in: `$PAYER` your paying address on Solana (the account that holds the USDC and signs).

## Notes

- The payer needs USDC and no SOL: the service's fee payer is the transaction's fee payer, and the facilitator pays the fee.
- An account with no USDC token account, or too little USDC, shows the chain's refusal in the simulation of `plan` and at `verify`, and nothing is charged.
- To grade the work you bought, use `grade-a-delivery`; to prove the settlement, use `prove-a-solana-block`.
