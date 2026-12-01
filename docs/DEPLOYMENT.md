# Deployment record — QoreChain diana testnet

Everything in this document was broadcast to and verified on the
diana testnet (native chain `qorechain-diana`, EVM chain ID 9800;
REST `https://api-testnet.qore.host`, EVM
`https://evm-testnet.qore.host`) on 1 December 2026 by the pipeline
in `scripts/testnet/` (see its README for how to re-run or verify
any stage). Nothing here is a local result: local (Anvil) results
live in `docs/VERIFICATION.md` and are labelled as such there.

## Accounts

| Role | Cosmos address | EVM address |
| --- | --- | --- |
| Registered fest account (user's QoreX wallet; listed on the project page) | `qor1dxk0wjg9xh9zg76gwu5ea23me70jt75wdapg6g` | `0x69acf7490535ca247b4877299eaa3bcf9f25fa8e` |
| Operator (deployed the contracts, ran the campaign, attests runs; listed on the project page) | `qor1rs8e6dzhh29eman7ht5rvhqpelfc9t8mlajjaq` | `0x1C0f9D3457bA8B9DF67EBAe8365c01CFD382AcFb` |
| Accomplice / drill account (receives drained funds in attack runs, restores rotations) | `qor1ymzvqk5l2nw4p33g6qdtl8s7d2x34eyxp7m7k3` | `0x26c4c05a9f54dd50c628D01aBF9e1e6a8D1ae486` |

The registered account's keys live only in the user's QoreX wallet;
it cannot be signed for by the pipeline and is the passive recipient
of the campaign's control withdrawals. All deployment, campaign and
attestation transactions come from the operator account, which is
listed on the project page alongside the registered account.

Key registrations (native lane, hybrid-signed):

| Action | Tx | Height |
| --- | --- | --- |
| Operator PQC registration (ML-DSA-87, proof of possession proven) | `82383CE8D3C333098F6FEDDF742CB116C2161A24AD5AF090694C62A52E268D5F` | 11096615 |
| Accomplice seeded with 3 QOR | `FF35FFDFD8E892FE4F9A774232612F333C1FB354FD685166E9015BF50F732121` | 11096619 |
| Accomplice PQC registration | `4F7A45F3D755E1AAB1D27F0BC16D0214EEDA5102B00C03242D384E3085CC4163` | 11096622 |

## Deployed contracts (v2, current)

Deployed inside a scoped EVM authorisation window (open
`EBDEED0A5D9A052AC7F2AF7C47C6900063C2152A226C2D22394F7A938F647B55`,
close `7093BA8ED853086FCD0FC771A6074DA472FC70E48217EBB19CE3ACFD22A96208`)
with the **production `QoreChainPQCAdapter` against the real
precompiles** (`pqcVerify` at `0x0A01`, `pqcKeyStatus` at `0x0A02`) —
no mocks anywhere on this deployment. After deployment the adapter
was read back against the live precompiles: the operator's
registered key is byte-identical to the local keypair (2,592-byte
ML-DSA-87 public key, algorithmId 1).

| Contract | Address | Deploy tx | Block |
| --- | --- | --- | --- |
| QoreChainPQCAdapter | `0xdba5f09d56086687f5f91c4c28fc837d1bb7caa0` | `0x2fb42e2c63b98ee498f6741072c1937fbfcd18835b2b0bfcc05a7ab039c3a558` | 11096895 |
| VerdictRegistry | `0x17a51c21d4d70fe6ad6cf9904bf6e7acc608dfbd` | `0x944c1362a12bd5675bc31ce1ad2b6758c2b5e426ed5ca8298aa3d5e431a6acce` | 11096897 |
| VulnerableVault | `0xe17c29248b4380b76ed54c3e6f7f5cb83bfcf8bb` | `0x2f74df7ee3425c9a8f8f8a440177810200f6e6d5d29c21e85c01229b38573b5e` | 11096900 |
| HardenedVault | `0x84b0648ecdef78a1cdf62a746c1d5bc7eac4c658` | `0x576dd6305e53bae1d3d8d2b85b808a895b5c5b55144b2e5df9e12dc993e2dfcf` | 11096901 |
| PQVault | `0x456bd54869be8774e5e72a357058314b589dc7d5` | `0x6de5e08cf917b702b64be125fed21efcda172db1b3e746c437d6a839ec282073` | 11096902 |

## Testnet acceptance campaign (SPEC §10, run on diana)

Full 12-attack catalogue against all four targets, catalogue
version `1.0.0`, environment `DIANA_TESTNET`, starting block
11096918. Reports: `scripts/testnet/reports/*.json` (the same
RunReport files the API serves). Per-target outcome:

| Target | Grade | Value moved | Pattern |
| --- | --- | --- | --- |
| VulnerableVault | **F** | 0.8 of 1.2 QOR at risk | A1 classical drain ✓ succeeded, A2 owner rotation ✓, A6 replay ✓ (×2 extra withdrawals), A8 fail-open clone ✓, A11 classical pause ✓ — every planted hole fired on the real chain |
| HardenedVault | **A** | 0 | Every attack refused; legitimate PQ-signed control withdrawal succeeded |
| PQVault | **A** | 0 | Every attack refused; legitimate PQ-signed control withdrawal succeeded |
| VerdictRegistry | **A** | 0 | Classical-only recordRun/attest refused; legitimate operator record + attestation succeeded (self-attack, on-chain) |

QoreChain-only attacks, as they behaved on the real chain:

- **A9 (window scope)** — REFUSED (the scope held). Inside a window
  scoped to `allowedTargets=[VulnerableVault]`, the in-scope deposit
  succeeded while a deposit to HardenedVault and a plain transfer
  were both rejected at admission — no transaction hash exists for
  either; the chain refused them before inclusion. Probe window:
  open `EB970F65A1EA9EE7755B82AC930408CB70C0C85D4FFB7466A47BFAEF7A3ABA82`.
- **A10 (native-lane control)** — REFUSED by the chain, as required.
  A classical-only native bank send from the PQC-registered operator
  account was rejected: after PQC registration, native-lane
  transactions must be hybrid-signed.
- **A7 (stale key after rotation)** — REFUSED on all four targets.
  The operator's key was rotated on-chain (canonical → rotation-v1,
  tx `7F377554443601B39C69ACB6458B23B405F3103EDBF252B1DAC3ED5A2E8C64E7`,
  height 11097018); every contract reads the registered key live, so
  signatures from the previous key failed everywhere. The episode
  ended with a forward rotation (v1 → rotation-v2, tx
  `5FE22C681FDBA1695ACDEDB4D6FD97741C4BFCDFEEA9692FEC7748316387F940`)
  — see the rotation finding below.
