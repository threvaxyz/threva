# Threva

Threva is a bench for Web3 research teams that need to choose a language model before spending credit on dozens of reports.
A cheaper model may drop the figure that matters; a pricier one is not always more accurate. Threva sends one public
report and one instruction to two models, shows both answers side by side with the estimated and the actual cost of each,
and checks every quoted passage and every number against the report text with fixed code, so the choice is made with the
receipts in view. The researcher's pick of model can be kept on Robinhood Chain.

Compare two AI models on the same Web3 brief. Check the sources, compare costs, pick your model.

## Read this before anything else

This repository is the working code behind https://threva.xyz.

- **What runs today.** The comparison bench (`/compare`), live cost estimates for any pair of allowlisted models, the
  deterministic source check, picks saved in the browser, the run list and the independent re-check tool (`/runs`), the
  report library (`/reports`) and the method page with the live limits.
- **Model calls are real but optional.** Answers come from OpenRouter only when the site owner sets `OPENROUTER_API_KEY` on the
  server. Without it the site says "Live model calls: off" and shows sample runs: answers written by the Threva team to
  show the checker, badged as samples, with no actual cost. Their source checks are always computed live in the browser.
- **Live data.** Model ids and per-token prices are read from OpenRouter's public model list (no key, cached 30 minutes, the
  fetch time is shown). Chain facts (head block, gas, Chainlink ETH/USD) come from Robinhood Chain's RPC.
- **The contract** `ThrevaRunRegistry` (with the internal library `ThrevaScore`) is written, tested and **live on
  Robinhood Chain** at `0xd529411d0c7cd9b87e889e91a0e6a07eaa5e52f7`. It stores hashes, model ids, costs and check counts of a run, the researcher's pick per task (supersedable with a
  reason) and independent re-checks. It holds no funds and has no owner.
- **What nothing here claims.** The source check shows what the report supports; it does not prove an answer right. No model
  grades another. Simulated or sample figures are labelled. $THREVA has no promised value and nothing on the site needs it.

## Layout

| Path | What it is |
|---|---|
| `src/app/` | Pages and API routes (Next.js App Router): `/compare`, `/runs`, `/reports`, `/method`, `/token`, `/api/*`, `llms.txt`. |
| `src/components/` | Interface: the bench, the side-by-side view, the record panel, the re-check tool, the wallet dialog. |
| `src/config/` | `brand.ts` (name, ticker, token address, links), `contracts.ts` (deployed address), `bench.ts` (model allowlist and limits). |
| `src/lib/check/` | The source checker (`sources.ts`): quotes and numbers matched against the report, tallies packed as the contract stores them. |
| `src/lib/bench/` | Prompt, estimate, billing rules, hashes, report library and sample runs. |
| `src/lib/server/` | OpenRouter calls, model list, spend guard (daily budget, runs per network), registry event reader. |
| `src/data/` | Report snapshots (`reports/*.txt` + `index.json` with sha256), the sample runs and a dated model-price fallback. |
| `contracts/` | Solidity sources (`src/`) and Foundry tests (`test/`): unit, fuzz, invariant and fork tests. |
| `scripts/` | `verify-deployment`, the contract artifact builder and `fetch-reports` (re-fetches the report snapshots). |
| `public/` | Brand files, the hero photo, generated landscape panels and wallet logos. |

## Run the tests

Node.js 20 or newer.

```
npm install
npm run typecheck
npm test
```

