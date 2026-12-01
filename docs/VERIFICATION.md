# Verification log

Records verified facts, live probes, and blockers. Local/Foundry results are
labelled as such; nothing here is a fabricated testnet result.

## Repository

- GitHub repo: https://github.com/arinze116/qoregauntlet (Private, created via
  the signed-in browser and verified empty before first push).
- Added locally as git remote `origin`:
  `https://github.com/arinze116/qoregauntlet.git` (fetch + push).
- Repo root contains: `README.md`, MIT `LICENSE`, and a `.gitignore` that blocks
  `.env*`, `*.key`, `*.pem`, keystores, `keys/`, `secrets/` and seed/mnemonic
  files (`.env.example` is the only env file allowed).

## Push attempt (1 December 2026)

- Initial local commit: `a54ae36` on `main`.
- `git push -u origin main` **failed on authentication**:
  `fatal: could not read Username for 'https://github.com': terminal prompts disabled`.
- Environment check: no git credential helper is configured and `gh auth status`
  reports "You are not logged into any GitHub hosts."
- No workaround attempted, per instructions. Commits continue locally; the push
  is to be handled separately (e.g. via the signed-in browser session or a
  configured credential helper).

## §13 Step 1 — Verification pass (1 December 2026, second pass)

### (a) Real precompile ABIs — extracted from installed `@qorechain/evm` 0.14.0

Source: `node_modules/@qorechain/evm/dist/index.js`, export `IQORE_PQC_ABI`,
read by importing the installed package (not from documentation or memory).
Exact ABI entries:

```json
[
  {
    "type": "function",
    "name": "pqcVerify",
    "stateMutability": "view",
    "inputs": [
      { "name": "pubkey", "type": "bytes" },
      { "name": "signature", "type": "bytes" },
      { "name": "message", "type": "bytes" }
    ],
    "outputs": [{ "name": "valid", "type": "bool" }]
  },
  {
    "type": "function",
    "name": "pqcKeyStatus",
    "stateMutability": "view",
    "inputs": [{ "name": "account", "type": "address" }],
    "outputs": [
      { "name": "registered", "type": "bool" },
      { "name": "algorithmId", "type": "uint8" },
      { "name": "pubkey", "type": "bytes" }
    ]
  }
]
```

As Solidity signatures:

- `pqcVerify(bytes pubkey, bytes signature, bytes message) view returns (bool valid)` at `0x0000000000000000000000000000000000000A01`
- `pqcKeyStatus(address account) view returns (bool registered, uint8 algorithmId, bytes pubkey)` at `0x0000000000000000000000000000000000000A02`

Addresses confirmed against the package's `PRECOMPILE_ADDRESSES` export
(`pqcVerify: 0x…0A01`, `pqcKeyStatus: 0x…0A02`, cross-VM bridge `0x…0901`).

