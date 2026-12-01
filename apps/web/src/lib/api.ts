/**
 * Client for the QoreGauntlet API (SPEC §8). Server components call these
 * directly; the base URL is the API's own origin, never the browser's.
 */
export const API_BASE = process.env.QG_API_URL ?? "http://127.0.0.1:4020";

export interface Target {
  id: string;
  name: string;
  kind: "reference-vulnerable" | "reference-hardened" | "evm";
  evmAddress?: string;
  nativeAddress?: string;
  categoryUse: string;
  leaderboardOptIn: boolean;
  createdAt: string;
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
