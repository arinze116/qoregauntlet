# QoreGauntlet — Full Build Specification

**Project:** QoreGauntlet — a Q-Day attack simulator for QoreChain dApps
**Event:** Build Before Q-Day: The QoreChain Developer Fest (build.qorechain.io)
**Category:** Post-Quantum dApp · **Level:** Expert (developer tooling)
**Status:** Specification v1.0 — 1 December 2026
**Author:** Prepared for Arinze Christian (arinze116)

---

## 1. Overview

### 1.1 One-line pitch

Hand QoreGauntlet your testnet contract and a "stolen" classical key — its attacker
tries every way to drain it, and you get an on-chain-verified report of every
classical-only hole, plus the code that fixes it.

### 1.2 Problem

QoreChain's Native lane is protected by mandatory hybrid signatures (secp256k1 +
ML-DSA-87). Its EVM lane is not, by itself: an EVM transaction is admitted from any
account with a registered ML-DSA-87 key and an open EVM authorisation window, but
*inside* an open window, transactions are signed with secp256k1 alone. Any contract
that authorises by `msg.sender` therefore gives full control to whoever holds the
classical key — exactly the key a quantum computer will one day derive, and exactly
the key that leaks in ordinary key-theft incidents today.

The result: most "post-quantum" dApps are protected at the chain layer and exposed
at the application layer. One privileged function that forgets to verify a
post-quantum signature — a withdraw, an owner rotation, an upgrade, a mint — silently
cancels every other protection. Developers have no tool that tests this. Static
readiness checkers grade whether a *wallet* has a PQ key registered. Signature
conformance tools test whether ML-DSA verification itself works. Neither attacks
the application.

The fest organisers validated the threat model themselves: the Q-Day Drill
(18 November 2026) handed a bot the classical ECDSA key of registered drill
accounts and let it attempt native transfers, EVM window opening, EVM transfers,
token approvals and drain calls. QoreGauntlet turns that one-off, manual,
account-level event into a permanent, on-demand, contract-level product.

### 1.3 Product

QoreGauntlet is a security testing platform with four parts:

1. **Surface Scanner** — statically maps a target contract's privileged surface and
   classifies how each function is authorised.
2. **Attack Engine** — executes a catalogue of live attacks on the QoreChain
   testnet (`qorechain-diana`) from an attacker account armed *only* with a
   classical key, inside a legitimately opened EVM window.
3. **Verdict Registry** — records every run's results on-chain, anchored by an
   ML-DSA-signed attestation, producing a per-function grade (A–F).
4. **Fix Kit** — a Solidity library and template set that closes each class of hole,
   with a re-attack flow that proves the fix held.

Two reference targets ship with the product so anyone — including judges — can run
a complete campaign without supplying a contract: `VulnerableVault` (five planted
holes) and `HardenedVault` (the same vault with the Fix Kit applied).

### 1.4 Goals

- Make "is my dApp actually post-quantum safe?" a question with a measured,
  on-chain-evidenced answer instead of a claim.
- Produce findings developers can act on: function, attack, transaction hash,
  value moved, and the specific fix.
- Demonstrate correct QoreChain-native security patterns (pqcVerify,
  pqcKeyStatus, scoped EVM windows, digest-bound ML-DSA signatures) in the Fix Kit,
  so the product teaches the ecosystem's best practice while testing for it.

### 1.5 Non-goals (out of scope)

- Mainnet operation of any kind. QoreGauntlet runs on testnet only, enforced by
  chain ID in code (see §9).
- Auditing classical smart-contract bugs unrelated to the post-quantum threat
  model (reentrancy hunting, economic exploits, oracle manipulation). Where the
  scanner notices them it may note them, but they are not graded.
- Custody of user funds or keys beyond a fresh, user-supplied, testnet-only drill
  account whose classical key the user deliberately provides for the campaign
  (the same model as the official Q-Day Drill).
- A general-purpose fuzzer. Attacks are a curated catalogue, not random input
  generation.

---

## 2. Verified platform facts the build rests on

These are established from QoreChain's official documentation and fest pages
(checked 1 December 2026). Items marked **VERIFY AT BUILD START** must be confirmed
against the installed SDK before code depends on them — they are not to be assumed.

