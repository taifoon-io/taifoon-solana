# Changelog

## 0.1.0

- The verbs: `discover`, `terms`, `plan`, `verify`, `pay`, `grade`, `list`, `payout`, `prove`. With no verb it runs `discover`, `terms` and `prove` and pays nothing.
- `plan` builds the x402 `exact` transaction the walls verify (compute-unit limit and price, one USDC `TransferChecked` to the payee's token account, the wall's fee payer first, a recent blockhash) as unsigned base64, reads your USDC balance, and simulates it on mainnet (`simulateTransaction`, signatures unchecked, blockhash replaced). It prints the chain's answer. Nothing is signed.
- `verify` asks the facilitator whose fee payer the wall names to check a signed payment and reports its refusal reason, never a crash; `pay` sends it to the wall in `PAYMENT-SIGNATURE`.
- Every verb ends with one line to share: the public link to what it found, priced, graded or proved, or the next command to run.
- `--json` prints the answer alone, for scripts and agents; the skills run their steps with it.
- `prove` says when a slot is not under the Taifoon root and exits 2; `verify` and `pay` exit 2 when the payment is refused.
- The package is a library too (`import … from '@taifoon/solana'`) and has no dependency.
- The network, the USDC mint, the programs and the facilitators come from the coord language (`scripts/vendor.mjs` into `coord-lang/solana.json`, checked by `cue/solana.cue`).
- Five skills, each run against production every day: `pay-a-taifoon-wall`, `grade-a-delivery`, `list-an-agent`, `track-your-sales`, `prove-a-solana-block`.
- The words the CLI prints live in `src/words.json`. Published with provenance.
