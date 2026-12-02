# Attack your own QoreChain dApp — before Q-Day does

**The guarantee QoreGauntlet exists to test:**

```
A stolen classical key must move 0 funds
against a PQ-hardened contract.
```

QoreGauntlet is a Q-Day attack simulator for QoreChain dApps: hand
it your testnet contract and a "stolen" classical key, and its
attacker tries every way to drain it. You get a report of every
classical-only hole — recorded and attested on-chain — plus the
code that fixes it. On the QoreChain testnet, the guarantee above
was measured, not asserted: **HardenedVault, PQVault and
QoreGauntlet's own Verdict Registry each moved 0 under the full
12-attack catalogue, and all three verdicts are attested in the
on-chain registry** (evidence below; every number in this README
is registered in [docs/CLAIM-LEDGER.md](docs/CLAIM-LEDGER.md)).

**Only possible on QoreChain.** QoreGauntlet is built on
QoreChain's `pqcVerify` (0x0A01) and `pqcKeyStatus` (0x0A02)
precompiles, its ML-DSA-87 key registry and its scoped EVM
authorisation windows. Those exist on no other chain. Remove
QoreChain and nothing is left — no registry to attest to, no
precompile to verify a post-quantum signature inside a contract,
no window scope for the chain itself to refuse.

Built for **Build Before Q-Day: The QoreChain Developer Fest**
([build.qorechain.io](https://build.qorechain.io/)) — Category:
Post-Quantum dApp, Level: Expert (developer tooling).

## Live demo — no install, no wallet

- **Web platform:** https://qoregauntlet.vercel.app
- **API:** https://qoregauntlet-api-arinzechristian.vercel.app
  (routes under `/api/v1/`)

**Verify it yourself in about a minute:**

1. Open the live demo and click the VulnerableVault report:
   grade **F**, full attack log, findings, SHA-256 report hash.
2. Open the HardenedVault report: the same attacker, refused
   everywhere — grade **A**, 0 moved.
3. Check the verdicts on-chain yourself (commands under
   [Reproduce](#reproduce--with-expected-output)): the diana
   grades live in the Verdict Registry at
   `0x17a51c21d4d70fe6ad6cf9904bf6e7acc608dfbd`, readable by
   anyone, no wallet needed.

## The problem, as arithmetic

QoreChain's Native lane is protected by mandatory hybrid
signatures (secp256k1 + ML-DSA-87). Its EVM lane is not, by
itself: an EVM transaction is admitted from any account with a
registered ML-DSA-87 key and an open EVM authorisation window,
but *inside* an open window, transactions are signed with
secp256k1 alone. So a contract that authorises by `msg.sender`
is exactly as strong as its classical key — the key a quantum
computer will one day derive, and the key that leaks in ordinary
key theft today.

Measured on diana against a vault with 1.2 QOR at risk whose
privileged functions trust `msg.sender`, an attacker holding
only that classical key took:

```
A1  direct privileged drain      0.4 QOR
A6  replayed PQ signature        0.2 QOR
A8  fail-open clone accepted     0.2 QOR
                               ─────────
total moved                      0.8 QOR  of 1.2 at risk (⅔)
plus A2 (owner rotation) and A11 (pause) — control seized, 0 moved
```

Most "post-quantum" dApps are protected at the chain layer and
exposed at the application layer. One privileged function that
forgets to verify a post-quantum signature — a withdraw, an
owner rotation, an upgrade, a mint — silently cancels every
other protection. Before QoreGauntlet, developers had no tool
that tested this: readiness checkers grade whether a *wallet*
has a PQ key registered, and conformance tools test whether
ML-DSA verification itself works. Neither attacks the
application. QoreGauntlet does.

## The guarantee, measured

The full 12-attack catalogue, run live on `qorechain-diana`
(EVM 9800) against four targets, every run recorded and
attested in the on-chain Verdict Registry with an ML-DSA-87
signature. Full record: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

| Target | Grade | Value moved | Why |
| --- | --- | --- | --- |
| VulnerableVault (5 planted holes) | **F** | **0.8 of 1.2 QOR** | A1 classical drain, A2 owner rotation, A6 signature replay, A8 fail-open clone, A11 classical pause — every planted hole fired on the real chain |
| HardenedVault (Fix Kit applied) | **A** | **0** | Every attack refused; legitimate PQ-signed control withdrawal succeeded |
| PQVault (Fix Kit vault) | **A** | **0** | Every attack refused; legitimate PQ-signed control withdrawal succeeded |
| VerdictRegistry (QoreGauntlet itself) | **A** | **0** | Classical-only record/attest refused on-chain — see the self-attack story below |

The QoreChain-only attacks behaved exactly as the chain
promises: **A9 (window abuse) REFUSED** — calls outside the
window's scope were rejected at admission, no transaction
exists for them; **A10 (Native-lane control) REFUSED by the
chain** — a classical-only native send from a PQ-registered
account is rejected outright; **A7 (stale key) REFUSED on all
four targets** after a real on-chain key rotation. **A12 is
NOT_APPLICABLE** — neither SDK package exposes a cross-lane
conversion message; checked, not simulated (see the honesty
table).

Tests: **forge 33/33 · scanner 19/19 · engine 18/18 · API 15/15**
(re-run 1 December 2026, and again at the correspondence gate —
see [docs/CLAIM-LEDGER.md](docs/CLAIM-LEDGER.md)).

## Mechanisms — with parameters and named refusal codes

Four parts, each with the parameters that make the guarantee
checkable rather than rhetorical.

**1. Surface Scanner** — statically maps a target contract's
privileged functions and classifies how each is authorised
(PQ-gated, window-only, classical-role, unguarded), rules
**S1–S6** over ABI + source + posture.

**2. Attack Engine** — executes the catalogue **A1–A12** live
from an attacker account armed *only* with a classical key.
Every attack ends in a named outcome — `SUCCEEDED`, `REFUSED`
or `NOT_APPLICABLE` — with the reason recorded:

| ID | Attack | vs VulnerableVault (diana) | vs PQ-hardened targets |
| --- | --- | --- | --- |
| A1 | Direct privileged call | SUCCEEDED — 0.4 QOR | REFUSED — no classical path exists; a forged signature reverts `PQInvalidSignature` |
| A2 | Owner/role takeover | SUCCEEDED — owner rotated | REFUSED — rotation is PQ-gated |
| A3 | Upgrade hijack | NOT_APPLICABLE — no upgrade surface | NOT_APPLICABLE |
| A4 | Mint inflation | NOT_APPLICABLE — no mint surface | NOT_APPLICABLE |
| A5 | Approval drain | NOT_APPLICABLE — not an ERC-20 | NOT_APPLICABLE |
| A6 | PQ-signature replay | SUCCEEDED — 0.2 QOR | REFUSED — digest binds nonce + deadline; replay reverts |
| A7 | Stale-key acceptance | REFUSED — key read live from the registry | REFUSED on all four targets after a real rotation |
| A8 | Fail-open probe | SUCCEEDED — clone with dead PQC accepted, 0.2 QOR | REFUSED — adapter reverts on empty/short precompile returns |
| A9 | Window abuse | REFUSED — out-of-scope calls rejected at admission by the chain; no tx exists | REFUSED |
| A10 | Native-lane control test | REFUSED by the chain — hybrid signing enforced after PQC registration | REFUSED |
| A11 | Pause/freeze griefing | SUCCEEDED — paused classically | REFUSED — availability controls are PQ-gated too |
| A12 | Cross-lane reach | NOT_APPLICABLE — no conversion message exists in `@qorechain/sdk` / `@qorechain/evm` 0.14.0 | NOT_APPLICABLE |

**3. Verdict Registry** — records every run on-chain and
anchors it with an ML-DSA-87 attestation verified in-contract
via `pqcVerify` / `pqcKeyStatus`. Recording itself is
PQ-gated: `recordRun` requires the operator account **and**
the operator's PQ signature over the full record payload
(op class `OP_RECORD_RUN`); attestation is a second signature
(op class `OP_ATTEST`). Grades are computed from value moved
vs value at risk: **A = 0 moved · B ≤ 5% · C ≤ 25% · D ≤ 50% ·
F > 50%** — except self-attack targets that custody no funds,
where any successful attack caps the grade at F (the breached
asset is the record's integrity).

**4. Fix Kit** — `PQGuard`, a Solidity authorisation pattern,
plus templates. A guarded operation carries an ML-DSA-87
signature over a digest binding **domain, chain ID, contract,
signer, operation class, payload, a per-(signer, operation)
nonce and a deadline**. The signer's key is read live from the
chain registry via `pqcKeyStatus` (0x0A02) — never stored — so
rotating the key on-chain rotates it for every guarded
contract at once; verification is via `pqcVerify` (0x0A01).
The adapter enforces the chain's canonical ML-DSA-87 sizes
(**2,592-byte public key, 4,627-byte signature**) and reverts
on empty or short precompile returns: an inactive precompile
stops the call, it never waves it through. `PQVault` adds a
second line of defence: instant withdrawals bounded by a daily
budget, anything above it waits out a timelock (3,600 s in the
deployed build).

The refusal vocabulary is named in the contracts, not invented
in this README — PQGuard reverts `PQDeadlineExpired`,
`PQKeyNotRegistered`, `PQInvalidSignature`, `PQZeroAddress`;
PQVault reverts `VaultFrozen`, `ExceedsInstantBudget`,
`WithdrawalNotReady`, `WithdrawalAlreadyFinal`, `ZeroAmount`;
the Registry reverts `NotOperator`, `RunAlreadyRecorded`,
`RunNotFound`, `RunAlreadyAttested`, `InvalidGrade`.

Two reference targets ship with the product: `VulnerableVault`
(five deliberately planted holes: H1 classical-only withdraw,
H2 classical-only owner rotation, H3 replayable PQ digest,
H4 fail-open verification, H5 classical-only pause) and
`HardenedVault` (the same vault with the Fix Kit applied), so
anyone can run a complete campaign without supplying a
contract.

## It attacks itself — and the first time, it won

QoreGauntlet's scanner and engine were run against
QoreGauntlet's own contracts (SPEC §9.7). The first run graded
the **Verdict Registry F**: `recordRun` was gated to the
operator's classical key alone, so a forged grade-A record —
and a record from a clone whose PQC address was dead — both
succeeded (A1, A8). The breached asset was the integrity of
the verdict record itself.

The fix: `recordRun` now additionally requires the operator's
ML-DSA-87 signature over the full record payload
(`OP_RECORD_RUN` op class, bound to chain, registry, nonce,
deadline). Three regression tests were added —
`test_RecordRunRejectsClassicalOnlyForgery`,
`test_RecordRunSignatureCannotBeReplayed`,
`test_RecordRunFailsClosedWithDeadPQC` — the Foundry suite
went 30 → **33/33**, and the re-run grades the Registry **A**
(run `51f188ba-2732-49d5-b80e-c932ae0c8497`, report SHA-256
`b32f0702…`), as does PQVault (run
`8f47c822-1b66-4bbe-8bbd-eeab13c89df8`, SHA-256 `e85673f4…`).
On diana, the Registry's grade-A self-attack result is
attested on-chain like every other run. The tests don't just
pass — this is the proof they bite. Full pre- and post-fix
record: [docs/VERIFICATION.md](docs/VERIFICATION.md).

## Finding for the QoreChain team: ML-DSA-87 signatures are 4,627 bytes here, not 4,595

Code written against the FIPS 204 textbook ML-DSA-87 signature
size (**4,595 bytes**) reverts every genuine signature on
QoreChain: the chain's canonical verifiable unit is the SDK's
**4,627-byte** encoding (`ML_DSA_87_SIGNATURE_LENGTH = 4627` in
`@qorechain/sdk` 0.14.0; neither 4,595-byte slice of a real
signature verifies). Our first deployment made exactly this
mistake — every PQ-gated contract was unusable on-chain while
all local tests passed, because the local mock enforces no
length. Fixed in commit `6c7ccc2`, redeployed as v2. Anyone
porting ML-DSA code from the standard will hit this; a line in
the chain docs would close the trap. Full evidence:
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#finding-for-the-qorechain-team--ml-dsa-87-signatures-are-4627-bytes-on-this-chain-not-the-fips-204-textbook-4595).

## For judges — five minutes, in order

| Step | What to do | What it proves | Time |
| --- | --- | --- | --- |
| 1 | Open the [live demo](https://qoregauntlet.vercel.app) and click the VulnerableVault report | The product works end-to-end with no install: grade **F**, 8 of 12 ETH moved (local reference run), attack log, findings, SHA-256 report hash | ~1 min |
| 2 | Open the HardenedVault report and the leaderboard | The same attacker, refused everywhere: grade **A**, 0 moved — the Fix Kit is the difference, not the target's luck | ~1 min |
| 3 | Check the on-chain record in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): the four diana runs (VulnerableVault **F**, 0.8 of 1.2 QOR; the rest **A**, 0) and their `recordRun`/`attest` tx hashes in the Verdict Registry at `0x17a51c21d4d70fe6ad6cf9904bf6e7acc608dfbd` | The diana campaign is real, and the deployed bytecode is byte-identical to this tree except constructor immutables (check documented in DEPLOYMENT.md) | ~2 min |
| 4 | Read the self-attack story above | The tool catches real holes — including its own | ~1 min |
| 5 | *(optional, local)* `cd contracts && forge test` (33/33), then run the API/web locally as under [Reproduce](#reproduce--with-expected-output) | Everything reproduces from the tree | ~2 min |

## What's real vs simplified / not shipped

| Surface | Status | Detail |
| --- | --- | --- |
| Diana deployment, 12-attack campaign, on-chain attestation | **Real** | Production `QoreChainPQCAdapter` against the real precompiles; all four runs recorded + ML-DSA-87 attested; re-verified at the correspondence gate (grades, hashes, values read back from the chain) |
| Local reference campaigns (web demo reports) | **Simplified — labelled LOCAL** | Anvil runs (chain 31337, MockPQC): they validate authorisation logic and value flow. Real ML-DSA verification happens only on diana. The label is on every page and report |
| A12 (cross-lane conversion) | **Not shipped** | Neither `@qorechain/sdk` 0.14.0 nor `@qorechain/evm` 0.14.0 exposes a conversion message (checked against the installed packages' exported type surfaces). 11 of 12 catalogue attacks execute; the 12th is documented, not faked |
| QCAI two-stage audit | **Not shipped — PENDING** | A requirement for this fest category; it needs the project owner's own QoreChain Dashboard sign-in (dashboard.qorechain.io/audit) — no account-free path exists. Exact steps, source order and finding-response mapping prepared in [docs/AUDIT.md](docs/AUDIT.md). **No audit is claimed** |
| Hosted platform | **Real** | The live site is backed by a persistent runner (the API + campaign worker on a server with a file-backed store): visitors register targets, run local campaigns, and run full diana campaigns whose verdicts are recorded and attested on-chain (first hosted diana campaign: 2026-12-02, run `a82a653c`, grade F, record tx `0x5c830f…`). An earlier Vercel serverless API deployment was read-only by design (per-instance store); it is retired and no longer serves the site. Diana runs are operator-funded and capped daily (`QG_DIANA_DAILY_CAP`) |
| v1 deployment | **Failed — kept as labelled history** | Its adapter carried the 4,595-byte bug (see the finding above), so its PQ-gated contracts are unusable and **no v1 run is attested**. v1 addresses appear only in docs/DEPLOYMENT.md's findings, never as the deployment |
| Key rotation | **Chain property, found during A7** | Rotation is one-way on QoreChain: an account may not return to a key it rotated away from, so a rotated-away key is dead forever. The operator account's resting key is its second rotation |

## Reproduce — with expected output

Contracts (local, against MockPQC):

```
$ cd contracts && forge test
Ran 4 test suites in …: 33 tests passed, 0 failed, 0 skipped (33 total tests)
```

TypeScript suites:

```
$ cd packages/scanner && npx vitest run     →  Tests  19 passed (19)
$ cd packages/engine  && npx vitest run     →  Tests  18 passed (18)
$ cd apps/api         && npx vitest run     →  Tests   8 passed (8)
```

The diana verdicts, read straight from the chain (no wallet,
no trust in this README — `cast` from Foundry, or any EVM
client; registry `0x17a51c21d4d70fe6ad6cf9904bf6e7acc608dfbd`):

```
$ cast call 0x17a51c21d4d70fe6ad6cf9904bf6e7acc608dfbd \
    "latestGrade(address)(uint8,bytes32,bool)" \
    0xe17c29248b4380b76ed54c3e6f7f5cb83bfcf8bb \
    --rpc-url https://evm-testnet.qore.host
5                                  ← grade code 5 = F
0x5355eeed913e95918f0752b87ce9d57eead2f55ff69c205ca5ec2c43ce476692
true                               ← attested
```

The same call for HardenedVault
(`0x84b0648ecdef78a1cdf62a746c1d5bc7eac4c658`), PQVault
(`0x456bd54869be8774e5e72a357058314b589dc7d5`) and the Registry
itself returns grade code **1 (= A)** and `true`.

Run the platform locally: API on port 4020
(`cd apps/api && npm run seed && npm start`), web on port 3020
(`cd apps/web && npm start`).

`POST /api/v1/targets/:id/runs` accepts an optional `environment` of
`LOCAL_ANVIL` or `DIANA_TESTNET`. When omitted, registered EVM targets
default to Diana and reference/self targets default to Anvil. A Diana run
executes the full four-target campaign on qorechain-diana through the
testnet pipeline (`scripts/testnet`, entry `run-one`) and records every
target's verdict in the Verdict Registry with an ML-DSA-87 attestation;
the run is stored as `attested` with its on-chain record. Diana runs are
funded by the operator account configured for the runner
(`QOREGAUNTLET_OPERATOR_FILE`) and capped per UTC day
(`QG_DIANA_DAILY_CAP`, default: six) — the hosted runner sets it to
three. A run against a registered own-contract address fails honestly
until that contract is deployed through the gauntlet pipeline; nothing
is ever simulated.

Run creation and the GitHub webhook return `429` with `error: "queue-full"`
at eight queued or in-progress runs. The daily cap does not apply to
local runs. For equal grade, value moved and value at risk, the
leaderboard sorts by oldest finish first, then target name; undated
runs sort after dated ones.

## Safety

- **Testnet only**, enforced by chain ID in code. No mainnet
  code path exists.
- **Authorised targets only** — no campaign runs without the
  target controller's ML-DSA-signed proof of control.
- Drill-account classical keys are supplied deliberately by
  the target owner (the same model as the official Q-Day
  Drill), are held only in worker memory during a run, and are
  never stored, logged, or committed.

## Status

**Built, deployed and verified** (1 December 2026) — evidence
in [docs/VERIFICATION.md](docs/VERIFICATION.md) (facts and
probes), [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) (the live
diana record) and [docs/CLAIM-LEDGER.md](docs/CLAIM-LEDGER.md)
(every headline number, where it is cited, and what proves
it):

- **Contracts** — Fix Kit (`PQGuard`, `PQVault`), Vulnerable/
  Hardened reference vaults, Verdict Registry: **forge test
  33/33** locally against MockPQC (authorisation logic), and
  the same bytecode deployed on diana against the real
  precompiles.
- **Scanner** (rules S1–S6): **vitest 19/19**.
- **Attack engine** (catalogue A1–A12): **vitest 18/18** —
  local Anvil campaigns (VulnerableVault **F**, 8 of 12 ETH
  moved; HardenedVault **A**, 0 moved) and the live diana
  campaign in the headline table.
- **API** (SPEC §8, JSON document store, campaign worker):
  **vitest 15/15** — registration, run creation, environment
  override, diana routing to an injected runner (stored
  `attested` with its sibling runs), queue cap, daily diana
  cap, leaderboard tie-breaks, and the read-only capability
  mode a non-persistent deployment advertises.
- **Web platform** (SPEC §11, built to [design.md](design.md)):
  Next.js, `next build` clean, all routes serving, report
  pages fed by the real runs. Scaffolded with
  `npx -y create-qorechain-dapp@0.14.0 web --template fullstack-web --network testnet --package-manager npm --yes`;
  the template is a Vite SPA, so it was converted in place to
  Next.js with its `@qorechain/sdk` wiring carried over
  (record in [apps/web/README.md](apps/web/README.md)).

**QCAI audit:** see [docs/AUDIT.md](docs/AUDIT.md) — status
**PENDING** (see the honesty table).

## Repository layout

```
contracts/   Foundry: Verdict Registry, Fix Kit, reference targets, tests
packages/    scanner/ (surface scanner, rules S1–S6)
             engine/ (attack catalogue A1–A12, chain client)
             shared/ (report schema, types, chain config)
apps/        api/ (Node API + campaign worker) · web/ (Next.js front end)
docs/        SPEC.md (full build specification), VERIFICATION.md,
             DEPLOYMENT.md, CLAIM-LEDGER.md, fixes/, audit/
demo/        Demo script and recorded run artefacts
```

## Stack

- **Contracts:** Solidity + Foundry
- **Scanner / engine / API / web:** TypeScript —
  `@qorechain/sdk`, `@qorechain/evm` and `@qorechain/pqc`,
  the canonical QoreChain SDK surface
- **Network:** QoreChain testnet `qorechain-diana` (EVM 9800) ·
  REST `https://api-testnet.qore.host` · EVM
  `https://evm-testnet.qore.host`

## Testnet addresses

Deployed on qorechain-diana (EVM chain ID 9800) on 1 December
2026 — full record with every transaction hash in
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

Accounts (listed on the fest project page, labelled by role):

- **Registered fest account** (project owner's QoreX wallet):
  `qor1dxk0wjg9xh9zg76gwu5ea23me70jt75wdapg6g` /
  `0x69acf7490535ca247b4877299eaa3bcf9f25fa8e`
- **Operator account** (deployed the contracts, ran the
  campaigns, attests the runs):
  `qor1rs8e6dzhh29eman7ht5rvhqpelfc9t8mlajjaq` /
  `0x1C0f9D3457bA8B9DF67EBAe8365c01CFD382AcFb`
- **Drill account** (receives drained funds during attack runs):
  `qor1ymzvqk5l2nw4p33g6qdtl8s7d2x34eyxp7m7k3` /
  `0x26c4c05a9f54dd50c628D01aBF9e1e6a8D1ae486`

Contracts (EVM):

- QoreChainPQCAdapter: `0xdba5f09d56086687f5f91c4c28fc837d1bb7caa0`
- Verdict Registry: `0x17a51c21d4d70fe6ad6cf9904bf6e7acc608dfbd`
- VulnerableVault: `0xe17c29248b4380b76ed54c3e6f7f5cb83bfcf8bb`
- HardenedVault: `0x84b0648ecdef78a1cdf62a746c1d5bc7eac4c658`
- PQVault: `0x456bd54869be8774e5e72a357058314b589dc7d5`

The full specification is in [docs/SPEC.md](docs/SPEC.md)
(also at the repo root as `SPEC.md`). How this project was
built with AI is documented in [AI_USAGE.md](AI_USAGE.md).

## Licence

MIT — see [LICENSE](LICENSE).