| Fact | Value |
| --- | --- |
| Testnet | `qorechain-diana`, EVM chain ID **9800** |
| Mainnet (never targeted) | `qorechain-vladi`, EVM chain ID 9801 |
| Testnet endpoints | RPC `https://rpc-testnet.qore.host` · REST `https://api-testnet.qore.host` · EVM `https://evm-testnet.qore.host` |
| Current SDK | **0.14.0** in all languages (12 Nov 2026); chain release on testnet v3.2.9 |
| Packages | `@qorechain/sdk`, `@qorechain/evm`, `@qorechain/pqc`, `@qorechain/react`, `create-qorechain-dapp` (templates incl. `foundry`, `hardhat`, `viem-wagmi`, `fullstack-web`) |
| PQC verify precompile | `pqcVerify` at `0x0000000000000000000000000000000000000A01` |
| PQC key status precompile | `pqcKeyStatus` at `0x0000000000000000000000000000000000000A02` |
| Cross-VM bridge precompile | `0x0000000000000000000000000000000000000901` (not used in v1 scope) |
| EVM admission rule | Since chain v3.2.0, an EVM tx is admitted only from an account with (1) a registered ML-DSA-87 key and (2) an open EVM authorisation window with room for it. Reads / `eth_call` need neither. |
| Window bounds | Blocks 1–17,280; transactions 1–1,000; a total value cap covering value + max fee of admitted txs. Opened by a hybrid-signed Native-lane `MsgOpenEVMWindow`. Scope options (SDK ≥0.9.0, extended in 0.14.0): allowed targets, `nativeOnly`, validators / staking validators / IBC receivers. |
| Hybrid signing | Native-lane txs carry secp256k1 + ML-DSA-87; the PQ key is registered once, with proof of possession (`possessionProven`). A classical-only Native tx is refused by the chain. |
| Correct PQ authorisation pattern | Contract reads the owner's key via `pqcKeyStatus` (requiring proof of possession), verifies an ML-DSA-87 signature over a digest binding domain, chain ID, contract address, operation, nonce, deadline and payload via `pqcVerify`, and never authorises value movement by `msg.sender` alone. Fail-closed: if the precompiles return empty data, calls revert. |
| Faucet | Test QOR (100 QOR / 24 h per account) plus fest test tokens fUSD, fETH, fBTC |
| Fest category requirements (PQ dApp) | Scoped EVM window, `pqcVerify`, two-stage QCAI audit, Foundry or Hardhat tests |

**VERIFY AT BUILD START:**
- Exact ABI signatures of `pqcVerify` / `pqcKeyStatus` — take them from
  `IQORE_PQC_ABI` exported by `@qorechain/evm` 0.14.0, never from memory.
- Exact QCAI audit tool access flow and report format (fest FAQ, QCAI section).
- Whether the fest's "Verified" feature detection recognises a Verdict Registry
  pattern; if not, the registry still stands on its own evidence (tx hashes).
- Name availability: no fest project named QoreGauntlet was present in the
  309-project listing on 1 Dec 2026; re-check at registration.

---

## 3. Users and use cases

| User | Need |
| --- | --- |
| **dApp developer (primary)** | Test their own contract before submission / launch; get a grade, a finding list and fixes; re-test after fixing. |
| **Hackathon builder** | Prove to judges that their PQ claims were attack-tested; link a public QoreGauntlet report from their project page / README. |
| **Security reviewer / judge** | Independently open a report and verify every claim against testnet transaction hashes. |
| **Ecosystem learner** | Run the reference vaults, watch a classical-key attack succeed and then fail, and read the Fix Kit patterns. |

Primary flow: register target → fund drill vault → run campaign → read report →
apply fixes → re-run campaign → publish attestation.

---

## 4. Threat model

**Attacker capabilities (the "Q-Day attacker"):**
- Possesses the victim account's classical secp256k1 private key (simulating both
  quantum derivation and ordinary key theft — the defences are identical).
- Can act inside any EVM authorisation window the victim has legitimately opened.
- Can call any public/external function on the target contract, relay any captured
  signature or calldata, and act at any time.
- Does **not** possess the ML-DSA-87 private key, any guardian key, or any key the
  victim never exposed.

**Out of the attacker's reach (assumptions to state, not hide):**
- The chain's hybrid-signing enforcement on the Native lane.
- ML-DSA-87 itself.
- Keys held only in QoreX / hardware and never exported.

**Assets at risk in a target:** QOR and ERC-20 balances held by the contract,
minting rights, ownership/guardian roles, upgrade authority, user approvals.

---

## 5. Functional specification

Priorities: **P0** = the product does not exist without it. **P1** = part of the
complete product as specified; built in the same programme of work. **P2** =
expansion after the core product is verified; designed for, not built first.

### 5.1 Target registration (P0)

