# Claim ledger — every headline number, where it is cited, what proves it

The anti-drift instrument. Every number or checkable claim that
appears in QoreGauntlet's public surfaces (README, fest project page
copy in `docs/PITCH.md`, the web UI, `docs/DEPLOYMENT.md`,
`docs/VERIFICATION.md`, `AI_USAGE.md`, `demo/DEMO-SCRIPT.md`) has
one row here: its value, every surface that cites it, and the
source of truth it was verified against. **When a number changes,
its row and every citing surface change together — or the number
does not ship.**

Last full correspondence gate: **1 December 2026** (suites re-run,
diana re-read via the EVM RPC at block 11100389; record in
`docs/VERIFICATION.md`). Result: every row below verified against
its source of truth; four stale claims found in `AI_USAGE.md` and
fixed there (the ledger's first catch — see the gate record).

## The invariant

| # | Claim | Value | Cited in | Source of truth |
| --- | --- | --- | --- | --- |
| 1 | The guarantee: a stolen classical key moves 0 funds against a PQ-hardened contract | 0 moved on every hardened target, local and diana | README (headline), PITCH (headline), web home | On-chain `getRun` for HardenedVault / PQVault / VerdictRegistry (rows 7–9); local store runs (row 11) |

## Test suites (re-run at the gate, not copied from earlier logs)

| # | Claim | Value | Cited in | Source of truth |
| --- | --- | --- | --- | --- |
| 2 | Foundry contracts suite | **33/33** | README, PITCH, DEPLOYMENT, VERIFICATION, AI_USAGE | `forge test` re-run 1 Dec 2026: 33 passed, 0 failed, 4 suites |
| 3 | Scanner suite (rules S1–S6) | **19/19** | README, PITCH, VERIFICATION, AI_USAGE | `vitest run` in `packages/scanner`, re-run at the gate |
| 4 | Attack engine suite (A1–A12 + self-attack) | **18/18** | README, PITCH, VERIFICATION, AI_USAGE | `vitest run` in `packages/engine`, re-run at the gate |
| 5 | API suite | **8/8** | README, PITCH, VERIFICATION, AI_USAGE | `vitest run` in `apps/api`, re-run at the gate |

## Diana campaign (qorechain-diana, EVM 9800, catalogue 1.0.0)

| # | Claim | Value | Cited in | Source of truth |
| --- | --- | --- | --- | --- |
| 6 | VulnerableVault on diana | Grade **F**; **0.8 of 1.2 QOR** moved; A1/A2/A6/A8/A11 succeeded | README, PITCH, DEPLOYMENT | On-chain `getRun(0x5355eeed…)` (grade 5, atRisk 1200000000000000000, moved 800000000000000000, attested) + `scripts/testnet/reports/vulnerable.json` |
| 7 | HardenedVault on diana | Grade **A**; **0** moved of 1.0 QOR at risk | README, PITCH, DEPLOYMENT | On-chain `getRun(0x03611bc6…)` (grade 1, moved 0, attested) + `reports/hardened.json` |
| 8 | PQVault on diana | Grade **A**; **0** moved of 1.0 QOR at risk | README, PITCH, DEPLOYMENT | On-chain `getRun(0x8150d1a8…)` (grade 1, moved 0, attested) + `reports/pqvault.json` |
| 9 | VerdictRegistry self-attack on diana | Grade **A**; **0** moved; classical-only record/attest refused | README, PITCH, DEPLOYMENT | On-chain `getRun(0x43c35f36…)` (grade 1, moved 0, attested) + `reports/registry.json` |
| 10 | A9 window abuse | **REFUSED** — out-of-scope calls rejected at admission; no tx exists | README, PITCH, DEPLOYMENT | DEPLOYMENT campaign record; probe window tx `EB970F65…` in `scripts/testnet/state.json` |
| 11 | A10 Native-lane control | **REFUSED by the chain** — classical-only native send from a PQ-registered account rejected | README, PITCH, DEPLOYMENT | DEPLOYMENT campaign record |
| 12 | A7 stale key | **REFUSED on all four targets** after a real on-chain rotation | README, PITCH, DEPLOYMENT | Rotation txs `7F377554…` / `5FE22C68…` in `state.json`; campaign reports |
| 13 | A12 cross-lane conversion | **NOT_APPLICABLE** — no conversion message in either SDK package; 11 of 12 attacks execute | README, PITCH, DEPLOYMENT | Exported type surfaces of installed `@qorechain/sdk` / `@qorechain/evm` 0.14.0 (VERIFICATION record) |

## Local campaigns (Anvil, chain 31337, MockPQC — labelled LOCAL everywhere)

| # | Claim | Value | Cited in | Source of truth |
| --- | --- | --- | --- | --- |
| 14 | VulnerableVault local | Grade **F**; **8 of 12 ETH** moved | README, PITCH, VERIFICATION, DEMO-SCRIPT, web UI | `apps/api/data/store.json` run `89259471-3742-4802-a7dd-be7a1482b6fa` (moved 8000000000000000000 of 12000000000000000000 wei) |
| 15 | HardenedVault local | Grade **A**; **0 of 10 ETH** moved | README, PITCH, VERIFICATION, web UI | Store run `f1b96c1f-343e-4c83-9c6f-d79946af479d` |
| 16 | Self-attack, first run (local) | VerdictRegistry graded **F** — A1 forged record and A8 dead-PQC record both succeeded | README, PITCH, VERIFICATION | VERIFICATION self-attack log (pre-fix campaign) |
| 17 | Self-attack, post-fix (local) | Registry grade **A**, run `51f188ba-2732-49d5-b80e-c932ae0c8497`, report SHA-256 `b32f0702…`; PQVault grade **A**, run `8f47c822-1b66-4bbe-8bbd-eeab13c89df8`, SHA-256 `e85673f4…` | README, VERIFICATION, DEMO-SCRIPT | `apps/api/data/store.json` (both runs, grade A, 0 moved) |

## Deployment identity (diana)

| # | Claim | Value | Cited in | Source of truth |
| --- | --- | --- | --- | --- |
| 18 | Chain | `qorechain-diana`, EVM chain ID **9800** | README, PITCH, DEPLOYMENT, VERIFICATION, web UI | Live `eth_chainId` at the gate (= 9800, block 11100389) |
| 19 | QoreChainPQCAdapter (v2) | `0xdba5f09d56086687f5f91c4c28fc837d1bb7caa0` | README, PITCH, DEPLOYMENT, checklist | `eth_getCode` non-empty (1,596 B); `state.json` deployments |
| 20 | VerdictRegistry (v2) | `0x17a51c21d4d70fe6ad6cf9904bf6e7acc608dfbd` | README, PITCH, DEPLOYMENT, checklist | `eth_getCode` (4,859 B); `state.json` |
| 21 | VulnerableVault (v2) | `0xe17c29248b4380b76ed54c3e6f7f5cb83bfcf8bb` | README, PITCH, DEPLOYMENT, checklist | `eth_getCode` (2,685 B); `state.json` |
| 22 | HardenedVault (v2) | `0x84b0648ecdef78a1cdf62a746c1d5bc7eac4c658` | README, PITCH, DEPLOYMENT, checklist | `eth_getCode` (6,314 B); `state.json` |
| 23 | PQVault (v2) | `0x456bd54869be8774e5e72a357058314b589dc7d5` | README, PITCH, DEPLOYMENT, checklist | `eth_getCode` (6,314 B); `state.json` |
| 24 | Registered fest account | `qor1dxk0wjg9xh9zg76gwu5ea23me70jt75wdapg6g` / `0x69acf7490535ca247b4877299eaa3bcf9f25fa8e` | README, PITCH, DEPLOYMENT | Fest registration record; keys held only in the owner's QoreX wallet |
| 25 | Operator account | `qor1rs8e6dzhh29eman7ht5rvhqpelfc9t8mlajjaq` / `0x1C0f9D3457bA8B9DF67EBAe8365c01CFD382AcFb` | README, PITCH, DEPLOYMENT | `state.json` accounts; on-chain balance/nonce reads |
| 26 | Drill (accomplice) account | `qor1ymzvqk5l2nw4p33g6qdtl8s7d2x34eyxp7m7k3` / `0x26c4c05a9f54dd50c628D01aBF9e1e6a8D1ae486` | README, PITCH, DEPLOYMENT | `state.json` accounts; on-chain balance read |
| 27 | Deploy blocks / txs (v2) | Blocks **11096895–11096902**; five deploy txs as listed in DEPLOYMENT | DEPLOYMENT | `state.json` deployments (address, tx, block — all five cross-checked at the gate) |
| 28 | Attestation record | Four runs recorded + attested; run IDs and report hashes as listed in DEPLOYMENT (VV `0x5355eeed…` / `0x64e03c50…`, HV `0x03611bc6…` / `0xeaa1d013…`, PQV `0x8150d1a8…` / `0xe4d1aace…`, VR `0x43c35f36…` / `0x5567e4cf…`) | DEPLOYMENT (README/PITCH cite grades only) | On-chain `getRun` × 4 at the gate — every field (target, reportHash, grade, values, catalogue 1.0.0, attested) matched |
| 29 | Bytecode sizes | Adapter **1,596 B** (byte-exact vs tree); Registry **4,859 B**; VulnerableVault **2,685 B**; HardenedVault **6,314 B**; PQVault **6,314 B** | DEPLOYMENT | `eth_getCode` lengths at the gate — all five exact |
| 30 | Operator final state | **32.976049 QOR** remaining of 50 QOR start; EVM nonce **93** (93 EVM transactions) | DEPLOYMENT | Live reads at the gate: balance 32976049275000000000 wei, nonce 93 |
| 31 | Accomplice final state | **4.399896 QOR** | DEPLOYMENT | Live `eth_getBalance` at the gate: 4399896000000000000 wei, exact |
| 32 | Registry target run count | 4 runs recorded against the Registry as a target: 3 self-attack **probe** records (catalogue `1.0.0/self-attack-probe`, grade A, 16:22–16:29 UTC) + the campaign run (row 9), which is the latest and the one `latestGrade` returns | DEPLOYMENT (note added at the gate) | On-chain `runIdsOf(registry)` + `getRun` × 3 at the gate |

## Cryptography parameters

| # | Claim | Value | Cited in | Source of truth |
| --- | --- | --- | --- | --- |
| 33 | ML-DSA-87 signature size on QoreChain | **4,627 bytes** chain-canonical; **4,595 bytes** is the FIPS 204 textbook value that reverts | README, PITCH, DEPLOYMENT, VERIFICATION, web fix-kit | `@qorechain/sdk` 0.14.0 constant `ML_DSA_87_SIGNATURE_LENGTH = 4627` (installed package, read at the gate); adapter source enforces 4627; fix commit `6c7ccc2` |
| 34 | ML-DSA-87 public key size | **2,592 bytes** | DEPLOYMENT, VERIFICATION, web catalogue | SDK constant; operator key read back byte-identical via `pqcKeyStatus` |
| 35 | PQC precompiles | `pqcVerify` at **0x0A01**, `pqcKeyStatus` at **0x0A02** | README, PITCH, DEPLOYMENT, VERIFICATION, web fix-kit | `@qorechain/evm` 0.14.0 `IQORE_PQC_ABI` / `PRECOMPILE_ADDRESSES`; live `eth_call` probes (VERIFICATION) |
| 36 | SDK version | `@qorechain/sdk` / `@qorechain/evm` **0.14.0** | README, PITCH, DEPLOYMENT, VERIFICATION | Root `package.json`; installed `node_modules` |
| 37 | PQVault timelock in the deployed build | **3,600 seconds** (constructor immutable in the v2 deployment) | DEPLOYMENT | Bytecode↔tree check in DEPLOYMENT; `timelockDelay` immutable in `contracts/src/fixkit/PQVault.sol` |

## Rules and catalogue

| # | Claim | Value | Cited in | Source of truth |
| --- | --- | --- | --- | --- |
| 38 | Grade thresholds | A = 0 moved; B ≤ 5%; C ≤ 25%; D ≤ 50%; F > 50% of value at risk | Web methodology page | `gradeFor` in `packages/engine/src/localCampaign.ts` (checked line-by-line at the gate) |
| 39 | VulnerableVault planted holes | **5** (H1 classical withdraw, H2 classical owner rotation, H3 replayable digest, H4 fail-open, H5 classical pause) | README, PITCH, web home | `contracts/src/targets/VulnerableVault.sol`; VERIFICATION contracts section |
| 40 | Catalogue / scanner size | **12** attacks (A1–A12), **6** scanner rules (S1–S6), catalogue version **1.0.0** | README, PITCH, web UI | `packages/engine` catalogue; `packages/scanner` rules; on-chain records carry `1.0.0` |
| 41 | Named refusal codes | PQGuard: `PQDeadlineExpired`, `PQKeyNotRegistered`, `PQInvalidSignature`, `PQZeroAddress`; PQVault: `VaultFrozen`, `ExceedsInstantBudget`, `WithdrawalNotReady`, `WithdrawalAlreadyFinal`, `ZeroAmount`; Registry: `NotOperator`, `RunAlreadyRecorded`, `RunNotFound`, `RunAlreadyAttested`, `InvalidGrade` | README (mechanisms) | Contract sources in `contracts/src/` (grep at the gate) |

## Honesty register (claims about what is NOT true)

| # | Claim | Value | Cited in | Source of truth |
| --- | --- | --- | --- | --- |
| 42 | QCAI two-stage audit | **PENDING — not run, no audit claimed** (needs the owner's Dashboard sign-in) | README, PITCH, AUDIT.md, checklist | `docs/AUDIT.md` status; `docs/audit/` contains no reports (placeholder README only) |
| 43 | v1 deployment | On-chain as labelled history (blocks 11096649–11096653); carried the 4,595-byte bug; **no v1 run attested** | README, PITCH, DEPLOYMENT | `state.json` v1 record; DEPLOYMENT finding 1 |
| 44 | Hosted API | Serving deployment of seeded/recorded runs; new campaigns need the local runner | README, PITCH, DEPLOYMENT | DEPLOYMENT "Live demo" caveat; API store design |
| 45 | Local results | Anvil + MockPQC; validate authorisation logic, not ML-DSA cryptography | README, PITCH, VERIFICATION, web UI labels | Engine/store environment fields (`LOCAL_ANVIL`, chain 31337) |
