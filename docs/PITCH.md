# QoreGauntlet — fest project page copy

Copy for the Build Before Q-Day project page. The diana deployment
landed on 1 December 2026: the "Testnet addresses" section below is
filled with the real deployed addresses, and the full record
(deployment txs, campaign, attestations, findings) is in
docs/DEPLOYMENT.md. Campaign figures quoted from local runs are
labelled local; diana figures are labelled testnet.

---

## Project name

**QoreGauntlet**

## Tagline

A Q-Day attack simulator for QoreChain dApps: hand it your testnet
contract and a "stolen" classical key — it tries every way to drain
it, and you get an on-chain-verified report of every classical-only
hole, plus the code that fixes it.

## Category / level

Post-Quantum dApp · Expert (developer tooling)

## Description (About)

**The guarantee: a stolen classical key must move 0 funds
against a PQ-hardened contract.** That is the claim QoreGauntlet
exists to test — and on diana it was measured, not asserted:
under the full 12-attack catalogue, HardenedVault, PQVault and
QoreGauntlet's own Verdict Registry each moved **0**, with all
three verdicts attested on-chain. Against the unhardened
reference vault, the same stolen key moved **0.8 of 1.2 QOR**
(A1 drain 0.4 + A6 replay 0.2 + A8 fail-open 0.2) and seized
owner rotation and pause besides. Every number on this page is
registered in the repository's `docs/CLAIM-LEDGER.md`.

**Only possible on QoreChain.** QoreGauntlet is built on
QoreChain's `pqcVerify` (0x0A01) and `pqcKeyStatus` (0x0A02)
precompiles, its ML-DSA-87 key registry and its scoped EVM
authorisation windows. Those exist on no other chain — remove
QoreChain and nothing is left: no registry to attest to, no
precompile to verify a post-quantum signature inside a contract,
no window scope for the chain itself to refuse.

**Live demo (no install, no wallet):**
https://qoregauntlet.vercel.app ·
API: https://qoregauntlet-api-arinzechristian.vercel.app

**Headline results — live diana campaign, attested on-chain:**
VulnerableVault **grade F** (0.8 of 1.2 QOR moved — A1/A2/A6/A8/A11
all succeeded); HardenedVault **grade A**, PQVault **grade A**,
VerdictRegistry **grade A** (0 moved). A9 (window abuse) refused by
window scope at admission; A10 (Native-lane control) refused by
the chain itself; A7 refused on all targets after a real key
rotation; A12 not applicable (no conversion message exists in the
SDK — documented, not simulated). Tests: forge 33/33, scanner
19/19, engine 18/18, API 8/8.

QoreChain's Native lane is protected by mandatory hybrid signatures
(secp256k1 + ML-DSA-87). Its EVM lane is not, by itself: an EVM
transaction is admitted from any account with a registered ML-DSA-87
key and an open EVM authorisation window, but *inside* an open
window, transactions are signed with secp256k1 alone. Any contract
that authorises by `msg.sender` therefore gives full control to
whoever holds the classical key — exactly the key a quantum computer
will one day derive, and exactly the key that leaks in ordinary
key-theft incidents today.

So most "post-quantum" dApps are protected at the chain layer and
exposed at the application layer. One privileged function that
forgets to verify a post-quantum signature — a withdraw, an owner
rotation, an upgrade, a mint — silently cancels every other
protection. Before QoreGauntlet, developers had no tool that tested
this: readiness checkers grade whether a *wallet* has a PQ key
registered, and conformance tools test whether ML-DSA verification
itself works. Neither attacks the application.

QoreGauntlet does. It has four parts:

1. **Surface Scanner** — statically maps a target contract's
   privileged functions and classifies how each is authorised
   (PQ-gated, window-only, classical-role, unguarded), with named
   rules S1–S6.
2. **Attack Engine** — a catalogue of 12 attacks (A1–A12) executed
   live from an attacker account armed *only* with a classical key:
   direct privileged calls, owner/upgrade takeover, mint inflation,
   approval drain, PQ-signature replay, stale-key acceptance,
   fail-open probes, window abuse, pause griefing, and a Native-lane
   control test.
3. **Verdict Registry** — an on-chain registry on diana: every run is
   recorded and then attested with an ML-DSA-87 signature verified
   in-contract via `pqcVerify` / `pqcKeyStatus`, producing a
   per-function grade (A–F) weighted by value at risk vs value
   actually moved.
