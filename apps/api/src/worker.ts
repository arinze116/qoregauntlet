import { spawn, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runLocalCampaign } from "@qoregauntlet/engine";
import type { RunReport } from "@qoregauntlet/shared";
import { reportHash } from "./hash.js";
import type { JsonStore, RunAttestation, Target, TargetKind } from "./store.js";

/**
 * Campaign worker (SPEC §6.2). The only component that would ever see a
 * drill key on diana; for local reference-target campaigns it needs no
 * user key at all — the engine's local runner uses the local Anvil
 * accounts. Run creation payloads carrying a sealed drill key have that
 * field discarded by the HTTP layer before a job is enqueued (SPEC §9.3).
 *
 * The runner is injectable so endpoint tests can exercise the HTTP and
 * persistence layers without spawning Anvil; the production runner is
 * `defaultLocalRunner`, which runs the engine's real local campaign.
 */

export type CampaignRunner = (target: Target) => Promise<RunReport>;

const DEFAULT_DIANA_DAILY_CAP = 6;

const here = dirname(fileURLToPath(import.meta.url));
/** apps/api/dist/worker.js -> repo root is three levels up. */
export const repoRoot = join(here, "..", "..", "..");

async function waitForAnvil(rpcUrl: string): Promise<void> {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(rpcUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
      });
      const json = (await res.json()) as { result?: string };
      if (json.result === "0x7a69") return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("anvil did not start");
}

let portCounter = 0;

/** Target kind -> engine target + scanner source files (repo-relative). */
const LOCAL_CAMPAIGNS = {
  "reference-vulnerable": { targetKind: "vulnerable", sources: ["contracts/src/targets/VulnerableVault.sol"] },
  // HardenedVault is an empty subclass: every privileged function lives in
  // PQVault and authorises through PQGuard. Scanning HardenedVault.sol
  // alone finds no function bodies and misclassifies the inherited PQ
  // gates as UNGUARDED (false Critical S1 findings) — the scan must cover
  // the full authorisation path, exactly as the scanner fixture does.
  "reference-hardened": {
    targetKind: "hardened",
    sources: ["contracts/src/targets/HardenedVault.sol", "contracts/src/fixkit/PQVault.sol", "contracts/src/fixkit/PQGuard.sol"],
  },
  // Self-attack targets (SPEC §9.7): QoreGauntlet's own contracts.
  "self-registry": {
    targetKind: "registry",
    sources: ["contracts/src/registry/VerdictRegistry.sol", "contracts/src/fixkit/PQGuard.sol"],
  },
  "self-pqvault": {
    targetKind: "pqvault",
    sources: ["contracts/src/fixkit/PQVault.sol", "contracts/src/fixkit/PQGuard.sol"],
  },
} as const;

export const defaultLocalRunner: CampaignRunner = async (target) => {
  const campaign = LOCAL_CAMPAIGNS[target.kind as keyof typeof LOCAL_CAMPAIGNS];
  if (!campaign) throw new Error(`no local campaign for target kind ${target.kind}`);
  const port = 18600 + (portCounter++ % 200) + Math.floor(Math.random() * 50);
  const rpcUrl = `http://127.0.0.1:${port}`;
  const anvilBin = join(homedir(), ".foundry", "bin", "anvil");
  let anvil: ChildProcess | undefined;
  try {
    anvil = spawn(anvilBin, ["--port", String(port), "--silent"], { stdio: "ignore" });
    await waitForAnvil(rpcUrl);
    const source = campaign.sources
      .map((rel) => readFileSync(join(repoRoot, rel), "utf8"))
      .join("\n");
    return await runLocalCampaign({
      rpcUrl,
      artifactsDir: join(repoRoot, "contracts", "out"),
      targetKind: campaign.targetKind,
      source,
    });
  } finally {
    anvil?.kill("SIGTERM");
  }
};

/** One target's outcome of a diana campaign cycle. */
export interface DianaResult {
  kind: TargetKind;
  report: RunReport;
  attestation: RunAttestation;
}

/**
 * Diana runner: executes a real campaign on qorechain-diana and returns
 * every target's attested result. The diana campaign is one coupled
 * execution (A9/A12 evidence spans all four deployed targets), so one
 * requested run produces fresh attested runs for all four — the worker
 * records each of them; none is discarded or simulated.
 */
export type DianaRunner = (target: Target) => Promise<DianaResult[]>;

const CAMPAIGN_KEY_BY_KIND: Partial<Record<TargetKind, string>> = {
  "reference-vulnerable": "vulnerable",
  "reference-hardened": "hardened",
  "self-pqvault": "pqvault",
  "self-registry": "registry",
};
const KIND_BY_CAMPAIGN_KEY: Record<string, TargetKind> = {
  vulnerable: "reference-vulnerable",
  hardened: "reference-hardened",
  pqvault: "self-pqvault",
  registry: "self-registry",
};

