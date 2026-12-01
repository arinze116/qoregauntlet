# QoreGauntlet — fest project page copy

Copy for the Build Before Q-Day project page. Everything below the
"Testnet addresses" heading marked PLACEHOLDER is filled in after the
diana deployment lands; nothing in this draft invents an address, a
transaction, or a testnet result. Campaign figures quoted are from
the verified local runs in docs/VERIFICATION.md and are labelled
local there and here.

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

**Measured results so far (local Anvil campaigns, labelled LOCAL —
live diana campaigns follow deployment):** VulnerableVault — attacks
A1, A2, A6, A8, A11 succeeded, **8 of 12 ETH moved, grade F**.
HardenedVault — every attack refused, **0 moved, grade A**.
QoreGauntlet's own Verdict Registry and PQVault — **grade A, 0
moved** after the self-attack fix.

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
| Deployed and tested on diana | **Pending deployment** — contracts, deployment path and campaign runner are built and verified locally; live deployment and the testnet acceptance campaign follow the fest-registered funded testnet account (see addresses section below). |

## Testnet addresses

> **PLACEHOLDER — TO BE FILLED AFTER THE DIANA DEPLOYMENT.**
> No QoreGauntlet contract has been deployed to qorechain-diana yet,
> so there are no testnet addresses to list. This section is where
> the following will be published the moment deployment lands, and
> the project page's "Testnet addresses" field will list the same
> addresses (fest checks only count transactions from listed
> addresses):
>
> - Verdict Registry (EVM): `0x… — PENDING DEPLOYMENT`
> - VulnerableVault (reference target): `0x… — PENDING DEPLOYMENT`
> - HardenedVault (reference target): `0x… — PENDING DEPLOYMENT`
> - Operator account (qor1… / 0x…): `— PENDING`
> - Drill account used for campaigns (qor1… / 0x…): `— PENDING`

## Links

- Repository: https://github.com/arinze116/qoregauntlet
- Full specification: `docs/SPEC.md` in the repository
- Verification log (every claim, with its evidence):
  `docs/VERIFICATION.md`
- Demo script: `demo/DEMO-SCRIPT.md`