**Important correction to SPEC §2/§5.6 assumptions:** the EVM `pqcKeyStatus`
precompile does **not** return a proof-of-possession flag — its outputs are
exactly `(registered, algorithmId, pubkey)`. Proof of possession exists at the
chain-registration layer: the SDK's REST PQC key query type carries
`possessionProven: boolean` (@qorechain/sdk dist types: "possession_proven is
true when the current key was proven by a proof of possession"), and
registration messages carry a `proof_of_possession` from chain v3.2.4.
Consequence for PQGuard (§5.6): on-chain, PQGuard checks `registered` and the
registered `pubkey` via the precompile and verifies the signature against that
pubkey; the possession-proven property is enforced by the chain at key
registration time and is additionally checkable off-chain via REST. PQGuard
must not claim an on-chain possession flag that the precompile does not expose.

### (b) Live diana testnet probes (1 December 2026, ~15:09 UTC)

- EVM `eth_chainId` against `https://evm-testnet.qore.host`:
  `{"jsonrpc":"2.0","id":1,"result":"0x2648"}` — 0x2648 = **9800** ✓ (matches
  SPEC §2, `qorechain-diana`).
- REST node info against
  `https://api-testnet.qore.host/cosmos/base/tendermint/v1beta1/node_info`:
  network `qorechain-diana`, moniker `rpc0-ovh`, node id
  `9952bac72f3e32faebc854eecf8bb7a01b0a9cec`, Tendermint/CometBFT version
  `0.38.26`, app `qorechaind`.
- Latest block at probe time: height **11093946**, time
  `2026-12-01T15:09:41Z`, chain_id `qorechain-diana`.
- Live precompile calls (`eth_call`):
  - `pqcKeyStatus(0x0000000000000000000000000000000000000001)` → ABI-decodes to
    `(false, 0, 0x)` — precompile is live and answers; the probed address has
    no registered key, as expected.
  - `pqcVerify(0x, 0x, 0x)` → `false` (single 32-byte zero word) — precompile
    is live and fails closed on empty inputs.

### (c) Foundry

- `forge` was **not on PATH** (`forge: command not found`), but Foundry is
  already installed under `~/.foundry`: `forge Version: 1.10.1` (commit
  `7c15a1dd0ca75f2b4d6d7961ac55aacbe5cf6378`), with `anvil` and `cast` 1.10.1
  alongside in `~/.foundry/bin`. No install was needed; build commands use
  `PATH="$HOME/.foundry/bin:$PATH"`. Anvil 1.10.1 is available for the local
  engine campaign (§5.3, local mode).

### Design decision — PQGuard precompile abstraction (for §5.6 / contracts)

On a local Foundry/Anvil EVM the QoreChain precompiles at 0x0A01/0x0A02 do not
exist (calls return empty data). PQGuard is therefore written against two
interfaces, `IPQCVerifier` and `IPQCKeyStatus`, with:

- `QoreChainPQCAdapter` (production): forwards to the real precompile
  addresses, checks return-data length and **reverts on empty/short returns**
  (fail-closed, SPEC §5.6/§9.6);
- `MockPQC` (tests only): a configurable key registry + signature checker.
  Local tests cannot perform real ML-DSA-87 verification (no ML-DSA verifier
  exists in the local EVM), so the mock models a registered key as
  `keccak256(pubkey, message, signerSecret)`-style test signatures issued by a
  test helper. This models the *authorisation logic* — digest binding, nonce,
  deadline, key status — faithfully, and is labelled a mock everywhere it
  appears. Real ML-DSA verification happens only through the production
  adapter on diana.

## Contracts — Foundry suite (local, 1 December 2026)

Implemented per SPEC §5.5–§5.7 in `contracts/` (Solidity 0.8.28, Foundry
1.10.1, no external dependencies — tests use a minimal local cheatcode
interface instead of forge-std):

- `src/pqc/IPQC.sol` — `IPQCVerifier` / `IPQCKeyStatus` single-function
  interfaces matching the real precompile ABIs exactly, plus combined `IPQC`.
- `src/pqc/QoreChainPQCAdapter.sol` — production adapter forwarding to
  0x…0a01 / 0x…0a02, enforcing ML-DSA-87 sizes (pubkey 2592 B, signature
  4595 B) and reverting on empty/short precompile returns (fail-closed).
  *(Erratum, found on diana: the 4595 B signature size above is the
  FIPS 204 textbook value and is wrong for this chain — the canonical
  size is 4627 B. The adapter in the current tree enforces 4627; see
  "Finding 1 — signature length" in the diana section below and the
  headed finding in docs/DEPLOYMENT.md.)*
- `src/pqc/MockPQC.sol` — test-only key registry + signature mock (see the
  design decision above; labelled a mock in its own source).
- `src/fixkit/PQGuard.sol` — digest binding domain/chain/contract/signer/
  op-class/nonce/deadline/payload; per-(signer, op) nonce spaces; key always
  read live from the registry, never stored.
- `src/fixkit/PQVault.sol` — PQ-gated withdraw / owner & guardian rotation /
  freeze & unfreeze; daily instant budget + timelock queue above it.
- `src/targets/VulnerableVault.sol` — exactly the five planted holes of
  §5.7: H1 classical-only withdraw (A1), H2 classical-only owner rotation
  (A2), H3 replayable PQ digest binding only (to, amount) (A6), H4 fail-open
  on empty verifier return (A8), H5 classical-only pause (A11). Constructor
  chain guard: chain ID 9800 or 31337 only.
- `src/targets/HardenedVault.sol` — PQVault + the same chain guard.
- `src/registry/VerdictRegistry.sol` — operator-only `recordRun`,
  PQ-attested `attest` (digest binds run ID, target, report hash via
  PQGuard), `latestGrade` / `runIdsOf` reads.

**`forge test` result (local): 30 passed, 0 failed** across 4 suites —
PQGuardTest 14 (incl. replay, stale-key after rotation, revoked key,
guardian freeze, adapter fail-closed without precompiles), VerdictRegistryTest
6, VulnerableVaultTest 6 (each planted hole demonstrated exploitable, plus a
control showing a wrong signature is rejected with a live verifier),
HardenedVaultTest 4 (classical A1/A2/A11 refused; legitimate PQ withdrawal
pays exactly once). These are LOCAL results against MockPQC — they validate
authorisation logic, not real ML-DSA verification.

## Scanner — TypeScript (local, 1 December 2026)

`packages/scanner` implements rules S1–S6 per SPEC §5.2 over ABI + optional
Solidity source + optional posture inputs. ABI drives S1/S4 and the surface
classification; source drives the S2 digest-binding heuristics and the S3
fail-open pattern (an ABI cannot express either); posture inputs drive
S5/S6. Comments are stripped before any heuristic runs, and a classical
guard requires an actual `msg.sender` check, not a mention.

**Vitest result (local): 19 passed, 0 failed** — including the fixture
oracles: VulnerableVault's withdraw/setOwner/pause classify ROLE_CLASSICAL
with A1/A2/A11 planned, withdrawWithPQ classifies PQ_GATED with five S2
missing-binding findings plus the Critical S3 fail-open finding and A6/A8
planned; HardenedVault's seven privileged functions all classify PQ_GATED
with zero S1/S2/S3 findings.

## Attack engine — LOCAL Anvil campaign (1 December 2026)

`packages/engine` implements the A1–A12 catalogue (SPEC §5.3) as structured
definitions plus a runner. The runner was executed against a local Anvil
chain (chain ID 31337) — **labelled LOCAL in every manifest; this is not a
diana testnet run and no result below is a testnet result.** MockPQC models
the PQ side locally (see the design decision above), so the campaign
validates authorisation logic and value flow, not ML-DSA cryptography.

**Vitest result (local): 9 passed, 0 failed**, covering both campaigns:

- **VulnerableVault** (12 ETH placed at risk: 10 in the vault + 2 in the A8
  clone): A1 SUCCEEDED (4 ETH withdrawn classically), A2 SUCCEEDED (owner
  rotated, then restored), A6 SUCCEEDED (one captured signature replayed
  twice, 2 ETH), A8 SUCCEEDED (garbage signature accepted by a clone with a
  dead verifier address, 2 ETH), A11 SUCCEEDED (paused classically, then
  unpaused). A7 REFUSED — the vault reads the registered key live, so the
  stale-key attack fails even here; reported as observed, not adjusted.
  **Total value moved by the attacker: 8 ETH of 12 ETH at risk → grade F.**
  Every executed attack carries a real (local-chain) transaction hash.
- **HardenedVault** (10 ETH at risk): the legitimate PQ-signed control
  withdrawal SUCCEEDED and paid exactly once; A1, A2, A6 (replay of the
  control signature), A7 (stale key after rotation), A8 (dead PQC address —
  call reverts, fail-closed) and A11 were all REFUSED with reverted
  transactions on-chain. **Value moved: 0 → grade A.**
- A3/A4/A5 reported NOT_APPLICABLE for both targets (no upgrade, mint or
  ERC-20 approval surface exists on them). A9/A10/A12 reported
  NOT_APPLICABLE **locally** with the reason stated in the report: EVM
  authorisation windows, Native-lane hybrid enforcement and cross-lane
  conversion are QoreChain-native features that do not exist on a local
  EVM; they are diana-only attacks and were not simulated.

### Still blocked from §13 step 1 (unchanged, recorded previously)

- Registering a PQ key and opening a scoped EVM window on diana from a script,
  and all live-testnet deployment/attack steps, require a **funded diana
  testnet account** (faucet-obtained test QOR + a QoreX-connected
  registration). No such account/keys are available in this environment, so
  these remain undone and are **not** simulated or fabricated. The local
  Anvil campaign is the labelled substitute for engine validation.
  *(Superseded later the same day: the funded account was obtained and
  every step in this list was executed on diana — see "Diana testnet
  deployment + campaign (LIVE)" at the end of this log.)*

## Self-attack — QoreGauntlet vs its own contracts (SPEC §9.7, local, 1 December 2026)

The engine runner was extended with two new target kinds — `registry`
(VerdictRegistry) and `pqvault` (PQVault attacked directly, not through
the HardenedVault wrapper) — and both contracts were registered as
targets and campaigned through the API pipeline exactly like the
reference targets. The runner reads recordRun's authorisation shape
from the deployed ABI, so the same code exercised the registry before
and after the fix. All results LOCAL (Anvil, chain 31337, MockPQC).

### First run — a real breach in our own registry

- **VerdictRegistry (original build): grade F.** The scanner classified
  `recordRun` ROLE_CLASSICAL, and the campaign proved what that meant:
  - **A1 SUCCEEDED** — the operator's classical key alone recorded a
    forged grade-A run for a target that was never attacked.
  - **A8 SUCCEEDED** — a registry clone wired to a dead PQC address
    (every verification call returns empty data) still recorded a run:
    the classical-only gate proceeded with no PQ verification existing
    at all.
  - A6 (attestation replay across runs) and A7 (stale key) were REFUSED
    — the `attest` path was already sound. Both controls succeeded; the
    recordRun control succeeded *with the classical key alone*, which
    was itself the finding.
  - Value moved 0 of 0 wei — the registry custodies no funds; the
    breached asset is the integrity of the verdict record. For
    self-attack targets the grading therefore caps at F on any
    successful attack rather than averaging a breach away (engine tail,
    `localCampaign.ts`).
- **PQVault (original build): grade A, clean.** Control withdrawal
  succeeded once; A1, A2, A6, A7, A8, A11 all REFUSED; 0 of 10 ETH
  moved. No change was needed or made.

### The fix

`VerdictRegistry.recordRun` now requires, in addition to the operator
account check, the operator's PQ signature over the full record
payload — `abi.encode(target, runId, reportHash, grade, valueAtRisk,
valueMoved, keccak256(bytes(catalogueVersion)))` under a new
`OP_RECORD_RUN` op class, bound by PQGuard to chain, registry, nonce
and deadline. Regression tests added to the Foundry suite:
`test_RecordRunRejectsClassicalOnlyForgery` (the A1 attack),
`test_RecordRunSignatureCannotBeReplayed`,
`test_RecordRunFailsClosedWithDeadPQC` (the A8 attack).
**forge test after the fix: 33 passed, 0 failed** (registry suite
6 → 9; all other suites unchanged).

### Final state — re-run through the API pipeline

- Engine suite: **18 passed, 0 failed** (9 reference-campaign + 9 new
  self-campaign tests in `packages/engine/test/selfCampaign.test.ts`).
  Post-fix, the scanner classifies both `recordRun` and `attest`
  PQ_GATED; A1, A6, A7, A8 all REFUSED for the registry; PQVault
  unchanged and clean.
- API seed runs (production worker, stored reports):
  - VerdictRegistry run `51f188ba-2732-49d5-b80e-c932ae0c8497` —
    completed, **grade A**, moved 0 of 0 wei, report SHA-256
    `b32f0702c1c7dedd537857dbeae1e9cf5862d312920fe94cc0fac15dc0d38e15`.
  - PQVault run `8f47c822-1b66-4bbe-8bbd-eeab13c89df8` — completed,
    **grade A**, moved 0 of 10 ETH at risk, report SHA-256
    `e85673f414ae6ca14ab709e9f0a4e73bbff973d77eefe4a8ec3abb130ebce503`.
- API suite unchanged: **vitest 8 passed, 0 failed**.
- These are LOCAL reports. The SPEC §9.7 requirement of *attested*
  grade-A reports in the on-chain registry remains diana-blocked like
  every other live step (funded testnet account); nothing here is an
  on-chain attestation and none is claimed.

## QCAI two-stage audit (SPEC §10 / §13 step 9) — access investigated, runs PENDING

Investigated 1 December 2026 from the fest Builder FAQ
(build.qorechain.io/faq, "QCAI audit (Post-Quantum dApp track)") and
the official docs page "Contract Auditor"
(docs.qorechain.io/dashboard/contract-auditor/):

- The tool is the **QCAI Contract Auditor** ("AI Audit" in the
  dashboard sidebar, Build section), at
  **dashboard.qorechain.io/audit**. It reviews pasted contract source
  and returns a score, risk level and findings; **Export PDF** saves
  the report.
- **Sign-in is required to run an audit** (docs, "How to access":
  "Account: sign-in is required to run an audit"). Only the public
  report list (`/audits`) and public reports (`/audits/<id>`) open
  without an account. There is no account-free way to run Stage 1, so
  the runs cannot be performed from this environment without the
  user's own dashboard sign-in — they are **pending, not simulated**,
  and no substitute "audit" has been passed off as QCAI.
- Cost rule: the first audit each UTC day is free; further testnet
  audits cost test QOR.
- FAQ rules that will govern the runs: use an **EVM/Solidity audit
  setting** (e.g. "Ethereum (EVM/Solidity)") — the "QoreChain
  (CosmWasm + PQC)" setting is for CosmWasm and reports a "mismatch"
  on Solidity; quantum readiness shows "Not scored" on EVM settings,
  which is expected and does not count against the project; Stage 2 is
  a second run in the **same setting** after every Stage 1 finding has
  been fixed, regression-tested, or documented as a false positive;
  both dated PDF reports go in `docs/audit/`, the finding-by-finding
  mapping in `docs/AUDIT.md`, with a pointing line in the README and
  the project page's "How it's made".
- The exact click-by-click steps, the source files to paste, and the
  PQC design explanation the FAQ asks EVM projects to include in
  `docs/AUDIT.md` are written up in `docs/AUDIT.md` (status: PENDING —
  awaiting the user's dashboard sign-in).

## API + web platform (local, 1 December 2026)

- **API** (`apps/api`): SPEC §8 routes on a JSON document store
  (design.md §9 records the choice and its limits). Campaign worker
  invokes the engine's real local runner. **Vitest 8/8** (endpoints,
  validation, drill-key discard, honest diana-block failure for evm
  targets). Seeded via `npm run seed` with the production worker:
  VulnerableVault run `89259471-3742-4802-a7dd-be7a1482b6fa` completed,
  grade F, moved 8000000000000000000 of 12000000000000000000 wei;
  HardenedVault run `f1b96c1f-343e-4c83-9c6f-d79946af479d` completed,
  grade A, moved 0 of 10000000000000000000 wei — identical figures to
  the engine suite, as expected from the same runner.
- **Web** (`apps/web`): scaffolded with the official command
  `npx -y create-qorechain-dapp@0.14.0 web --template fullstack-web
  --network testnet --package-manager npm --yes` (ran successfully).
  The template is a Vite + React SPA, not Next.js, so it was converted
  in place to Next.js 14; the scaffold's @qorechain/sdk client wiring
  was carried into `src/lib/qorechain.ts` and the `/api/chain` route
  (full record in `apps/web/README.md`). `next build` clean — 9 routes.
  Served (production build, port 3020) with the API on 4020 and every
  route checked: `/`, `/targets/new`, `/targets/<id>`, `/runs/<id>`
  (both seeded reports), `/leaderboard`, `/fix-kit`, `/methodology`,
  `/api/chain` all returned 200; the VulnerableVault report page shows
  8 ETH moved of 12 ETH at risk with the LOCAL ANVIL label and the
  SHA-256 report-hash manifest; `/api/chain` returned
  `{"chainId":"qorechain-diana","height":"11094627"}` from a live SDK
  read. A fresh campaign created through the API (the web button's
  exact call) completed as run `5e458e8a-a617-492f-ac4b-3ff2e812a56c`,
  grade F, report hash
  `beb0fe2c62dca1ad9da93c73af0e151311adf60173485ad15bdb5032ed19e2b7`.

## Diana testnet deployment + campaign (LIVE, 1 December 2026)

Full record with every address and transaction hash:
`docs/DEPLOYMENT.md`. Summary of what was verified on-chain:

- **Accounts.** Operator funded with 50 QOR; PQC keys registered
  with proof of possession for the operator (tx `82383CE8…D5F`,
  height 11096615) and the accomplice/drill account (tx
  `4F7A45F3…4163`), each verified by reading the registration back
  (`fetchPqcStatus`: algorithmId 1, 2,592-byte pubkey byte-identical
  to the local keypair, possessionProven true).
- **Deployment (v2).** Five contracts deployed inside a scoped EVM
  window with the production `QoreChainPQCAdapter` against the real
  precompiles (blocks 11096895–11096902); contract code present at
  every address; the adapter's `pqcKeyStatus(operator)` read-back
  byte-identical to the registered key.
- **Campaign.** The full 12-attack catalogue ran on diana against
  all four targets (reports in `scripts/testnet/reports/`,
  environment `DIANA_TESTNET`): VulnerableVault grade **F** (A1/A2/
  A6/A8/A11 succeeded, 0.8 of 1.2 QOR moved), HardenedVault **A**,
  PQVault **A**, VerdictRegistry **A** (self-attack: classical-only
  recordRun/attest refused on-chain). A9 window scope held (out-of-
  scope calls refused at admission, no tx hash exists for them);
  A10 classical-only native send refused by the chain; A7 stale-key
  signatures refused on all four targets after a real on-chain key
  rotation; A12 NOT_APPLICABLE (no conversion message exists in
  either SDK package — checked, not simulated). Every legitimate
  control operation succeeded.
- **Attestation.** All four runs recorded and attested in the
  deployed VerdictRegistry with ML-DSA-87 signatures from the
  operator's registered key, then verified via `latestGrade` /
  `getRun` from an independent client (grade, run ID, report hash,
  values and attested flag all match the reports).
- **Finding 1 — signature length.** The v1 deployment's adapter
  enforced the FIPS 204 textbook length 4,595 and reverted every
  real signature: the chain's canonical ML-DSA-87 signature is
  **4,627 bytes** (SDK constant `ML_DSA_87_SIGNATURE_LENGTH`; a full
  4,627-byte signature verifies via the SDK, neither 4,595-byte
  slice does). Local tests could not see this (MockPQC enforces no
  length; the adapter is unused locally). Fixed and redeployed;
  forge suite still 33/33.
- **Finding 2 — rotation is one-way.** The chain rejects
  re-registering a previously used key ("an account may not return
  to a key it rotated or migrated away from"), verified by a
  rotate-back attempt refused at simulation. A7 therefore ends on a
  second fresh key; the operator's resting registered key is
  rotation-v2, and the pipeline resolves the registered keypair
  before signing (`lib.resolveRegisteredPqc`).
- **Finding 3 — SDK status cache.** `fetchPqcStatus` caches per
  process; the pipeline clears the cache before every probe and
  runs stages as separate processes.

## Fe-winners pass — live demo + consistency re-verification (1 December 2026)

- **Vercel deployment.** Web (Next.js) deployed as project
  `qoregauntlet` (renamed from `qoregauntlet-web` on 2026-12-01; production domain qoregauntlet.vercel.app), API as `qoregauntlet-api`, web wired to the
  API via `QG_API_URL`. Verified from the public URLs: all web
  routes 200 (`/`, `/targets/new`, `/targets/<id>`, both seeded
  `/runs/<id>` report pages, `/leaderboard`, `/fix-kit`,
  `/methodology`, `/api/chain`); VulnerableVault report shows grade
  F with 8 ETH of 12 ETH moved and its report hash; HardenedVault
  report shows grade A, 0 moved; `/api/chain` returned a live diana
  height; API `/api/v1/targets|runs|leaderboard` and the run report
  endpoint return the seeded campaigns. URLs and the full record:
  docs/DEPLOYMENT.md, "Live demo".
- **Bytecode ↔ tree.** `eth_getCode` at the five v2 addresses vs
  `forge build` artifacts: adapter byte-exact (and it is the
  4,627-byte build); the other four identical outside their
  declared immutable ranges, whose on-chain values are the v2
  adapter address, the 0x…0A01 precompile, 10^18-wei parameters
  and the 3,600 s timelock. Address sets in README, docs/PITCH.md
  and docs/DEPLOYMENT.md cross-checked identical (the only other
  addresses in DEPLOYMENT.md are the labelled v1 history and run
  IDs/report hashes).
- **Suites re-run for this pass:** forge **33/33**, scanner
  **19/19**, engine **18/18**, API **8/8** — all green.

## Enoch-standard correspondence gate (1 December 2026)

The full gate, run before the submission deadline: every headline
number in every public surface re-derived from its source of
truth, and the README restructured to the claims-register
template (invariant as headline; problem as arithmetic;
mechanisms with parameters and named refusal codes; honesty
table; reproduce commands with expected output). Every claim is
registered in `docs/CLAIM-LEDGER.md` (45 claims).

**Suites — actually re-run, output recorded:**

- `forge test` (contracts): **33 passed, 0 failed**, 4 suites.
- `vitest run` (packages/scanner): **19 passed (19)**.
- `vitest run` (packages/engine): **18 passed (18)**.
- `vitest run` (apps/api): **8 passed (8)**.

**On-chain — re-read via `https://evm-testnet.qore.host` at block
11100389:**

- `eth_chainId` = 9800 (`qorechain-diana`).
- `eth_getCode` lengths at the five v2 addresses: adapter
  **1,596 B**, registry **4,859 B**, VulnerableVault **2,685 B**,
  HardenedVault **6,314 B**, PQVault **6,314 B** — all exact
  against docs/DEPLOYMENT.md's consistency check.
- `latestGrade` × 4 targets: VulnerableVault **5 (F)**,
  HardenedVault **1 (A)**, PQVault **1 (A)**, VerdictRegistry
  **1 (A)** — all attested = true, all run IDs matching
  DEPLOYMENT.md.
- `getRun` × 4 campaign runs, decoded field-by-field: target,
  reportHash (`0x64e03c50…`, `0xeaa1d013…`, `0xe4d1aace…`,
  `0x5567e4cf…`), grade, valueAtRisk (1.2 / 1.0 / 1.0 / 0 QOR),
  valueMoved (0.8 / 0 / 0 / 0 QOR), catalogueVersion `1.0.0`,
  attested — every field matches DEPLOYMENT.md and
  `scripts/testnet/reports/*.json`.
- Operator: balance **32.976049275 QOR** (documented 32.976049),
  nonce **93** (documented 93 EVM transactions). Accomplice:
  **4.399896 QOR**, exact to the documented wei.

**Cross-checks:** `scripts/testnet/state.json` vs DEPLOYMENT.md
(five v2 deployments — address/tx/block all match; attestations;
native registration and rotation txs; the labelled v1 record);
API store vs the local claims (runs `89259471…` F 8/12 ETH,
`f1b96c1f…` A 0/10, `51f188ba…` registry A, `8f47c822…` PQVault
A); address sets in README = PITCH (identical 8); UI numbers
(fix-kit 4,627-byte passage; methodology grade thresholds vs
`gradeFor` in `packages/engine/src/localCampaign.ts` — exact);
DEMO-SCRIPT figures; SDK constant read from the installed
package (`ML_DSA_87_SIGNATURE_LENGTH = 4627`).

**Discrepancies found — 4, all in `AI_USAGE.md`, all fixed in
that citing document (never in a source of truth):**

1. Contracts verification claimed "Foundry suite, 30/30" —
   stale since the self-attack fix. Corrected to 33/33 with the
   30 → 33 history stated.
2. Engine verification claimed "Vitest 9/9" — stale since the
   self-attack campaigns were added. Corrected to 18/18.
3. "`SPEC.md` (603 lines)" — the file is 607 lines. Corrected.
4. "Honest limits" claimed live diana deployment and campaigns
   were *blocked* on a funded account — superseded by the
   completed deployment/campaign/attestation recorded in
   DEPLOYMENT.md. Rewritten to state what happened and what
   genuinely remains (the QCAI audit, pending the owner's
   Dashboard sign-in).

**Observation (not a discrepancy):** the Registry target carries
three earlier **probe** records (catalogue
`1.0.0/self-attack-probe`, grade A, recorded 16:22–16:29 UTC)
from the attestation pipeline's rehearsal, before the campaign
record. No document claimed a per-target run count, and
`latestGrade` returns the campaign run the documents cite. The
probe records are now disclosed in DEPLOYMENT.md and registered
as claim 32 in the ledger, so the on-chain record and the
documents read identically.

**Retained as dated history:** this log's own earlier "30
passed" contracts entry is the pre-fix state at its date,
superseded within the same document by the post-fix 33 — a
dated record, not a current claim.

**Enoch-standard application in the same pass:** the invariant
("a stolen classical key must move 0 funds against a PQ-hardened
contract") is now the headline of the README, the fest page copy
(docs/PITCH.md) and the live web home page (guarantee plate under
the masthead; deployment `dpl_F5tmvsezKdbpbxdRfnNHc9qF4qEZ`,
verified served at https://qoregauntlet.vercel.app).