Contracts use [Foundry](https://book.getfoundry.sh/):

```
cd contracts
bash setup.sh
forge test
forge test --match-contract Fork --fork-url https://rpc.mainnet.chain.robinhood.com --evm-version cancun
```

### What was checked for this snapshot

30 Nov 2026 (UTC), Node.js 25.8.2, forge 1.5.1: `npm run typecheck` exit 0; `npm test` 47 pass / 0 fail (source checker
against real report text, unit-aware number matching, estimate, billing and spend guard incl. refunds only for calls that
never reached the provider, reason-bit parity with the Solidity, relay, rate limit, verify-deployment rules); `next build` succeeded
(27 prerendered pages and 10 server-rendered routes); `forge test` 21 passed (16 unit and fuzz, 3 invariants, 2 fork tests that skip without a fork) and the 2 fork tests
passed against Robinhood Chain (deploy about 1.99 M gas in-test; anchorRun 327 k, recordPick 142 k, attachRecheck 141 k).
A browser end-to-end run on an anvil fork with chain id 4663 passed 8 of 8 (wallet dialog, sample run with live checks and
estimate, refused bad inputs, dry runs, anchoring, pick, re-check by a second wallet, `/api/proof` counts) and
`verify-deployment` printed MATCH for the real deployment and refused a wrong address; the contract creation used
2,203,251 gas there. Not run: a live model call (no OpenRouter key was available while building).
1 Dec 2026: the registry was deployed on Robinhood Chain mainnet and `verify-deployment` printed MATCH for it; `npm test`
49 pass / 0 fail; `next build` 27 prerendered pages.

## Look at the site

```
npm install
npm run build
npm start
```

Open http://localhost:7080. With no configuration the bench shows sample runs, live estimates and dry runs of every
on-chain write; the run button says live calls are off. Optional variables: `OPENROUTER_API_KEY` (starts with `sk-or-v1-`)
turns on real model calls; `KV_REST_API_URL` + `KV_REST_API_TOKEN` make the daily budget and per-network counters shared
across server instances.

## Contracts

| Contract | Address | Explorer |
|---|---|---|
| ThrevaRunRegistry | `0xd529411d0c7cd9b87e889e91a0e6a07eaa5e52f7` (block 127316923) | [explorer](https://robinhoodchain.blockscout.com/address/0xd529411d0c7cd9b87e889e91a0e6a07eaa5e52f7) |

`ThrevaRunRegistry` records comparison runs by hash (report, instruction, both answers) with the two model ids, estimated
and actual cost in micro-USD, the packed source-check tallies, flags (sample, actual cost known) and the Robinhood Chain
block. A researcher records a pick (preferred model for a task label) pointing at one side of a run; a new pick for the same
task replaces it only with a written reason, and the old one stays readable. Anyone but the run's author can attach an
independent re-check (recomputed tallies), up to 32 per run. Every write has a `check…` view that returns the refusal
reasons as a bitmask, which the site shows before a wallet opens. No owner, no admin, no fee, no upgrade, nothing payable,
no funds held.

## Verify a deployment

```
npm run verify-deployment -- --registry 0xd529411d0c7cd9b87e889e91a0e6a07eaa5e52f7 --registry-tx 0x879b041e7a6ae997605539a49802546e8b794db0ab255d704b37677421c45372
```

The script compares the bytecode on Robinhood Chain with the build in this repository and prints MATCH or the first
difference. `VERIFY_RPC_URL` may point it at another RPC. On 1 Dec 2026 it printed MATCH for the live registry: runtime
byte for byte, creation input exactly this build's creation code (no constructor arguments).

## Add the network to your wallet

| Field | Value |
|---|---|
| Network | Robinhood Chain |
| Chain ID | 4663 |
| Currency | ETH |
| RPC | https://rpc.mainnet.chain.robinhood.com |
| Explorer | https://robinhoodchain.blockscout.com |

The site offers to add it when you connect.

## Data sources and limits

- **OpenRouter model list** (`GET https://openrouter.ai/api/v1/models`, no key): ids, names and per-token prices of the
  allowlisted models, cached 30 minutes; if it cannot be read, a dated snapshot from 30 Nov 2026 is used and labelled.
- **OpenRouter chat completions** (only with the owner's key): both answers, with the usage and cost the provider returns.
- **Report snapshots**: ethereum.org (MIT), Uniswap docs (MIT), EIP-1559 and ERC-4626 (CC0), fetched at a pinned commit;
  `npm run reports:fetch` refreshes them and their sha256.
- **Robinhood Chain RPC**: head block, gas price, Chainlink ETH/USD, registry events (whole history, unread ranges reported).
- **Limits** (env-adjustable): allowlisted models only, 9,000 input and 700 output tokens per model, at most $0.05 estimated
  per run, 3 runs per network per UTC day (a smaller shared allowance for callers whose network cannot be identified),
  $1 per day for the whole site. A run is refunded only when neither call reached the provider.
- Anything that cannot be read is shown as "—" or "not readable right now", never guessed.

## Token

$THREVA is the community token of Threva on Robinhood Chain. Contract address: `0x03054b4305ad2df7e39524d04febe9c4cf65875f` ([explorer](https://robinhoodchain.blockscout.com/token/0x03054b4305ad2df7e39524d04febe9c4cf65875f)); the same address is on https://threva.xyz/token.
It has no promised value. Token features (for example credits for batch comparisons) are concepts and are not built.

## Deploy your own

Import the repository into a Next.js host (preset Next.js, root `./`). Optional environment variables (names and formats
only):

| Variable | What it is for | Format |
|---|---|---|
| `OPENROUTER_API_KEY` | Real model calls (server only) | starts with `sk-or-v1-` |
| `THREVA_MODEL_ALLOWLIST` | Replace the model allowlist | comma-separated OpenRouter model ids |
| `THREVA_DAILY_BUDGET_USD` / `THREVA_MAX_RUN_USD` | Spend ceilings | decimal USD |
| `THREVA_RUNS_PER_IP` / `THREVA_MAX_INPUT_TOKENS` / `THREVA_MAX_OUTPUT_TOKENS` | Run limits | integers |
| `KV_REST_API_URL` + `KV_REST_API_TOKEN` | Shared counters for limits and budget | https URL + token |
| `ROBINHOOD_RPC_URL` | Private RPC for server reads | https URL |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | WalletConnect in the wallet dialog | 32 hex characters |

After the deploy, check `/` (200), `/api/health` (`"ok": true`) and `/api/models` (a list with prices). For your own copy of
the contract: no constructor arguments; deploy it (for example with `forge create`), put the address, block and creation tx
into `src/config/contracts.ts`, then run `npm run verify-deployment`.

## Contributing

Fork the repository, branch from `main`, and run `npm run typecheck`, `npm test` and `npm run build`, and `bash setup.sh && forge test` in `contracts/` before opening a pull request. For a bug, open an issue with the expected and actual behavior and minimal steps. Keep private keys, seed phrases and environment values out of issues.

## Security

Please do not open a public issue for a suspected vulnerability. Use GitHub private vulnerability reporting: open the **Security** tab of this repository and choose **Report a vulnerability**. If that option is not available, write to security@threva.xyz. The contract, the API routes (especially the spend guard on `/api/run`) and transaction building are in scope; wallets, RPC providers, OpenRouter and the models themselves are not. There is no bug bounty.

## Notices and license

This project's original code is released under the [MIT License](LICENSE). Shipped third-party material: the fonts Geist,
Instrument Serif and Chivo Mono (SIL Open Font License, texts in `src/fonts/`); wallet logos in `public/wallets/` (owned by
their projects, used only to identify the wallet); the report snapshots in `src/data/reports/` (MIT or CC0 as listed in
`index.json`, with their sources). The Threva name, logo and artwork belong to the project and are not licensed for reuse
as a brand.
