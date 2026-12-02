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

## Per-run outcome counts (audit recount, 2026-12-01)

Added at the cold-audit fix pass. Every run served by the API is listed with the
outcome counts recounted from its own recorded `results` array — the same array
its run page renders in both the header (Strip caption) and the attack table.
Header and table were re-verified equal for all 13 runs against the live build
before this section was written. Counts are SUCCEEDED / REFUSED / NOT_APPLICABLE
of the 12-attack catalogue.

| Run (store ID) | Target | Env | Grade | Counts S/R/NA | Source of truth |
| --- | --- | --- | --- | --- | --- |
| `89259471-3742-4802-a7dd-be7a1482b6fa` | VulnerableVault | LOCAL_ANVIL | F | 5 / 1 / 6 | `apps/api/data/store.json` report |
| `f1b96c1f-343e-4c83-9c6f-d79946af479d` | HardenedVault | LOCAL_ANVIL | A | 0 / 6 / 6 | Store report — **superseded scan**: this run's surface was scanned from the empty `HardenedVault.sol` subclass alone, producing false UNGUARDED findings; its outcome counts and grade are unaffected. Corrected re-scan: run `4eaf3f99` below |
| `5e458e8a-a617-492f-ac4b-3ff2e812a56c` | VulnerableVault | LOCAL_ANVIL | F | 5 / 1 / 6 | Store report |
| `51f188ba-2732-49d5-b80e-c932ae0c8497` | VerdictRegistry | LOCAL_ANVIL | A | 0 / 4 / 8 | Store report (row 17) |
| `8f47c822-1b66-4bbe-8bbd-eeab13c89df8` | PQVault | LOCAL_ANVIL | A | 0 / 6 / 6 | Store report (row 17) |
| `4eaf3f99-29f0-4365-bc26-39cabcb5f4d7` | HardenedVault | LOCAL_ANVIL | A | 0 / 6 / 6 | Store report — corrected scan over the full source set (HardenedVault + PQVault + PQGuard): **0 findings**, all privileged functions PQ_GATED |
| `efcd74bf` (fresh local) | VulnerableVault | LOCAL_ANVIL | F | 5 / 1 / 6 | Store report, regenerated 2026-12-01 with the fixed scanner |
| `aff00636` (fresh local) | VerdictRegistry | LOCAL_ANVIL | A | 0 / 4 / 8 | Store report, regenerated 2026-12-01: `recordRun` plans A1/A6/A7/A8, `attest` plans A6/A7/A8, both PQ_GATED |
| `bebaff3f` (fresh local) | PQVault | LOCAL_ANVIL | A | 0 / 6 / 6 | Store report, regenerated 2026-12-01 with the fixed scanner |
| `0054e0ed-42eb-4f5d-9de2-acc6d4b1f464` | VulnerableVault | DIANA_TESTNET | F | 5 / 3 / 4 | `scripts/testnet/reports/vulnerable.json`; on-chain run `0x5355eeed…`; report hash asserted equal to the attested hash at seed |
| `0150ab92-b934-46d9-be0c-3a4cecef8604` | HardenedVault | DIANA_TESTNET | A | 0 / 7 / 5 | `reports/hardened.json`; on-chain run `0x03611bc6…`; hash asserted at seed |
| `e35dc505-e3cc-414d-9500-0982f1c04817` | PQVault | DIANA_TESTNET | A | 0 / 7 / 5 | `reports/pqvault.json`; on-chain run `0x8150d1a8…`; hash asserted at seed |
| `3b7aa9b0-70c5-4855-b564-4e789cbdc54c` | VerdictRegistry | DIANA_TESTNET | A | 0 / 5 / 7 | `reports/registry.json`; on-chain run `0x43c35f36…`; hash asserted at seed |

## Addendum — re-audit fix round (2026-12-01)

