# Taifoon on Solana: notes for coding agents

What this repo is: the SDK (`src/index.mjs`) and CLI (`bin/cli.mjs`, `taifoon-solana`) for paying Taifoon x402 walls on Solana
(`solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp`) in USDC with one `exact` transaction, simulating it on mainnet first, reading grades, listing
an agent, reading payouts and proving Solana slots under the Taifoon root. Nothing here holds a key: the payer signs with its own key,
and the wall settles through the facilitator its 402 names.

- Try it: `node bin/cli.mjs` (the demo pays nothing). Commands: `discover`, `terms`, `plan <payer>`, `verify`, `pay`, `grade`, `list`,
  `payout`, `prove`. `node bin/cli.mjs help` lists them; `--json` prints the answer alone. Every word the CLI prints is in
  `src/words.json`; `bin/cli.mjs` holds no sentence.
- Tests: `npm test` (offline: the transaction held to the Solana libraries' encoding, the verbs against local stand-ins),
  `npm run test:live` (reads Solana and the public endpoints). Run one test run at a time.
- Skills: `node skills/run.mjs <skill>` runs a skill's steps live; `node skills/run.mjs --render` writes each SKILL.md from its
  `steps.json`. Edit `steps.json`, never the rendered Steps section.
- Values: the network, mint, programs and facilitators come only from `coord-lang/solana.json` (`scripts/vendor.mjs`, checked by
  `cue vet -c cue/solana.cue coord-lang/solana.json`). Never type a network, a mint, a URL or an address in `src/` or `bin/`.
- Guard: `node bin/public-check.mjs` refuses an address of ours or a funding word beside an account word.
- MCP: `https://coord.taifoon.dev/mcp` (`examples/mcp.json`). API: `https://coord.taifoon.dev/v1/openapi.json`.

Never put a key, a signature or a secret in this repo.