4. **Fix Kit** — `PQGuard`, a Solidity pattern (chain-registry key
   lookup, `pqcVerify`, digest binding chain/contract/operation/
   nonce/deadline/payload, fail-closed) plus a reference vault and
   per-finding remediation guides, with a re-attack flow that proves
   the fix held.

Two reference targets ship with it — `VulnerableVault` (five planted
holes) and `HardenedVault` (the same vault with the Fix Kit applied)
— so anyone can run a complete campaign without supplying a contract.

And QoreGauntlet attacks itself. Its first self-attack caught a real
hole in its own Verdict Registry (recording was gated to the
operator's classical key alone — a forged run could be recorded,
grade F). The registry was fixed, regression tests added, and the
re-run grades it A. The full story, with the pre- and post-fix
results, is in the repository's docs/VERIFICATION.md.

**Measured results (live diana campaigns, 1 December 2026 —
full record in docs/DEPLOYMENT.md):** VulnerableVault — attacks
A1, A2, A6, A8, A11 succeeded, **0.8 of 1.2 QOR moved, grade F**.
HardenedVault — every attack refused, **0 moved, grade A**.
QoreGauntlet's own Verdict Registry and PQVault — **grade A, 0
moved** after the self-attack fix. All four runs are recorded and
attested on-chain in the Verdict Registry. (The same campaigns were
first run locally on Anvil — VulnerableVault 8 of 12 ETH, grade F —
and those local reports remain in the repository, labelled LOCAL.)

## How it's made

- **Contracts (Solidity, Foundry):** `PQGuard` authorisation base
  (digest binds domain, chain ID, contract, signer, operation class,
  per-operation nonce, deadline, payload; the PQ key is always read
  live from the chain registry via `pqcKeyStatus`, never stored, so
  key rotation takes effect immediately); `PQVault` reference vault
  (PQ-gated withdraw/rotations/freeze, daily instant budget +
  timelock queue); `VerdictRegistry` (operator account **and**
  operator PQ signature required to record; PQ-attested runs);
  `QoreChainPQCAdapter` forwarding to the real precompiles —
  `pqcVerify` at 0x…0A01, `pqcKeyStatus` at 0x…0A02 — enforcing
  ML-DSA-87 sizes and reverting on empty returns (fail-closed).
  Foundry suite: **33 tests, all passing**.
- **Scanner / engine / API / web (TypeScript):** rules S1–S6 over
  ABI + source + posture (vitest 19/19); the A1–A12 catalogue and
  campaign runner (vitest 18/18, including the self-attack
  campaigns); a SPEC §8 API with a campaign worker (vitest 8/8);
  a Next.js platform whose report pages serve the engine's real
  campaign output. Built on `@qorechain/sdk`, `@qorechain/evm` and
  `@qorechain/pqc` 0.14.0; the web app was scaffolded with
  `npx -y create-qorechain-dapp@0.14.0 web --template fullstack-web --network testnet --package-manager npm --yes`
  (the template is a Vite SPA, converted in place to Next.js with its
  SDK wiring carried over).
- **Scoped EVM windows:** all engine and app EVM activity is
  designed to run inside scoped windows (single target, minimal
  transactions and value) via the SDK window helpers; the scanner
  also grades targets' window posture (rule S5).
- **QCAI audit:** the two-stage QCAI audit for this category is
  **pending** — running it requires signing in to the QoreChain
  Dashboard (dashboard.qorechain.io/audit), and the exact steps, the
  PQC design explanation and the finding-response mapping are in
  `docs/AUDIT.md` in the repository. No audit is claimed until the
  reports exist in `docs/audit/`.
- **AI usage:** documented in `AI_USAGE.md` in the repository
  (Best AI-Native Build entry).

## Category requirements — how QoreGauntlet meets them

