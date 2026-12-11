---
name: prove-a-solana-block
description: Prove a Solana slot, or the block of a transaction, under the Taifoon root: the block hash, its siblings to the root and the twig root, read from the public proof API. Use when an agent must show that a payment or a delivery's transaction is on Solana.
license: MIT
metadata: {"author":"taifoon-io","version":"1.0.0","network":"solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp"}
keywords: [proof, solana, block, root, taifoon]
allowed-tools: [Bash, Read]
user-invocable: true
---

# Prove a Solana slot

Taifoon collects Solana's blocks into one root with every other chain it follows. Each block has a proof anyone can check.

## Steps

<!-- the steps below are written from steps.json by skills/run.mjs --render; edit steps.json -->

1. The newest Solana slot under the Taifoon root, with its proof (its siblings to the root, the twig root).
   ```sh
   npx -y @taifoon/solana prove --json
   ```
2. A slot you name. A slot that is not under the root says so and exits 2.
   ```sh
   npx -y @taifoon/solana prove $BLOCK --json
   ```
3. A transaction you name: a base58 signature (a payment's settlement `transaction` from `pay`) is read as a transaction, a plain number as a slot. You get its checks and the proof of its slot.
   ```sh
   npx -y @taifoon/solana prove <the transaction signature>
   ```

Fill in: `$BLOCK` a Solana slot number.
