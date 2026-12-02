/**
 * Client for the QoreGauntlet API (SPEC §8). Server components call these
 * directly; the base URL is the API's own origin, never the browser's.
 */
export const API_BASE = process.env.QG_API_URL ?? "http://127.0.0.1:4020";

export interface Target {
  id: string;
  name: string;
  kind: "reference-vulnerable" | "reference-hardened" | "self-registry" | "self-pqvault" | "evm";
  evmAddress?: string;
  nativeAddress?: string;
  categoryUse: string;
  leaderboardOptIn: boolean;
  createdAt: string;
}

export interface RunAttestation {
  registry: string;
  registryRunId: string;
  recordTx: string;
  attestTx: string;
  /** Native (Cosmos) hashes of the same transactions — the form the
   *  block explorer prints at the top of its transaction page. */
  recordTxNative?: string;
  attestTxNative?: string;
}

export interface ApiCapabilities {
  campaigns: "enabled" | "read-only";
  reason?: string;
  targets: "enabled" | "read-only";
  targetsReason?: string;
}

export interface Run {
  id: string;
  targetId: string;
  status: string;
  environment: "LOCAL_ANVIL" | "DIANA_TESTNET";
  grade?: number;
  gradeLetter?: string;
  valueAtRiskWei?: string;
  valueMovedWei?: string;
  reportHash?: string;
  registryTx?: string;
  attestation?: RunAttestation;
  error?: string;
  createdAt: string;
  finishedAt?: string;
}

export interface LeaderboardEntry {
  targetId: string;
  targetName: string;
  kind: string;
  runId: string;
  grade: number;
  gradeLetter: string;
  valueAtRiskWei?: string;
  valueMovedWei?: string;
  environment: string;
  finishedAt?: string;
}

async function get<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE}${path}`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export const fetchTargets = async () => (await get<{ targets: Target[] }>("/api/v1/targets"))?.targets ?? [];
export const fetchTarget = async (id: string) => get<{ target: Target; runs: Run[] }>(`/api/v1/targets/${id}`);
export const fetchRuns = async () => (await get<{ runs: Run[] }>("/api/v1/runs"))?.runs ?? [];
export const fetchRun = async (id: string) => get<{ run: Run }>(`/api/v1/runs/${id}`);
export const fetchReport = async (id: string) =>
  get<{ run: Run; report: import("@qoregauntlet/shared").RunReport; reportHash: string }>(`/api/v1/runs/${id}/report`);
export const fetchLeaderboard = async () =>
  (await get<{ entries: LeaderboardEntry[] }>("/api/v1/leaderboard"))?.entries ?? [];
/** What this API deployment can honestly do — asked before any action
 *  is offered, so a hosted read-only deployment never starts a campaign
 *  it cannot persist. Null when the API cannot be reached at all. */
export const fetchCapabilities = async () => get<ApiCapabilities>("/api/v1/capabilities");