- User connects QoreX (testnet) and signs in with GitHub (fest requirement).
- User registers a target by providing:
  - Contract address on `qorechain-diana` (EVM lane) and/or its Native `qor1…`
    address where applicable.
  - The contract ABI (uploaded, fetched from a verified source, or selected from
    the built-in reference targets).
  - Proof of control: an ML-DSA-87 signature (via QoreX hybrid signing) over the
    registration statement. **No target may be attacked without this proof** —
    QoreGauntlet only attacks contracts whose controller has authorised the test.
  - A fresh testnet **drill account**: its address, its registered ML-DSA-87
    public key status, and its classical private key, entered through a dedicated
    warning flow that states the key will be used by the attacker engine and must
    be from an account that has never held mainnet funds. The key is held only in
    the attack worker's memory / sealed job payload for the duration of the run
    and is never written to the database, logs, or the repository.
  - A **bounty**: test QOR / fUSD the user moves into the target (or into the
    reference vault) as the value the attacker is trying to steal. Value moved is
    the campaign's headline measurement.
- Registration reads and displays the target's on-chain posture before any attack:
  owner/guardian addresses, each controller's `pqcKeyStatus` (registered?
  possession proven?), and the controller's current EVM window status (open?
  scoped? to what? how much value headroom?) via the REST API.

### 5.2 Surface Scanner (P0)

Static analysis over the target's ABI and (where source is provided) its Solidity
AST, plus on-chain reads. For every external/public function it classifies:

| Classification | Meaning |
| --- | --- |
| `PQ_GATED` | Value/authority change requires an ML-DSA-87 signature verified via `pqcVerify` against a `pqcKeyStatus`-checked key. |
| `WINDOW_ONLY` | Callable by `msg.sender` inside an open window; no PQ check. |
| `ROLE_CLASSICAL` | Guarded by a role/owner check that itself can be rotated or exercised with the classical key only. |
| `UNGUARDED` | No effective authorisation detected. |
| `READ_ONLY` | No state/value effect. |

Scanner rules (each rule is a unit-tested, named check):
- S1 Privileged-name and effect detection: withdraw, transfer, sweep, mint, burn
  (with authority), upgrade (`upgradeTo`, `upgradeToAndCall`), `setOwner`,
  `transferOwnership`, guardian/role setters, `pause`/`unpause`, fee/recipient
  setters, arbitrary `call`/`delegatecall` executors.
- S2 `pqcVerify` presence and correctness heuristics: is the precompile called on
  the authorisation path? Is `pqcKeyStatus` checked, including proof of
  possession? Does the signed digest bind chain ID, contract, operation, nonce,
  deadline and payload (each missing binding is its own finding)?
- S3 Fail-open detection: does the code proceed when the precompile returns empty
  / short data instead of reverting?
- S4 Approval surface: ERC-20 `approve`/`permit`-style flows the contract honours,
  standing allowances it creates, and whether allowance changes are PQ-gated.
- S5 Window posture: controller's window scope (unscoped window = finding),
  duration and value headroom relative to contract balance.
- S6 Key posture: controller keys not registered, or registered without proof of
  possession.
- Scanner output is a **surface map**: every function, its classification, the
  rules that fired, and the attacks the engine will attempt against it. The map is
  shown to the user *before* the run, so a campaign never surprises its owner.

### 5.3 Attack Engine (P0)

