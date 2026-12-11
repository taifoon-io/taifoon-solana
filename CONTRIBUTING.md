# Contributing

Small, checked changes are welcome.

- `npm test` and `node bin/cli.mjs <verb>` must keep working with Node 18+; the two dev dependencies (`@solana/web3.js`, `@solana/spl-token`, pinned) hold the transaction layout and the token account to the Solana libraries' own encoding. The package itself has no dependency.
- Every number in the README is the output of a command shown beside it; do not type a price or a count.
- Words the CLI prints go in `src/words.json`; network, mint, programs and facilitators come from `coord-lang/solana.json` (`scripts/vendor.mjs`).
- Never add a key, a signature or an address of an account that signs.
- Open an issue before a large change. Issues labelled `good first issue` are sized for a first pull request.
