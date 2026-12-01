# Diana testnet pipeline

TypeScript pipeline that takes QoreGauntlet from a funded operator
account to a fully attested deployment on the QoreChain diana
testnet (native chain `qorechain-diana`, EVM chain ID 9800). Every
stage is idempotent or checkpoint-resumable; every broadcast is
verified against chain state before the next step proceeds.

## Accounts

| Role | Address | Signs? |
| --- | --- | --- |
| Registered fest account (user's QoreX) | `qor1dxk0wjg9xh9zg76gwu5ea23me70jt75wdapg6g` / `0x69acf7490535ca247b4877299eaa3bcf9f25fa8e` | No — keys live only in the user's wallet |
| Operator (deploys, runs campaigns, attests) | `qor1rs8e6dzhh29eman7ht5rvhqpelfc9t8mlajjaq` / `0x1C0f9D3457bA8B9DF67EBAe8365c01CFD382AcFb` | Yes — mnemonic in `~/workspace/.qoregauntlet-operator.json` (outside the repo, mode 600, read at runtime only) |
| Accomplice / drill (index 1 of the operator mnemonic) | `qor1ymzvqk5l2nw4p33g6qdtl8s7d2x34eyxp7m7k3` / `0x26c4c05a9f54dd50c628D01aBF9e1e6a8D1ae486` | Yes |

The operator account needs test QOR from the faucet
(dashboard.qorechain.io/faucet) before stage 01 can broadcast.

## Stages

```bash
# from the repo root
node_modules/.bin/tsc -p scripts/testnet/tsconfig.json   # compile
cd scripts/testnet
node dist/run-all.js        # everything, in order
# or individually:
node dist/status.js         # 00 read-only account status (broadcasts nothing)
node dist/register.js       # 01 register operator+accomplice PQC keys, seed accomplice
node dist/deploy.js         # 03 deploy the five contracts (production precompile adapter)
node dist/campaign.js       # 04 the 12-attack acceptance campaign, all four targets
node dist/attest.js         # 05 recordRun + attest the four reports in the VerdictRegistry
```

Stage state lives in `state.json` (gitignored): deployments,
windows, native tx hashes, campaign checkpoints (per-phase buckets,
so an interrupted campaign resumes where it stopped) and
attestation records. Campaign reports land in `reports/*.json` in
the shared RunReport format — the same files the API serves.

## Chain facts the pipeline is built around

- Unified accounts are **eth-native**: the on-chain account is the
  keccak 20-byte address. Native broadcasts use the SDK's
  `EthNativeSigner` (hybrid secp256k1 + ML-DSA-87) with the account
  number/sequence read over REST; gas is simulated over REST and
  the tx is broadcast through a plain Stargate transport.
- EVM transactions need an open **EVM authorisation window**
  (`MsgOpenEVMWindow`); inside a window, EVM txs are
  secp256k1-only — the exposure QoreGauntlet measures.
- The chain's canonical ML-DSA-87 signature is **4,627 bytes**
  (`@qorechain/sdk` `ML_DSA_87_SIGNATURE_LENGTH`), not the textbook
  FIPS 204 size of 4,595. The v1 adapter enforced 4,595 and reverted
  every real signature; the diana campaign caught it. See
  `docs/DEPLOYMENT.md` and `docs/VERIFICATION.md`.
- **Key rotation is one-way**: an account may never return to a key
  it rotated away from. The A7 stale-key episode therefore rotates
  canonical → rotation-v1 (attempts) → rotation-v2 (resting state).
  Both rotation keypairs are derived deterministically from the
  operator mnemonic and never stored. `lib.resolveRegisteredPqc`
  works out which keypair is currently registered; every
  hybrid-signed broadcast and contract authorisation uses it.
- `fetchPqcStatus` caches per process — `lib.probePqc` clears the
  cache before every probe so post-broadcast checks read fresh
  state. Stages run as separate processes for the same reason.
- A12 (cross-lane conversion) is reported NOT_APPLICABLE: neither
  SDK package exposes a conversion message. It is never simulated.
