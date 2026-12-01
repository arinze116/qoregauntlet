/**
 * QoreGauntlet diana-testnet deployment pipeline — configuration.
 *
 * All endpoints and chain facts are the verified values from SPEC §2 /
 * docs/VERIFICATION.md (chain ID 9800, `qorechain-diana`). Amounts are
 * testnet QOR, which has no real value.
 */
import { parseEther } from "viem";

export const REST = "https://api-testnet.qore.host";
export const RPC = "https://rpc-testnet.qore.host";
export const EVM_RPC = "https://evm-testnet.qore.host";
export const CHAIN_ID_NATIVE = "qorechain-diana";
export const CHAIN_ID_EVM = 9800;

/** Fest-registered account (user's QoreX). We canNOT sign for it; it is a
 *  passive recipient / listed address only. */
export const REGISTERED = {
  cosmos: "qor1dxk0wjg9xh9zg76gwu5ea23me70jt75wdapg6g",
  evm: "0x69acf7490535ca247b4877299eaa3bcf9f25fa8e",
} as const;

/** Operator account (pipeline signer, mnemonic in the operator file). */
export const OPERATOR_EXPECTED = {
  cosmos: "qor1rs8e6dzhh29eman7ht5rvhqpelfc9t8mlajjaq",
  evm: "0x1C0f9D3457bA8B9DF67EBAe8365c01CFD382AcFb",
} as const;

export const OPERATOR_FILE =
  process.env.QOREGAUNTLET_OPERATOR_FILE ??
  "/home/hatch/workspace/.qoregauntlet-operator.json";

/** PQC precompile addresses (VERIFICATION.md, from @qorechain/evm 0.14.0). */
export const PQC_VERIFY_PRECOMPILE = "0x0000000000000000000000000000000000000a01" as const;
export const PQC_KEY_STATUS_PRECOMPILE = "0x0000000000000000000000000000000000000a02" as const;
export const DEAD_ADDRESS = "0x000000000000000000000000000000000000dead" as const;

/** 1 QOR = 10^6 uqor (native) = 10^18 wei (EVM lane, same balance). */
export const UQOR_PER_QOR = 1_000_000n;

/** Native funding: operator -> accomplice (drill) account seed amount. */
export const ACCOMPLICE_SEED_UQOR = 3_000_000n; // 3 QOR

/** Campaign value placement (EVM wei). Mirrors the local campaign's shape
 *  at testnet scale: VulnerableVault 1.0 in the vault + 0.2 in the A8
 *  clone; HardenedVault / PQVault 1.0 each. */
export const AMOUNTS = {
  vulnerableDeposit: parseEther("1"),
  vulnerableA1: parseEther("0.4"),
  vulnerableA6Legit: parseEther("0.1"),
  vulnerableCloneDeposit: parseEther("0.2"),
  hardenedDeposit: parseEther("1"),
  pqvaultDeposit: parseEther("1"),
  controlWithdraw: parseEther("0.25"),
  vaultDailyBudget: parseEther("1"),
  vaultTimelockDelay: 3600n,
} as const;

export const VULNERABLE_VALUE_AT_RISK =
  AMOUNTS.vulnerableDeposit + AMOUNTS.vulnerableCloneDeposit; // 1.2 QOR

/**
 * Window sizing. Chain bounds (SPEC §2): blocks 1–17,280, txs 1–1,000,
 * maxValue caps the cumulative (value + max fee) of admitted txs, in uqor.
 * Fees are estimated at the live gas price with generous per-tx gas
 * allowances (PQ-verifying calls carry a 4,627-byte signature — the
 * chain's canonical ML-DSA-87 encoding; see docs/VERIFICATION.md).
 */
export const WINDOWS = {
  /** Deployment: contract creation is refused in target-scoped windows,
   *  so this one is target-unscoped but small in txs and value. */
  deployment: { blocks: 17_280, maxTxs: 40, maxValueUqor: 5_000_000n },
  /** Campaign: every campaign EVM tx (incl. A8 clone deployments). */
  campaign: { blocks: 17_280, maxTxs: 300, maxValueUqor: 20_000_000n },
  /** A9 scope probe: target-scoped to the VulnerableVault only. */
  scopedProbe: { blocks: 17_280, maxTxs: 5, maxValueUqor: 1_000_000n },
  /** Opened while the operator's key is rotated (A7 phase). */
  rotation: { blocks: 17_280, maxTxs: 20, maxValueUqor: 2_000_000n },
  /** Accomplice (drill) account: A2 restore + its own sends. */
  accomplice: { blocks: 17_280, maxTxs: 20, maxValueUqor: 2_000_000n },
  /** Attestation: recordRun + attest for the four campaign reports. */
  attestation: { blocks: 17_280, maxTxs: 20, maxValueUqor: 2_000_000n },
} as const;

/** Minimum operator balance the orchestrator demands before broadcasting. */
export const MIN_OPERATOR_BALANCE_UQOR = 5_000_000n; // 5 QOR