| Post-Quantum dApp requirement | QoreGauntlet |
| --- | --- |
| Scoped EVM window | Engine/app EVM activity runs inside scoped windows (single-target, minimal tx count and value cap) via `@qorechain/evm` window helpers; scanner rule S5 grades targets' window posture. |
| `pqcVerify` | The Verdict Registry's attestation and recording, and the entire Fix Kit, are built on `pqcVerify` + `pqcKeyStatus` against the signer's chain-registered key. |
| Two-stage QCAI audit | **Pending** (dashboard sign-in required) — steps and mapping prepared in `docs/AUDIT.md`; reports will be filed in `docs/audit/`. |
| Foundry or Hardhat tests | Foundry throughout: 33 tests passing, including per-hole exploit demonstrations and the self-attack regression tests. |
| Deployed and tested on diana | **Done** — all contracts deployed on diana with the production precompile adapter; the full 12-attack acceptance campaign ran on-chain (VulnerableVault grade F, 0.8 of 1.2 QOR moved; HardenedVault, PQVault and the VerdictRegistry itself grade A, 0 moved; A9 window scope held, A10 refused by the chain, A12 not applicable — no client path exists); all four runs recorded and attested in the on-chain VerdictRegistry. Full record: docs/DEPLOYMENT.md. |

## Limitations — stated, not buried

- **QCAI two-stage audit: pending.** A category requirement; it
  needs the project owner's own QoreChain Dashboard sign-in
  (dashboard.qorechain.io/audit) — no account-free path exists.
  Exact steps and finding-response mapping prepared in
  `docs/AUDIT.md`; no audit is claimed until the reports exist.
- **A12 (cross-lane conversion): NOT_APPLICABLE.** Neither
  `@qorechain/sdk` 0.14.0 nor `@qorechain/evm` 0.14.0 exposes a
  conversion message, so the attack has no client path and was
  not simulated. 11 of 12 catalogue attacks execute.
- **The v1 deployment remains on-chain as labelled history.** Its
  adapter enforced the FIPS 204 textbook ML-DSA-87 signature size
  (4,595 bytes) and reverted every genuine signature — the chain's
  canonical encoding is 4,627 bytes (SDK constant). Fixed in
  commit `6c7ccc2`, redeployed as v2; no v1 run is attested. This
  discrepancy is also the project's finding for the QoreChain
  team — full evidence in `docs/DEPLOYMENT.md`.
- **Local results are labelled LOCAL.** The web demo's reference
  campaigns are Anvil runs (MockPQC); real ML-DSA verification
  happens only on diana, where the headline results were produced.
- **The hosted API is a serving deployment** of the seeded and
  recorded runs; executing a new campaign requires the local
  runner.

## Testnet addresses

Deployed on qorechain-diana (EVM chain ID 9800), 1 December 2026.
Full record with every transaction hash: docs/DEPLOYMENT.md.

Accounts (both listed, labelled by role):

- Registered fest account (project owner's QoreX wallet):
  `qor1dxk0wjg9xh9zg76gwu5ea23me70jt75wdapg6g` /
  `0x69acf7490535ca247b4877299eaa3bcf9f25fa8e`
- Operator account (deployed the contracts, ran the campaigns and
  attests the runs):
  `qor1rs8e6dzhh29eman7ht5rvhqpelfc9t8mlajjaq` /
  `0x1C0f9D3457bA8B9DF67EBAe8365c01CFD382AcFb`
- Drill account (receives drained funds during attack runs):
  `qor1ymzvqk5l2nw4p33g6qdtl8s7d2x34eyxp7m7k3` /
  `0x26c4c05a9f54dd50c628D01aBF9e1e6a8D1ae486`

Contracts (EVM):

- QoreChainPQCAdapter: `0xdba5f09d56086687f5f91c4c28fc837d1bb7caa0`
- Verdict Registry: `0x17a51c21d4d70fe6ad6cf9904bf6e7acc608dfbd`
- VulnerableVault (reference target):
  `0xe17c29248b4380b76ed54c3e6f7f5cb83bfcf8bb`
- HardenedVault (reference target):
  `0x84b0648ecdef78a1cdf62a746c1d5bc7eac4c658`
- PQVault (Fix Kit vault): `0x456bd54869be8774e5e72a357058314b589dc7d5`

On-chain campaign verdicts (recorded + attested in the Registry):
VulnerableVault **grade F** (0.8 of 1.2 QOR moved), HardenedVault
**grade A**, PQVault **grade A**, VerdictRegistry **grade A** (all
0 moved).

## Links

- **Live demo:** https://qoregauntlet.vercel.app
- **Live API:** https://qoregauntlet-api-arinzechristian.vercel.app
- Repository: https://github.com/arinze116/qoregauntlet
- Full specification: `docs/SPEC.md` in the repository
- Verification log (every claim, with its evidence):
  `docs/VERIFICATION.md`
- Demo script: `demo/DEMO-SCRIPT.md`
