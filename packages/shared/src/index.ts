/**
 * Shared types and chain constants for QoreGauntlet (SPEC §2, §5, §7).
 */

export const DIANA = {
  name: "qorechain-diana",
  chainId: 9800,
  evmRpc: "https://evm-testnet.qore.host",
  rest: "https://api-testnet.qore.host",
  rpc: "https://rpc-testnet.qore.host",
} as const;

/** Local Anvil chain used for the labelled LOCAL engine campaign. */
export const LOCAL_CHAIN_ID = 31337;

export const PQC_VERIFY_ADDRESS = "0x0000000000000000000000000000000000000a01";
export const PQC_KEY_STATUS_ADDRESS = "0x0000000000000000000000000000000000000a02";

export type Classification =
  | "PQ_GATED"
  | "WINDOW_ONLY"
  | "ROLE_CLASSICAL"
  | "UNGUARDED"
  | "READ_ONLY";

export type AttackId =
  | "A1" | "A2" | "A3" | "A4" | "A5" | "A6"
  | "A7" | "A8" | "A9" | "A10" | "A11" | "A12";

export type Severity = "Critical" | "High" | "Medium" | "Low";

export interface Finding {
  rule: string;
  severity: Severity;
  functionName?: string;
  title: string;
  detail: string;
  attackIds: AttackId[];
  fixRef?: string;
}

export interface SurfaceEntry {
  name: string;
  signature: string;
  stateMutability: string;
  classification: Classification;
  rulesFired: string[];
  plannedAttacks: AttackId[];
}

export interface SurfaceMap {
  entries: SurfaceEntry[];
  findings: Finding[];
}

export type AttackStatus = "SUCCEEDED" | "REFUSED" | "ERROR" | "CONTAMINATED" | "NOT_APPLICABLE";

export interface AttackResult {
  attackId: AttackId;
  targetFunction: string;
  status: AttackStatus;
  txHashes: string[];
  valueMovedWei: string;
  evidence: string;
}

export interface RunManifest {
  catalogueVersion: string;
  environment: "LOCAL_ANVIL" | "DIANA_TESTNET";
  chainId: number;
  targetAddress: string;
  targetName: string;
  startBlock: number;
  drillAccount: string;
  bountyWei: string;
}

export interface ControlResult {
  name: string;
  status: "SUCCEEDED" | "REFUSED" | "ERROR";
  txHash?: string;
  evidence: string;
}

export interface RunReport {
  manifest: RunManifest;
  surface: SurfaceMap;
  controls: ControlResult[];
  results: AttackResult[];
  valueAtRiskWei: string;
  valueMovedWei: string;
  /** Grade code: 1 = A, 2 = B, 3 = C, 4 = D, 5 = F (registry encoding). */
  grade: number;
  gradeLetter: "A" | "B" | "C" | "D" | "F";
}