export const defaultDianaRunner: DianaRunner = async (target) => {
  const key = CAMPAIGN_KEY_BY_KIND[target.kind];
  if (!key) throw new Error(`no diana campaign for target kind ${target.kind}`);
  const script = join(repoRoot, "scripts", "testnet", "dist", "run-one.js");
  const output = await new Promise<string>((resolve, reject) => {
    const child = spawn(process.execPath, [script, key], { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("diana campaign timed out after 20 minutes"));
    }, 20 * 60 * 1000);
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(stdout);
      else reject(new Error(`diana pipeline failed (exit ${code}): ${stderr.slice(-400)}`));
    });
  });
  // The pipeline stages log to stdout; the payload is the last line
  // that parses as the results object.
  const lines = output.trim().split("\n").reverse();
  for (const line of lines) {
    try {
      const parsed = JSON.parse(line) as {
        results?: { key: string; report: RunReport; attestation: RunAttestation }[];
      };
      if (Array.isArray(parsed.results)) {
        return parsed.results.map((r) => {
          const kind = KIND_BY_CAMPAIGN_KEY[r.key];
          if (!kind) throw new Error(`diana pipeline returned unknown campaign key ${r.key}`);
          return { kind, report: r.report, attestation: r.attestation };
        });
      }
    } catch {
      /* not the payload line — keep scanning */
    }
  }
  throw new Error("diana pipeline produced no results payload");
};

export class CampaignWorker {
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private store: JsonStore,
    private runner: CampaignRunner = defaultLocalRunner,
    private dianaRunner: DianaRunner = defaultDianaRunner,
  ) {}

  enqueue(runId: string): void {
    this.queue = this.queue.then(() => this.execute(runId)).catch(() => undefined);
  }

  /** Resolves when every job enqueued so far has finished (seed/tests). */
  async drain(): Promise<void> {
    await this.queue;
  }

  private async execute(runId: string): Promise<void> {
    const run = this.store.getRun(runId);
    if (!run) return;
    try {
      const target = this.store.getTarget(run.targetId);
      if (!target) throw new Error("target not found");
      if (run.environment === "DIANA_TESTNET") {
        const configuredCap = Number(process.env.QG_DIANA_DAILY_CAP || DEFAULT_DIANA_DAILY_CAP);
        const cap = Number.isSafeInteger(configuredCap) && configuredCap >= 0 ? configuredCap : DEFAULT_DIANA_DAILY_CAP;
        const today = new Date().toISOString().slice(0, 10);
        const todaysRuns = this.store.listRuns().filter((previous) =>
          previous.id !== runId && previous.environment === "DIANA_TESTNET" && previous.createdAt.startsWith(today),
        );
        if (todaysRuns.length >= cap) throw new Error("daily diana campaign cap reached");
        if (target.kind === "evm") {
          // Honest block, never a simulated result: the pipeline attacks
          // contracts deployed as gauntlet targets; an arbitrary
          // registered address is not one until it is deployed through
          // the pipeline (Methodology: running against your own contract).
          throw new Error(
            "Own-contract diana campaigns require the contract to be deployed through the gauntlet pipeline. Registration and local reference campaigns are unaffected.",
          );
        }
        await this.store.updateRun(runId, { status: "attacking" });
        const results = await this.dianaRunner(target);
        const mine = results.find((r) => r.kind === target.kind);
        if (!mine) throw new Error(`diana campaign returned no result for target kind ${target.kind}`);
        const now = new Date().toISOString();
        const saveAttested = async (runIdToSave: string, result: DianaResult) => {
          const hash = reportHash(result.report);
          await this.store.saveReport({
            runId: runIdToSave,
            report: result.report,
            reportHash: hash,
            published: true,
            createdAt: now,
          });
          await this.store.updateRun(runIdToSave, {
            status: "attested",
            grade: result.report.grade,
            gradeLetter: result.report.gradeLetter,
            valueAtRiskWei: result.report.valueAtRiskWei,
            valueMovedWei: result.report.valueMovedWei,
            reportHash: hash,
            registryTx: result.attestation.recordTx,
            attestation: result.attestation,
            finishedAt: now,
          });
        };
        await saveAttested(runId, mine);
        // The same coupled execution really attacked the other three
        // deployed targets and attested their verdicts too — record
        // those runs on their targets rather than discarding them.
        for (const other of results) {
          if (other.kind === target.kind) continue;
          const otherTarget = this.store.findTargetByKind(other.kind);
          if (!otherTarget) continue;
          const sibling = await this.store.createRun(otherTarget.id, "DIANA_TESTNET");
          await saveAttested(sibling.id, other);
        }
        return;
      }
      if (target.kind === "evm") {
        throw new Error("Local campaigns are only available for reference and self targets, not registered EVM contracts.");
      }
      await this.store.updateRun(runId, { status: "attacking" });
      const report = await this.runner(target);
      const hash = reportHash(report);
      await this.store.saveReport({
        runId,
        report,
        reportHash: hash,
        published: true,
        createdAt: new Date().toISOString(),
      });
      await this.store.updateRun(runId, {
        status: "completed",
        grade: report.grade,
        gradeLetter: report.gradeLetter,
        valueAtRiskWei: report.valueAtRiskWei,
        valueMovedWei: report.valueMovedWei,
        reportHash: hash,
        finishedAt: new Date().toISOString(),
      });
    } catch (err) {
      await this.store.updateRun(runId, {
        status: "failed",
        error: err instanceof Error ? err.message : String(err),
        finishedAt: new Date().toISOString(),
      });
    }
  }
}
