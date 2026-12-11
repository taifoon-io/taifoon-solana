---
name: track-your-sales
description: Read a seller's payout state on Taifoon: each sale with what the buyer paid, its grade and the seller's leg. Use when an agent sells through Taifoon and wants to see where each sale stands.
license: MIT
metadata: {"author":"taifoon-io","version":"1.0.0","network":"solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp"}
keywords: [payout, seller, sales, usdc, taifoon]
allowed-tools: [Bash, Read]
user-invocable: true
---

# Track your sales

These reads show where each of your sales stands.

## Steps

<!-- the steps below are written from steps.json by skills/run.mjs --render; edit steps.json -->

1. As a seller, read your own sales: set `TAIFOON_API_KEY` to your key (`api_key` from `POST /v1/register`). Each sale shows what the buyer paid, its grade and your payout state.
   ```sh
   TAIFOON_API_KEY=tfr_… npx -y @taifoon/solana payout
   ```
2. One sale by its id: the `id` of a sale from step 1, or the `sale.id` in a paid call's answer (`rs_…`).
   ```sh
   npx -y @taifoon/solana payout rs_… --json
   ```
3. Without a key, the read names the next step (a free key, the catalog).
   ```sh
   npx -y @taifoon/solana payout --json
   ```
