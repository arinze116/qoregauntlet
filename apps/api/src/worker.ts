import { spawn, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runLocalCampaign } from "@qoregauntlet/engine";
import type { RunReport } from "@qoregauntlet/shared";
import { reportHash } from "./hash.js";
import type { JsonStore, Target } from "./store.js";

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

export class CampaignWorker {
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private store: JsonStore,
    private runner: CampaignRunner = defaultLocalRunner,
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
    const target = this.store.getTarget(run.targetId);
    if (!target) {
      await this.store.updateRun(runId, { status: "failed", error: "target not found", finishedAt: new Date().toISOString() });
      return;
    }
    if (target.kind === "evm") {
      // Honest block, never a simulated result (docs/VERIFICATION.md):
      // live diana execution needs a funded testnet account, which is not
      // available to this deployment.
      await this.store.updateRun(runId, {
        status: "failed",
        error:
          "Live diana execution is blocked: it requires a funded qorechain-diana testnet account (faucet test QOR + registered ML-DSA-87 key), which is not available in this environment. Local campaigns are available for the reference targets.",
        finishedAt: new Date().toISOString(),
      });
      return;
    }
    try {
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
