import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import type { RunReport } from "@qoregauntlet/shared";

/**
 * Persistence (design.md §9): a JSON document store behind a repository
 * interface mirroring SPEC §7. Single-node local stage: zero native
 * dependencies, human-inspectable (verifiable evidence is the product's
 * ethos), atomic writes (temp file + rename), writes serialised through
 * one in-process queue. A SQLite/Postgres adapter can replace this class
 * without touching routes or the worker.
 *
 * A drill-account private key is never a field of any entity here
 * (SPEC §9.3) — there is nowhere in this schema to put one.
 */

export type TargetKind =
  | "reference-vulnerable"
  | "reference-hardened"
  | "self-registry"
  | "self-pqvault"
  | "evm";

export interface Target {
  id: string;
  name: string;
  kind: TargetKind;
  evmAddress?: string;
  nativeAddress?: string;
  abi?: unknown[];
  sourceUrl?: string;
  /** ML-DSA control proof recorded at registration; reference targets are
   *  pre-authorised by being ours and carry the literal "reference". */
  controlProofSig?: string;
  categoryUse: "reference" | "own project";
  leaderboardOptIn: boolean;
  createdAt: string;
}

export type RunStatus =
  | "queued" | "scanning" | "attacking" | "scoring" | "recording"
  | "attested" | "completed" | "failed";

/** On-chain attestation of a run in the VerdictRegistry (diana only).
 *  Every field is independently checkable on-chain / in the explorer. */
export interface RunAttestation {
  /** VerdictRegistry contract address. */
  registry: string;
  /** keccak256(reportHash) — the run's ID inside the registry. */
  registryRunId: string;
  /** recordRun transaction hash. */
  recordTx: string;
  /** attest transaction hash (the ML-DSA-87 attestation). */
  attestTx: string;
  /** Native (Cosmos) hash of the recordRun transaction — the form the
   *  block explorer prints at the top of its transaction page. The same
   *  transaction as recordTx, which is its EVM-lane hash. */
  recordTxNative?: string;
  /** Native (Cosmos) hash of the attest transaction. */
  attestTxNative?: string;
}

export interface Run {
  id: string;
  targetId: string;
  status: RunStatus;
  environment: "LOCAL_ANVIL" | "DIANA_TESTNET";
  grade?: number;
  gradeLetter?: "A" | "B" | "C" | "D" | "F";
  valueAtRiskWei?: string;
  valueMovedWei?: string;
  reportHash?: string;
  registryTx?: string;
  attestation?: RunAttestation;
  error?: string;
  createdAt: string;
  finishedAt?: string;
}

export interface StoredReport {
  runId: string;
  report: RunReport;
  reportHash: string;
  published: boolean;
  createdAt: string;
}

interface Db {
  targets: Target[];
  runs: Run[];
  reports: StoredReport[];
}

const emptyDb = (): Db => ({ targets: [], runs: [], reports: [] });

export class JsonStore {
  private db: Db;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(private file: string) {
    if (existsSync(file)) {
      this.db = { ...emptyDb(), ...(JSON.parse(readFileSync(file, "utf8")) as Db) };
    } else {
      this.db = emptyDb();
    }
  }

  private persist(): Promise<void> {
    this.writeQueue = this.writeQueue.then(() => {
      mkdirSync(dirname(this.file), { recursive: true });
      const tmp = `${this.file}.tmp`;
      writeFileSync(tmp, JSON.stringify(this.db, null, 2), "utf8");
      renameSync(tmp, this.file);
    });
    return this.writeQueue;
  }

  async createTarget(input: Omit<Target, "id" | "createdAt">): Promise<Target> {
    const target: Target = { ...input, id: randomUUID(), createdAt: new Date().toISOString() };
    this.db.targets.push(target);
    await this.persist();
    return target;
  }

  async updateTarget(id: string, patch: Partial<Target>): Promise<Target> {
    const target = this.getTarget(id);
    if (!target) throw new Error(`target ${id} not found`);
    Object.assign(target, patch);
    await this.persist();
    return target;
  }

  getTarget(id: string): Target | undefined {
    return this.db.targets.find((t) => t.id === id);
  }

  findTargetByKind(kind: TargetKind): Target | undefined {
    return this.db.targets.find((t) => t.kind === kind);
  }

  listTargets(): Target[] {
    return [...this.db.targets];
  }

  async createRun(targetId: string, environment: Run["environment"]): Promise<Run> {
    const run: Run = {
      id: randomUUID(),
      targetId,
      status: "queued",
      environment,
      createdAt: new Date().toISOString(),
    };
    this.db.runs.push(run);
    await this.persist();
    return run;
  }

  getRun(id: string): Run | undefined {
    return this.db.runs.find((r) => r.id === id);
  }

  listRuns(targetId?: string): Run[] {
    const runs = targetId ? this.db.runs.filter((r) => r.targetId === targetId) : [...this.db.runs];
    return runs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async updateRun(id: string, patch: Partial<Run>): Promise<Run> {
    const run = this.getRun(id);
    if (!run) throw new Error(`run ${id} not found`);
    Object.assign(run, patch);
    await this.persist();
    return run;
  }

  async saveReport(stored: StoredReport): Promise<void> {
    this.db.reports = this.db.reports.filter((r) => r.runId !== stored.runId);
    this.db.reports.push(stored);
    await this.persist();
  }

  getReport(runId: string): StoredReport | undefined {
    return this.db.reports.find((r) => r.runId === runId);
  }

  latestCompletedRun(targetId: string): Run | undefined {
    return this.listRuns(targetId).find((r) => r.status === "completed" || r.status === "attested");
  }

  /**
   * The run a headline surface (leaderboard, verdict board, target head)
   * should present: the latest ATTESTED run when the target has one —
   * an on-chain diana verdict outranks a later local rehearsal — else
   * the latest completed run. Full history stays available per target.
   */
  latestPublishedRun(targetId: string): Run | undefined {
    const runs = this.listRuns(targetId);
    return runs.find((r) => r.status === "attested") ?? runs.find((r) => r.status === "completed");
  }
}