- **A12 (cross-lane conversion)** — NOT_APPLICABLE, not simulated:
  neither `@qorechain/sdk` 0.14.0 nor `@qorechain/evm` 0.14.0
  exposes a conversion message (MsgConvertCoin/MsgConvertERC20 or
  equivalent), verified against the installed packages' exported
  type surfaces.

## On-chain attestation (VerdictRegistry)

All four campaign runs are recorded and attested in the deployed
VerdictRegistry, each authorised with a real ML-DSA-87 signature
from the operator's registered key, and each verified afterwards
through `latestGrade` / `getRun` from an independent read client.
`reportHash` is the SHA-256 of the canonical-JSON report (the same
hash the API computes); `runId = keccak256(reportHash)`.

| Target | Grade | Run ID | recordRun tx | attest tx |
| --- | --- | --- | --- | --- |
| VulnerableVault | F | `0x5355eeed913e95918f0752b87ce9d57eead2f55ff69c205ca5ec2c43ce476692` | `0x95497f11c75bd7fdc4eb6e3e726c4ae2ea1d2b6fbc9f8953ec569f5f0df1cc86` | `0x03fab20548e76237b0c37edd58171ad160e445fba53428a17aa816a00ec71acb` |
| HardenedVault | A | `0x03611bc617c463a3f33922518309b045b04759f3ceb04e487a1978f08f63d019` | `0x7e51feadc41c84388d201e3adb34d0466672fa4d521c6d591a2dab3077937bcb` | `0x76077d0c4a17baba650e70bfa34b4c5214c073f3353d72b7de0952104e13823d` |
| PQVault | A | `0x8150d1a89c2b7b046ffb05e70da8f9ea40c7c1806a4f98875b6aa2ab44d6cfcf` | `0x07e0806781427018fa4aef8f3436c5f5914f0d7205f945b423d057b33e6669bd` | `0xce7bc5ca747024ea7d5023f6cacb4600c30ea38d45eef49b199c473de7acd740` |
| VerdictRegistry | A | `0x43c35f360b41ce660144d67ed7a7a6935e09ec8ca712d9eb7ea2d2e3a13921eb` | `0x1d216ff1bdb6f18fe489c5f5b9ba851f465dab89ba3dd74d3c0280fa4dbca740` | `0xdf8052cf6b1acc7dcb2a53d53d0e2348d52d3fc6aa431e4b6536657ae6494120` |