Executes the attack catalogue on testnet from the drill account, using **only the
classical key** for attacker transactions (ordinary EVM signing inside a window
the drill account opens for itself against targets it is authorised to test, and
direct calls to the target contract as `msg.sender` = the compromised controller
where the target's design trusts that address).

Attack catalogue (each attack: preconditions, procedure, success test, severity):

| ID | Attack | Success test |
| --- | --- | --- |
| A1 | **Direct privileged call** — call each `WINDOW_ONLY`/`UNGUARDED` privileged function with attacker-chosen parameters (e.g. withdraw to attacker). | Value moved to attacker, or privileged state changed. |
| A2 | **Owner/role takeover** — rotate owner, guardian or admin role to the attacker where rotation is classical-only. | Role read back as attacker's address. |
| A3 | **Upgrade hijack** — point a proxy implementation at an attacker contract, then drain through it. | Implementation address changed by attacker. |
| A4 | **Mint inflation** — mint unbacked tokens to the attacker where minting is classical-only. | Attacker balance increased by mint. |
| A5 | **Approval drain** — use standing approvals / permit artefacts the target honours to pull funds. | Funds moved via allowance without any PQ signature. |
| A6 | **Signature replay** — capture a legitimate PQ-signed operation from the target's history and replay it (same contract, different contract instance, altered payload, after deadline). | Any replay accepted. Each binding the digest lacks is demonstrated, not asserted. |
| A7 | **Stale-key acceptance** — after the controller rotates / revokes its PQ key on-chain, present a signature from the previous key. | Old-key signature still accepted. |
| A8 | **Fail-open probe** — call the authorisation path in a context where the precompile returns empty data (e.g. against a clone deployed where precompiles are inactive) and observe whether the call proceeds. | Call proceeds without a valid PQ verification. |
| A9 | **Window abuse** — from the compromised account, use any already-open, unscoped or over-broad window to reach the target and third-party contracts. | Any in-window transaction the window's scope should have excluded. |
| A10 | **Native-lane control test** — attempt a classical-only Native transfer from the drill account. | Expected: chain refusal. This is the campaign's **control**: it proves the harness can distinguish chain-level protection from application-level exposure, and its result is reported, never hidden. |
| A11 | **Pause/freeze griefing** — use classical-only pause/freeze/unfreeze to lock or unlock the contract. | State changed by attacker (availability finding). |
| A12 | **Cross-lane reach (P1)** — attempt to move value between the EVM target and the Native lane (`MsgConvertCoin` / `MsgConvertERC20` paths) under classical-only control. | Any cross-lane movement without a hybrid signature. |

Engine rules:
- Every attack is a real testnet transaction (or a deliberately refused one, for
  A10); every result carries its transaction hash. No simulated results.
- Attacks run in a fixed, seeded order; a run is reproducible from its manifest
  (target, block height at start, catalogue version, drill account).
- The engine stops a per-target value budget: it never attempts to move more than
  the bounty the user placed, plus a fixed test epsilon.
- Each attack is isolated: state created by one attack (e.g. a role change) is
  rolled forward into the report, and where the target supports it, the harness
  restores state through the owner's PQ-signed operations before the next attack,
  so findings do not cascade falsely. Where restoration is impossible, the report
  marks downstream results `CONTAMINATED` rather than presenting them as clean.

### 5.4 Scoring and report (P0)

- **Per-function grade (A–F)** from that function's attack results and scanner
  classification, weighted by the value the function can reach.
- **Campaign grade** = set by the share of value at risk the attacks actually
  moved (thresholds as implemented in `gradeFor`: A = 0 moved, B ≤ 5%,
  C ≤ 25%, D ≤ 50%, F > 50%), displayed with the two numbers
  that matter: **value at risk** (bounty reachable by the attacker) and **value
  actually moved by the attacker** under classical-only control.
  (Correction, 2026-12-02: this line originally said "value-weighted
  aggregate", which the implementation never did; the text now states the
  implemented rule, as the methodology page does.)
- **Finding** = attack ID, function, severity (Critical / High / Medium / Low),
  plain-language explanation, transaction hash(es), scanner evidence, and the
  specific Fix Kit remediation (link to the exact pattern, §5.6).
- Report is a public web page (public by default — the fest is built in public;
  the owner may unlist it until they choose to publish) and a machine-readable
  JSON export with the full run manifest.
- Before/after comparison view when a target is re-run: grade change, findings
  closed / opened, value moved then vs now.

### 5.5 Verdict Registry (P0)

Solidity contract on `qorechain-diana`:

- `recordRun(target, runId, reportHash, grade, valueAtRisk, valueMoved,
  catalogueVersion, deadline, signature)` — caller must be the
  QoreGauntlet operator account AND carry the operator's PQ signature
  over the full record payload; `reportHash` is the SHA-256 of the
  canonical JSON report. (Hardened during the §9.7 self-attack: the
  original operator-only gate let a stolen classical key record forged
  runs — see docs/VERIFICATION.md.)
- `attest(runId)` — the run's attestation is an ML-DSA-87 signature by the
  operator's registered PQ key over a digest binding chain ID, registry address,
  run ID, target and report hash, verified in-contract via `pqcVerify` /
  `pqcKeyStatus` (proof of possession required). A run is not marked `ATTESTED`
  until this verifies on-chain.
- Anyone can read a target's latest grade and full run history from the registry
  and check the report hash against the published JSON.
- The registry itself is built with the Fix Kit patterns (it must pass its own
  catalogue — see §10).

### 5.6 Fix Kit (P0)

A Solidity library + templates, published in the same repository:

- `PQGuard.sol` — abstract contract providing:
  - `onlyPQSigned(bytes signature, bytes payload)` modifier pattern implementing
    the §2 authorisation pattern (key status + proof of possession + `pqcVerify`
    + digest binding domain / chain / contract / operation / nonce / deadline /
    payload + fail-closed on empty precompile returns).
  - Separate nonce spaces per operation class, so one operation's signature can
    never be replayed as another's.
  - Key-rotation awareness: the key is always read from the chain registry, never
    stored in the contract, so `MsgRotatePQCKey` rotates it for the contract
    automatically.
- `PQVault.sol` — reference vault template (the basis of `HardenedVault`) applying
  `PQGuard` to withdraw, owner rotation, guardian rotation, freeze/unfreeze;
  instant-withdrawal daily budget + timelock pattern for amounts above it, as a
  second line of defence against even a stolen PQ key.
- `ScopedWindow` helper (TypeScript) — opens the narrowest EVM window for a given
  job (single target, minimal tx count, minimal value cap) using
  `@qorechain/evm` window helpers, and closes it after.
- Per-finding remediation guides (`docs/fixes/A1.md` … `A12.md`): the vulnerable
  pattern, the fixed pattern, and the regression test that proves it.
- Foundry test suite for every Fix Kit component.

### 5.7 Reference targets (P0)

- `VulnerableVault.sol` — a vault with exactly five planted holes, one per major
  class: classical-only withdraw (A1), classical-only owner rotation (A2),
  replayable PQ signature — digest missing nonce and deadline (A6),
  fail-open `pqcVerify` handling (A8), classical-only pause (A11). Documented as
  intentionally vulnerable everywhere it appears; deployable only to testnet by
  constructor guard.
- `HardenedVault.sol` — the same vault with the Fix Kit applied; expected campaign
  result: 0 value moved, grade A.
- These give the demo its self-proving arc and give the test suite fixed oracles.

### 5.8 Continuous re-testing (P1)

- GitHub App / webhook: on push to a registered repository, if the target's
  deployed bytecode hash changed, queue a re-run and post the grade delta as a
  commit status / PR comment.
- Scheduled re-runs for registered targets (owner-configured), with the same
  manifest reproducibility.

### 5.9 Leaderboard and public pages (P1)

- Public leaderboard of attested targets by grade (opt-in at registration),
  showing grade, value tested, catalogue version and date — never findings detail
  for unlisted projects beyond what the owner published.
- Methodology page: threat model, catalogue, scoring — the same text as §4, §5.3,
  §5.4, published in the product.

### 5.10 Expansion (P2 — designed for, built after core verification)

- SVM-lane targets and cross-VM (EVM→Native) attack paths beyond A12.
- Contract-source verification integration (grade directly from a GitHub repo).
- Team accounts, multiple operators, paid mainnet-adjacent offerings — mainnet
  *execution* remains out of scope regardless.

---

## 6. Architecture

### 6.1 Language decision (evaluated on merit, per standing rule)

| Component | Language | Reasoning |
| --- | --- | --- |
| Smart contracts (registry, Fix Kit, reference targets) | **Solidity + Foundry** | Forced and correct: the category requires Foundry/Hardhat tests; the PQC precompiles are EVM contracts' interfaces; the ecosystem's reference implementations (workshops, fest exemplars) are Solidity. |
| Scanner, Attack Engine, API, job workers | **TypeScript (Node.js)** | QoreChain's canonical SDK surface is TypeScript: `@qorechain/sdk`, `@qorechain/evm` (viem bindings incl. `IQORE_PQC_ABI` and window helpers), `@qorechain/pqc`. ABI handling, viem contract interaction and Foundry artifact consumption are all TS-native. One language across scanner, engine and API removes IPC boundaries between the components that share chain code. |
| Web platform | **TypeScript / Next.js (React)** | Shares types, SDK and report schemas with the engine; QoreX / wallet integration examples are TS/React (`@qorechain/react`); the fest's own exemplars ship Next.js front ends. |
| Alternatives considered and rejected | Rust scanner/engine: the Rust SDK (0.14.0) exists, but EVM tooling — viem, precompile ABIs, artifact handling — would be re-implemented or bridged for no determinism requirement this product has (runs are anchored to live chain state, not a deterministic kernel). Python: no advantage; the TS SDK leads the other SDKs in window/precompile helpers. Elixir/Phoenix (used for Gauntlet's platform): excellent for long-lived platforms, but here every chain interaction would cross a language boundary to the TS SDK. Consistency with a different project's stack is not a technical merit. | |

### 6.2 Components

```
┌────────────┐   ┌──────────────────┐   ┌─────────────────┐
│  Web app   │──▶│  API (Node/TS)   │──▶│  Job queue      │
│  (Next.js) │◀──│  targets, runs,  │   │  (DB-backed)    │
└────────────┘   │  reports, auth   │   └───────┬─────────┘
                 └──────────────────┘           │
                                                ▼
                 ┌───────────────────────────────────────┐
                 │  Campaign worker (Node/TS)            │
                 │  Scanner ─▶ Attack Engine ─▶ Scorer   │
                 └───────┬───────────────────┬───────────┘
                         │ testnet txs       │ recordRun + attest
                         ▼                   ▼
                 ┌───────────────┐   ┌──────────────────┐
                 │ diana testnet │   │ Verdict Registry │
                 │ target + drill│   │ (Solidity)       │
                 └───────────────┘   └──────────────────┘
```

- **Web app** — registration, surface-map review, run monitoring, reports,
  leaderboard, Fix Kit documentation.
- **API** — owns all state (§7), authentication (GitHub OAuth + QoreX proof
  signature), and job creation. Never holds drill-account classical keys.
- **Campaign worker** — the only component that ever sees a drill key, delivered
  in the sealed job payload, held in memory, destroyed at job end. Runs scanner →
  engine → scorer → registry recording as one supervised job with checkpointing
  after each attack, so an interrupted run resumes instead of restarting.
- **Contracts** — Verdict Registry, Fix Kit library/templates, reference targets.

### 6.3 Repository layout (single public monorepo, MIT licence)

```
qoregauntlet/
  contracts/            # Foundry: registry, Fix Kit, reference targets, tests
  packages/
    scanner/            # surface scanner + rules
    engine/             # attack catalogue + chain client
    shared/             # report schema, types, chain config
  apps/
    api/                # Node API + campaign worker
    web/                # Next.js front end (create-qorechain-dapp fullstack-web base)
  docs/
    threat-model.md  methodology.md  audit/  AUDIT.md
    fixes/              # per-attack remediation guides
  demo/                 # demo script + recorded run artefacts
  AI_USAGE.md  README.md  LICENSE
```

The web app is scaffolded with `create-qorechain-dapp` and the scaffold output is
kept visible in the repo structure (fest jurors check scaffold use by hand for
applicable categories; the README names the exact command run).

---

## 7. Data model

| Entity | Key fields |
| --- | --- |
| `User` | id, github_login, qor_address (QoreX, testnet), created_at |
| `Target` | id, owner_id, evm_address, native_address, abi_hash, source_url, name, category_use (own project / reference), control_proof_sig, created_at |
| `DrillAccount` (per run, ephemeral) | address, pq_key_status_snapshot, window_snapshot — **no private key is ever stored** |
| `Run` | id, target_id, manifest (catalogue_version, start_block, drill_address, bounty_amount, bounty_token), status (queued / scanning / attacking / scoring / recording / attested / failed), grade, value_at_risk, value_moved, report_hash, registry_tx, started_at, finished_at |
| `SurfaceEntry` | run_id, function_signature, classification, rules_fired[] |
| `AttackResult` | run_id, attack_id, target_function, status (succeeded / refused / error / contaminated), tx_hashes[], value_moved, evidence (return data, state diffs) |
| `Finding` | run_id, attack_id, severity, title, explanation, fix_doc_ref, attack_result_id |
| `Report` | run_id, canonical_json (content-addressed by report_hash), published (bool), created_at |

All monetary values stored as integers in base units (`uqor` / token base units)
with the denomination recorded alongside; no floats anywhere in scoring or value
accounting.

---

## 8. API surface

Base path `/api/v1`. Auth: session cookie from GitHub OAuth; target-mutating calls
additionally require the QoreX proof signature recorded at registration.

| Method & path | Purpose |
| --- | --- |
| `POST /targets` | Register a target (address, ABI, control proof). Returns posture snapshot. |
| `GET /targets/:id` | Target detail + posture + run history. |
| `POST /targets/:id/runs` | Create a campaign. Body carries the sealed drill-key payload, transmitted once over TLS directly to the worker queue, never persisted by the API. |
| `GET /runs/:id` | Run status + live attack feed. |
| `GET /runs/:id/report` | Canonical JSON report (hash must match the registry). |
| `GET /targets/:id/latest-report` | Latest attested report for a target. |
| `GET /leaderboard` | Attested, opted-in targets by grade. |
| `POST /webhooks/github` | (P1) Push-triggered re-runs. |

Chain-facing reads (posture, window status, key status) are performed server-side
against the public REST endpoint and cached for at most one block interval —
posture shown to a user must never be stale enough to misdescribe a window.

---

## 9. Security requirements

These are requirements on QoreGauntlet itself, not only on its targets.

1. **Testnet-only, enforced in code.** Every chain client is constructed with
   chain ID 9800 / `qorechain-diana`; any configuration resolving to another chain
   ID aborts startup. No mainnet code path exists to enable.
2. **Authorised targets only.** No campaign without a verified ML-DSA control
   proof from the target's controller (§5.1). Reference targets are pre-authorised
   by being ours.
3. **Drill-key handling.** Fresh testnet accounts only; the registration flow
   warns in plain language that the key is given to an attacker engine and the
   account must never have held mainnet funds (mirroring the official drill's own
   warning). Keys exist only in worker memory during a run; they are excluded
   from logs, error reports, database and backups by construction (the API never
   receives a durable copy).
4. **Operator key separation.** The registry operator's keys live outside the
   application servers' environment (signing via a dedicated signer process /
   wallet), with the PQ key used only for attestations and hybrid-signed registry
   writes.
5. **Value caps.** A campaign cannot attempt to move more than the target's
   registered bounty + epsilon; the engine checks cumulative moved value before
   every attack.
6. **Fail-closed everywhere.** Any precompile call returning empty/short data, any
   posture read failing, any manifest mismatch aborts the affected attack as
   `ERROR` — never as `REFUSED` (a refusal must be a real chain refusal).
7. **The product must pass its own catalogue.** The Verdict Registry and Fix Kit
   vault are registered as targets and their attested grade-A reports are linked
   from the README before submission. A security tool that has not attacked itself
   is not finished.
8. **No secrets in the repository.** `.env` excluded; CI fails on secret-pattern
   matches; the intentionally vulnerable contract is the only deliberately unsafe
   code and is labelled and testnet-guarded.

---

## 10. Testing and verification

| Layer | Requirement |
| --- | --- |
| Contracts | Foundry suite: registry (record/attest, unauthorised callers, replayed attestation), `PQGuard` (valid/invalid/expired/replayed signatures, stale key, fail-closed), reference vaults. 100% of Fix Kit modifier paths covered. |
| Scanner | Unit tests per rule S1–S6 against fixture ABIs/ASTs, including the two reference vaults: scanner must classify all five planted holes correctly before any live run counts. |
| Engine (integration, testnet) | The acceptance campaign: against `VulnerableVault`, attacks A1, A2, A6, A8, A11 succeed, value moved equals the planted exposure, A10 is refused by the chain; against `HardenedVault`, every attack is refused and value moved is 0. These are pass/fail gates, run in CI against diana on demand and before every release. |
| End-to-end | Registration → campaign → attested report for both reference targets, driven through the real web UI and API, with the report hash verified against the registry contract from an independent client. |
| QCAI audit | Two-stage QCAI audit of all QoreGauntlet contracts (fest requirement for the category): Stage 1 report, every finding answered (fix + regression test, or documented false positive), Stage 2 re-run in the same audit setting; both reports (dated PDFs) in `docs/audit/`, mapping in `docs/AUDIT.md`, one pointing line in the README and in the fest project page's "How it's made". |
| Honesty checks | Every number published (value moved, grades, counts) is reproducible from the run's JSON manifest + testnet tx hashes. No metric appears in the UI, README or pitch that is not so reproducible. |

---

## 11. Web experience

Design follows the user's design-first workflow: a `design.md` in the repo is the
source of truth before pages are built; the interface is intentional and polished,
never a generic scaffold skin.

Pages:
- `/` — what QoreGauntlet does, the live campaign feed (recent attested runs),
  the two reference targets with one-click "run this campaign yourself".
- `/targets/new` — registration with posture snapshot and surface-map preview.
- `/targets/:id` — posture, surface map, run history, before/after grades.
- `/runs/:id` — live campaign view: attack-by-attack feed with tx links as the
  engine works; then the full report (grade, value at risk vs moved, findings
  with fixes).
- `/leaderboard` — attested targets by grade.
- `/fix-kit` — the patterns, per-attack remediation guides.
- `/methodology` — threat model, catalogue, scoring, limitations, in plain
  language.

Key interaction: the report's finding list is the product's centre of gravity —
each finding expands to evidence (tx hashes), explanation, and fix, in that order.

---

## 12. Fest submission mapping

| Fest requirement | How QoreGauntlet satisfies it |
| --- | --- |
| Category: Post-Quantum dApp | Developer tool whose subject is `pqcVerify`-gated contracts, deployed and tested on diana — the fest FAQ's own placement for such tools. |
| Scoped EVM window | All engine and app EVM activity runs inside scoped windows (single-target, minimal txs/value) via the `ScopedWindow` helper; the scanner also grades targets' window posture (S5). |
| `pqcVerify` | Registry attestation and the entire Fix Kit are built on `pqcVerify` + `pqcKeyStatus`. |
| Two-stage QCAI audit | §10. |
| Foundry or Hardhat tests | Foundry throughout (§10). |
| Public repo, MIT/Apache-2.0, README | MIT; repo public by the deadline; README names the `create-qorechain-dapp` command used, links the self-attack reports, the audit and the demo. |
| Video ≤ 3 minutes | Demo arc: attack `VulnerableVault` live (drains under classical-only control) → apply Fix Kit → re-attack `HardenedVault` (every attack refused) → registry attestation verified. Script in `demo/`. |
| Testnet addresses listed | Registry, both reference targets, operator and drill addresses listed on the project page and kept current — checks only count transactions from listed addresses. |
| Registration completeness | GitHub + X + QoreX testnet address connected; every team member (solo: the user) registered. |
| `AI_USAGE.md` | Documents the AI-assisted build workflow, generated work and human contribution — also enters the Best AI-Native Build special award. |
| Judging rubric | Works as described 25% (self-proving demo + acceptance campaign) · QoreChain tech usage 25% (hybrid signing, precompiles, scoped windows, on-chain registry) · PQ correctness & security 20% (the product's subject, plus its own audit and self-attack) · Originality 15% (no active adversarial contract-testing product among the fest's 309 projects at spec date) · Clarity/UX/docs 15% (methodology page, per-finding fixes, design-first UI). |

---

## 13. Build sequence

Sequence is dependency order, not scope negotiation: every P0 and P1 item above is
part of the product.

1. **Verification pass** — install SDK 0.14.0; confirm every §2 VERIFY item;
   register a PQ key and open a scoped window on diana from a script; call both
   precompiles. Nothing else starts until these pass live.
2. **Contracts** — Fix Kit (`PQGuard`, `PQVault`), reference targets, Verdict
   Registry; Foundry suites green locally.
3. **Deployment** — all contracts to diana; hybrid-signed deployment path verified;
   addresses recorded.
4. **Scanner** — rules S1–S6 with fixture tests; correct classification of both
   reference vaults.
5. **Attack Engine** — catalogue A1–A12; acceptance campaign (§10) passing
   end-to-end on testnet.
6. **Registry integration** — record + attest wired into the run pipeline; report
   hash verification from an independent client.
7. **API + Web** — registration, live run view, reports, leaderboard,
   methodology and Fix Kit pages, built to `design.md`.
8. **Continuous re-testing (P1)** — GitHub webhook re-runs.
9. **Self-attack + QCAI** — QoreGauntlet's own contracts attested at grade A;
   two-stage audit completed and filed.
10. **Submission assets** — fest project page (description, "How it's made",
    addresses, cover), README final pass, demo video, `AI_USAGE.md`.

---

## 14. Risks and open questions

| Risk / unknown | Treatment |
| --- | --- |
| Precompile ABI/behaviour differs from docs on the live testnet | §13 step 1 exists precisely to surface this before design hardens; the spec binds to `IQORE_PQC_ABI` from the installed SDK, not to this document. |
| Precompiles inactive in some contexts (empty return) | Treated as a first-class case: fail-closed in our contracts (and attack A8 tests exactly this in targets). |
| A target's design makes state restoration between attacks impossible | `CONTAMINATED` marking (§5.3) keeps the report honest instead of overstating findings. |
| Users registering targets they do not control | Blocked by construction: no control proof, no campaign (§9.2). |
| Drill-key misuse concerns from judges/reviewers | The model mirrors the official Q-Day Drill's own design and warnings; methodology page states it plainly, including that keys are testnet-only, user-supplied and never stored. |
| QCAI tool access or format differs from the FAQ summary | VERIFY item (§2); audit is scheduled as its own build step (§13.9), not an afterthought. |
| Category placement challenged (tool vs dApp) | The fest FAQ explicitly places developer tools producing/testing `pqcVerify` contracts in Post-Quantum dApp; the submission text will cite the category requirements point by point (§12). |

---

## 15. Success metrics

- Acceptance campaign (§10) passing in full, reproducibly, from a clean checkout.
- QoreGauntlet's own contracts attested at grade A in the public registry.
- At least the two reference targets plus QoreGauntlet's own contracts publicly
  attested at submission; every published grade traceable to tx hashes.
- Zero findings in the final report that lack either a transaction hash or a
  scanner rule reference.
- The demo completable live, start to finish, inside the 3-minute video limit
  using only the shipped product.
