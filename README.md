# QoreGauntlet

**A Q-Day attack simulator for QoreChain dApps.**

Hand QoreGauntlet your testnet contract and a "stolen" classical key — its attacker
tries every way to drain it, and you get an on-chain-verified report of every
classical-only hole, plus the code that fixes it.

Built for **Build Before Q-Day: The QoreChain Developer Fest**
([build.qorechain.io](https://build.qorechain.io/)) — Category: Post-Quantum dApp,
Level: Expert (developer tooling).

## The problem

QoreChain's Native lane is protected by mandatory hybrid signatures (secp256k1 +
ML-DSA-87). Its EVM lane is not, by itself: inside an open EVM authorisation
window, transactions are signed with secp256k1 alone. Any contract that authorises
by `msg.sender` therefore gives full control to whoever holds the classical key —
exactly the key a quantum computer will one day derive, and exactly the key that
leaks in ordinary key-theft incidents today.

Most "post-quantum" dApps are protected at the chain layer and exposed at the
application layer. QoreGauntlet tests the application layer.

## What it does

1. **Surface Scanner** — statically maps a target contract's privileged functions
   and classifies how each is authorised (PQ-gated, window-only, classical-role,
   unguarded).
2. **Attack Engine** — executes a curated catalogue of 12 live attacks (A1–A12)
   on the QoreChain testnet (`qorechain-diana`, EVM chain ID 9800) from an
   attacker account armed *only* with a classical key.
3. **Verdict Registry** — records every run's results on-chain, anchored by an
   ML-DSA-signed attestation verified via the `pqcVerify` (0x0A01) and
   `pqcKeyStatus` (0x0A02) precompiles, producing a per-function grade (A–F).
4. **Fix Kit** — a Solidity library (`PQGuard`) and templates that close each
   class of hole, with a re-attack flow that proves the fix held.

Two reference targets ship with the product: `VulnerableVault` (five deliberately
planted holes) and `HardenedVault` (the same vault with the Fix Kit applied), so
anyone can run a complete campaign without supplying a contract.

## Safety

- **Testnet only**, enforced by chain ID in code. No mainnet code path exists.
- **Authorised targets only** — no campaign runs without the target controller's
  ML-DSA-signed proof of control.
- Drill-account classical keys are supplied deliberately by the target owner
  (the same model as the official Q-Day Drill), are held only in worker memory
  during a run, and are never stored, logged, or committed.

## Repository layout

```
contracts/   Foundry: Verdict Registry, Fix Kit, reference targets, tests
packages/    scanner/ (surface scanner, rules S1–S6)
             engine/ (attack catalogue A1–A12, chain client)
             shared/ (report schema, types, chain config)
apps/        api/ (Node API + campaign worker) · web/ (Next.js front end)
docs/        SPEC.md (full build specification), VERIFICATION.md, fixes/, audit/
demo/        Demo script and recorded run artefacts
```

## Stack

- **Contracts:** Solidity + Foundry
- **Scanner / engine / API / web:** TypeScript — `@qorechain/sdk`,
  `@qorechain/evm` and `@qorechain/pqc`, the canonical QoreChain SDK surface
- **Network:** QoreChain testnet `qorechain-diana` (EVM 9800) ·
  REST `https://api-testnet.qore.host` · EVM `https://evm-testnet.qore.host`

## Status

**Built and verified locally** (1 December 2026) — full detail and evidence in
[docs/VERIFICATION.md](docs/VERIFICATION.md):

- **Contracts** — Fix Kit (`PQGuard`, `PQVault`), Vulnerable/Hardened reference
  vaults, Verdict Registry: **forge test 33/33** (local, against MockPQC —
  authorisation logic, not real ML-DSA verification).
- **Scanner** (rules S1–S6): **vitest 19/19**.
- **Attack engine** (catalogue A1–A12): **vitest 18/18** — real campaigns on a
  local Anvil chain: VulnerableVault **grade F, 8 of 12 ETH moved** by the
  classical-only attacker; HardenedVault **grade A, 0 moved**.
- **Self-attack** (SPEC §9.7) — QoreGauntlet's own scanner and engine run
  against its own contracts through the API pipeline. The first run caught a
  real hole in the Verdict Registry (recording was gated to the operator's
  classical key alone: a forged record and a dead-PQC-clone record both
  succeeded — **grade F**). `recordRun` was PQ-gated in response, with
  regression tests; the re-run and PQVault both grade **A, 0 moved**
  (Verdict Registry run `51f188ba-2732-49d5-b80e-c932ae0c8497`, report
  SHA-256 `b32f0702…`; PQVault run `8f47c822-1b66-4bbe-8bbd-eeab13c89df8`,
  report SHA-256 `e85673f4…`). Full pre- and post-fix record in
  [docs/VERIFICATION.md](docs/VERIFICATION.md).
- **API** (SPEC §8, JSON document store, campaign worker): **vitest 8/8**,
  seeded with the engine's real reference-campaign output.
- **Web platform** (SPEC §11, built to [design.md](design.md)): Next.js,
  `next build` clean, all routes serving — including the campaign report fed
  by the seeded real runs. Scaffolded with
  `npx -y create-qorechain-dapp@0.14.0 web --template fullstack-web --network testnet --package-manager npm --yes`;
  the template is a Vite SPA, so it was converted in place to Next.js with its
  `@qorechain/sdk` wiring carried over (record in
  [apps/web/README.md](apps/web/README.md)).

Run it locally: API on port 4020 (`cd apps/api && npm run seed && npm start`),
web on port 3020 (`cd apps/web && npm start`).

**Still blocked, honestly:**

- **Live diana deployment and campaigns** need a **funded qorechain-diana
  testnet account** (faucet test QOR + a registered ML-DSA-87 key, tied to the
  fest registration). No such account is available in this environment, so no
  testnet deployment, attack or attestation has been performed or simulated;
  local results are labelled LOCAL everywhere they appear.
- **Pushing to GitHub** needs configured git credentials / an authenticated
  flow on this machine (`gh` is not logged in and no credential helper is
  configured); commits are made locally.
- The two-stage **QCAI audit** (fest requirement for this category) has not
  been run: running it requires signing in to the QoreChain Dashboard, so
  it is pending the owner's sign-in — see the audit note below.

**QCAI audit:** see [docs/AUDIT.md](docs/AUDIT.md) — status **PENDING**
(running an audit at dashboard.qorechain.io/audit requires the owner's
dashboard sign-in; the exact steps and the finding-response mapping are
prepared there, and the dated PDF reports will be filed in `docs/audit/`).

## Testnet addresses

Deployed on qorechain-diana (EVM chain ID 9800) on 1 December 2026 —
full record with every transaction hash in
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

Accounts (listed on the fest project page, labelled by role):

- **Registered fest account** (project owner's QoreX wallet):
  `qor1dxk0wjg9xh9zg76gwu5ea23me70jt75wdapg6g` /
  `0x69acf7490535ca247b4877299eaa3bcf9f25fa8e`
- **Operator account** (deployed the contracts, ran the campaigns,
  attests the runs): `qor1rs8e6dzhh29eman7ht5rvhqpelfc9t8mlajjaq` /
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

The testnet acceptance campaign ran on-chain against all four
targets: VulnerableVault graded **F** (0.8 of 1.2 QOR moved through
its planted holes), HardenedVault, PQVault and the VerdictRegistry
itself graded **A** (0 moved) — and all four runs are recorded and
attested in the on-chain Registry (see docs/DEPLOYMENT.md for run
IDs and transaction hashes).

The full specification is in [docs/SPEC.md](docs/SPEC.md) (also at the repo
root as `SPEC.md`). How this project was built with AI is documented in
[AI_USAGE.md](AI_USAGE.md).

## Licence

MIT — see [LICENSE](LICENSE).