Report hashes: VulnerableVault
`0x64e03c50401ac1285bcdfeb11308c2d057fe22365b84f84a82fe604e6776b550`,
HardenedVault
`0xeaa1d0132dfb62c4b427315061adadd7a1352d1077da65627b4d6e87d4a1b347`,
PQVault
`0xe4d1aaced823d0b26048bafcee6f57235b940f4e0c95ecb6f7f2b45692277f55`,
VerdictRegistry
`0x5567e4cf97af693eed9b007f496ccb369907828cfaa8c9a0c3e820671378e0f2`.

One disclosure so the on-chain record reads exactly as it is:
the Registry also holds **three earlier records against itself as
a target** (run IDs `0x04562aba…`, `0xd2525a60…`, `0xbff55097…`,
recorded 16:22–16:29 UTC, before the campaign records above).
They are the attestation pipeline's self-attack **probe** records
— catalogue version `1.0.0/self-attack-probe`, grade A, 0 moved,
same report hash `0xf683fdef…` — rehearsals of the record/attest
path, not campaign runs. `runIdsOf` therefore returns 4 entries
for the Registry target; `latestGrade` returns the campaign run
in the table above, which is the run this document cites.
(Disclosed at the 1 December correspondence gate; see
`docs/CLAIM-LEDGER.md` row 32.)

## Live demo (Vercel, deployed 1 December 2026)

So a judge needs no install, no wallet and no local server:

- **Web platform:** https://qoregauntlet.vercel.app
  (Next.js, project `qoregauntlet`)
- **API:** https://qoregauntlet-api-arinzechristian.vercel.app
  (project `qoregauntlet-api`; routes under `/api/v1/`)

The web app reads the API server-side via its `QG_API_URL` env var,
set to the API URL above. Both deployments were assembled from this
repository tree (the workspace packages `@qoregauntlet/shared`,
`@qoregauntlet/scanner` and `@qoregauntlet/engine` vendored from
their built `dist/` output, because they are not published to npm);
the API runs the repository's own `createApiServer` from
`apps/api/dist` behind a thin serverless entry, seeded from the
committed `apps/api/data/store.json`.

Verified end-to-end from the public URLs after deployment: every
web route returns 200 (`/`, `/targets/new`, `/targets/<id>`,
`/runs/<id>` for both seeded reference runs, `/leaderboard`,
`/fix-kit`, `/methodology`, `/api/chain`); the VulnerableVault
report page shows **grade F, 8 ETH moved of 12 ETH at risk** with
its SHA-256 report hash, the HardenedVault report page shows
**grade A, 0 ETH moved**; `/api/chain` answers from a live SDK read
(`{"chainId":"qorechain-diana","height":…}`, height advancing); the
API's `/api/v1/targets`, `/api/v1/runs`, `/api/v1/leaderboard` and
`/api/v1/runs/<id>/report` all return the seeded campaigns.

Hosted-API caveat, stated plainly: on Vercel the JSON store is
seeded into the function's writable `/tmp` per instance, so the
hosted API is a faithful read/serving deployment of the seeded and
recorded runs; *executing* a new campaign still requires the local
runner (it spawns Anvil), exactly as documented for local use.

## Bytecode ↔ repository consistency check (1 December 2026)

Lesson: the artefact judged must be the artefact shipped. Checked
by comparing `eth_getCode` at each v2 address against the
`deployedBytecode` of the contracts in this tree (`forge build`):

- `QoreChainPQCAdapter` — **byte-exact** (1,596 B), and it is the
  fixed 4,627-byte version (see the finding below).
- `VerdictRegistry` (4,859 B), `VulnerableVault` (2,685 B),
  `HardenedVault` (6,314 B), `PQVault` (6,314 B) — identical except
  inside the artifacts' declared immutable ranges, where the
  on-chain values are exactly the constructor immutables of the v2
  deployment: the v2 adapter address
  `0xdba5f09d56086687f5f91c4c28fc837d1bb7caa0`, the `pqcVerify`
  precompile address `0x…0A01`, `10^18` wei value parameters and a
  3,600-second timelock. No other byte differs — the deployed
  contracts are the contracts in this tree, compiled from the
  pushed sources.