| # | Claim | Value | Cited in | Source of truth |
| --- | --- | --- | --- | --- |
| 46 | Explorer-displayed (native) hashes of the attestation transactions | VV recordRun `7F73975A…` / attest `6B22757F…`; HV recordRun `6D585EF5…` / attest `FF50782D…`; PQV recordRun `CA9802E5…` / attest `801A507E…`; VR recordRun `77470298…` / attest `7579A3B6…` | Web run pages (attestation block, beside the EVM hashes of row 28) | Chain REST query `cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash='0x…'` against `api-testnet.qore.host` (2026-12-01) — the same lookup the explorer itself performs; recorded in `scripts/testnet/state.json` attestations and carried into the store by `seedDiana` |
| 47 | Hosted campaign execution | **Corrected 2026-12-02 (supersedes the read-only claim):** the hosted site is backed by a persistent runner (API + worker on a server, file-backed store) and executes campaigns for real — local campaigns on Anvil and full diana campaigns through the testnet pipeline (`scripts/testnet/src/run-one.ts`), recorded and attested on-chain (row 50). The read-only behaviour this row originally described was true only of the retired Vercel serverless API (per-instance store), which no longer serves the site; the capability mode still exists in `apps/api/src/server.ts` for non-persistent deployments and the API suite covers both modes | Web target pages, API | `apps/api/src/worker.ts` (local + diana runners), `scripts/testnet/src/run-one.ts`; live verification 2026-12-02: capabilities `enabled`, local + diana runs executed from the public site |
| 48 | Hosted target registration | **Corrected 2026-12-02 (same correction as row 47):** registration on the hosted site persists — targets registered through the web form are stored in the runner's file-backed store and survive restarts (verified live: a target registered during the 2026-12-02 judge test persisted across an API restart and was later removed as test data). The original read-only claim described the retired Vercel API only | Web register page, API | `apps/api/src/server.ts` + `apps/web` TargetForm (capability-driven; the gate renders only when the API advertises read-only) |
| 50 | First hosted diana campaign (2026-12-02) | Started from the production API against the runner: VulnerableVault run `a82a653c-5edd-41ca-804c-f5eab7ea9c3a` completed **attested**, grade **F** (0.8 of 1.2 QOR), record tx `0x5c830f4755ffea5f916a2a9a08774335bb217c85bfe774c8f4ad55aa5ee64fa2`, registry run id `0x47a7678e18a79c2856f7a1f7d83d38cab78e7405795d3a757060d886f3bef126`; the same coupled execution produced fresh attested runs for HardenedVault, PQVault and VerdictRegistry, all grade A. The pipeline's canonical evidence files (`state.json`, `reports/*.json`) are snapshot-restored by `run-one`, so hosted runs never rewrite the headline record (row 6 stands). Runs recorded from 2026-12-02 carry EVM attestation hashes; the explorer-displayed native form (row 46) is enriched for the headline campaign only | README, web run pages | Runner store (4 new attested runs, 2026-12-02 12:46 UTC); attest stage's on-chain verification passed for all four; explorer resolves the record tx on Testnet with status success |
| 51 | Judge test (2026-12-02) | A black-box judge pass over the live site + codebase cross-check scored the website checklist **9/9 PASS** (dashboard, registration, local campaign, diana attested report + explorer deep link, leaderboard order vs printed rule, Fix Kit, methodology, surface labels, themes). Findings fixed in this round: leaderboard rule text now includes the finishedAt tie-break the comparator implements; README/ledger read-only claims corrected (rows 47–48); test counts updated (API 15/15). Data-integrity audit by the manager: all 19 reports then in the store recomputed — every value-moved equals the sum of its attack results, every report hash recomputes, zero mismatches | Web, README, this ledger | Judge report (browser session, 2026-12-02 12:50–13:05 UTC); manager audit script over the live store |
| 49 | Cold-user test fix round (2026-12-02) | Every verified finding from the black-box user test is fixed in the web presentation layer; attested report data and hashes are untouched: findings are grouped by rule + attack on report pages (the five S2 digest-binding findings render as one card, each distinct defect listed, shared evidence/outcome/fix stated once); every attack's recorded evidence is printed on its report (A9/A10 refusal evidence was previously invisible on grade-A reports); the methodology scoring text states the implemented rule (share of value at risk moved — `gradeFor`), and SPEC §5.4 is corrected with the correction noted inline (it said "value-weighted aggregate", which was never implemented); a plain-language Terms section defines Q-Day, diana, PQ/ML-DSA-87, the EVM authorisation window, the drill account and attestation; catalogue labels read "testnet only" (not "diana only"); the register form validates the control-proof's signature shape; dashboard and target pages carry a unit footnote (QOR testnet / ETH local). Two tester claims were checked against the data and found NOT defective: the surface table's planned-vs-executed columns, and the A9 evidence text (complete in the data; the quoted truncation exists nowhere in it) | Web (all pages), SPEC §5.4 | Live re-verification by the manager (capabilities, both POST→403s, page contents) + an independent cold browser spot-check of all five fixed areas, 5/5 PASS, 2026-12-02 |

Notes on the recount:

- The pre-fix site showed diana counts in prose beside local counts in tables
  (the audit's C2/C4 contradiction). The canonical board is now the attested
  diana campaign; local runs remain reachable, each labelled LOCAL ANVIL with
  ETH units, diana runs labelled DIANA TESTNET with QOR units.
- Recorded historical reports keep their original surface data, including the
  duplicated `S2` rule firings in the diana VulnerableVault surface (five
  firings on `withdrawWithPQ`): those reports are hash-committed on-chain and
  are not rewritten. The scanner no longer duplicates rule IDs (deduplicated
  at source), and each run page's surface map now carries an "Executed in
  this run" column read from the same run's results, so planned-vs-executed
  can be checked line by line without altering attested artefacts.