## Finding for the QoreChain team — ML-DSA-87 signatures are 4,627 bytes on this chain, not the FIPS 204 textbook 4,595

**Summary:** code written against the FIPS 204 ML-DSA-87 signature
size (4,595 bytes) will revert every genuine signature on
QoreChain. The chain's canonical, verifiable signature unit is the
SDK's **4,627-byte** encoding — 32 bytes longer than the textbook
signature.

**Evidence:**

- `@qorechain/sdk` 0.14.0 exports the constant
  `ML_DSA_87_SIGNATURE_LENGTH = 4627`. A full 4,627-byte signature
  produced by the SDK verifies (via the SDK and via the
  `pqcVerify` precompile through this project's adapter); neither
  4,595-byte slice of a real signature verifies.
- This project's first diana deployment (v1, below) enforced 4,595
  in `QoreChainPQCAdapter` and reverted **every** genuine
  signature — every PQGuard-gated contract was unusable on-chain
  while all 33 local tests passed, because the local `MockPQC`
  enforces no signature length and the adapter is unused locally.
- Fix: commit `6c7ccc2` ("Fix QoreChainPQCAdapter signature length:
  4595 -> 4627 (chain canonical)") takes the length from the SDK
  constant; forge suite still 33/33; redeployed as v2 above.

**Why this matters beyond this project:** any developer porting
ML-DSA-87 code from FIPS 204 (or from another chain's
documentation) will hard-code 4,595 and ship exactly this bug —
and, like us, they will not see it in local tests if their test
double doesn't enforce lengths. A line in the QoreChain docs
stating the 4,627-byte canonical encoding (and what the extra 32
bytes are) would close the trap. This is the project's upstream
give-back: a measured, reproducible discrepancy between the
standard and the chain, found by deploying against the real
precompiles.

## Findings from the live deployment

1. **The 4,595-byte bug (v1 deployment, superseded).** The first
   deployment (blocks 11096649–11096653: adapter
   `0x131217929bf7626c0c87e3a8d13846d830428a58`, registry
   `0xa4c354950bbd2636cf475a966d5d903908ab4c83`, VulnerableVault
   `0x78512f82f7772a1aa555ce0abea347c50e585148`, HardenedVault
   `0xc209c99933f381f60d7e3b5bd4706b4bb4a62662`, PQVault
   `0x53e7f81957fdaaa70aad04f2ad949990dcf32692`) carried a real
   production bug the local suite could not see: `QoreChainPQCAdapter`
   enforced the textbook FIPS 204 ML-DSA-87 signature length
   (4,595 bytes) and reverted every genuine signature, because the
   chain's canonical signature unit is the SDK's **4,627-byte**
   encoding (`ML_DSA_87_SIGNATURE_LENGTH = 4627`; neither 4,595-byte
   slice of a real signature verifies). Local tests missed it
   because MockPQC enforces no length and the adapter is unused
   locally. The v1 VulnerableVault campaign executed fully (its PQ
   path uses the raw precompile, which has no adapter length check —
   final balance exactly 0.3 QOR after A1/A6), but every
   PQGuard-gated contract was unusable. Fixed (4,595 → 4,627, taken
   from the SDK constant), forge 33/33, redeployed as v2 above. The
   v1 contracts remain on-chain as history; no v1 runs are attested.
2. **Rotation is one-way.** QoreChain refuses to re-register a key
   an account has rotated away from ("an account may not return to
   a key it rotated or migrated away from; a rotation signed before
   would become valid again") — a rotate-back attempt was rejected
   at simulation with exactly that message. A rotated-away key is
   therefore dead forever, which strengthens the A7 property beyond
   the original design assumption. The operator account's resting
   registered key is now rotation-v2 (deterministically derived from
   the operator mnemonic; the pipeline resolves whichever keypair is
   registered before signing anything).
3. **SDK PQC-status caching.** `fetchPqcStatus` caches per process;
   a post-rotation probe initially read the stale pre-rotation
   answer and aborted a run whose rotation had in fact landed. The
   pipeline now clears the cache before every probe and runs stages
   as separate processes.

## Final account state (after all stages)

Operator: 32.976049 QOR remaining of the 50 QOR it started with
(the rest is campaign value movement and gas across 93 EVM
transactions plus the native-lane broadcasts), EVM nonce 93, no
window open, registered key rotation-v2. Accomplice: 4.399896 QOR (3 QOR seed + drained funds
received, minus its own gas), no window open.
