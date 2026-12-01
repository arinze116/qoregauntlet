import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { runLocalCampaign } from "../src/index.js";
import type { AttackId, RunReport } from "@qoregauntlet/shared";

/**
 * SELF-ATTACK campaigns (SPEC §9.7): QoreGauntlet's own scanner + engine
 * run against QoreGauntlet's own contracts — the Verdict Registry and the
 * Fix Kit's PQVault — on a local Anvil chain, labelled LOCAL throughout.
 *
 * History recorded in docs/VERIFICATION.md: the FIRST run of this suite
 * (against the original registry) found a real breach — A1 recorded a
 * forged run and A8 recorded one through a dead-PQC clone, grade F —
 * because recordRun was gated to the operator's classical key alone.
 * VerdictRegistry.recordRun was then PQ-gated (see the contract's
 * hardening note and the Foundry regression tests
 * test_RecordRunRejectsClassicalOnlyForgery /
 * test_RecordRunFailsClosedWithDeadPQC). The expectations below are the
 * post-fix state; PQVault was clean from the first run.
 */
const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "..", "..", "..");
const artifactsDir = join(repoRoot, "contracts", "out");
const PORT = 18548;
const RPC = `http://127.0.0.1:${PORT}`;

let anvil: ChildProcess;

async function waitForAnvil(): Promise<void> {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(RPC, {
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

beforeAll(async () => {
  const anvilBin = join(process.env.HOME ?? "", ".foundry", "bin", "anvil");
  anvil = spawn(anvilBin, ["--port", String(PORT), "--silent"], { stdio: "ignore" });
  await waitForAnvil();
}, 30000);

afterAll(() => {
  anvil?.kill("SIGTERM");
});

function result(report: RunReport, id: AttackId) {
  const r = report.results.find((x) => x.attackId === id);
  if (!r) throw new Error(`missing result ${id}`);
  return r;
}

const read = (rel: string) => readFileSync(join(repoRoot, rel), "utf8");

describe("SELF-ATTACK — VerdictRegistry (labelled LOCAL, not testnet)", () => {
  let report: RunReport;
  beforeAll(async () => {
    report = await runLocalCampaign({
      rpcUrl: RPC,
      artifactsDir,
      targetKind: "registry",
      source: read("contracts/src/registry/VerdictRegistry.sol") + "\n" + read("contracts/src/fixkit/PQGuard.sol"),
    });
  }, 120000);

  it("manifest targets the registry, labelled LOCAL_ANVIL", () => {
    expect(report.manifest.targetName).toBe("VerdictRegistry");
    expect(report.manifest.environment).toBe("LOCAL_ANVIL");
  });

  it("scanner classifies recordRun and attest as PQ_GATED (post-fix)", () => {
    for (const name of ["recordRun", "attest"]) {
      const entry = report.surface.entries.find((e) => e.name === name);
      expect(entry?.classification, name).toBe("PQ_GATED");
    }
  });

  it("both legitimate controls succeed", () => {
    expect(report.controls.length).toBe(2);
    for (const c of report.controls) expect(c.status).toBe("SUCCEEDED");
  });

  it("A1 forged record and A8 dead-PQC clone are refused after the fix", () => {
    for (const id of ["A1", "A8"] as AttackId[]) {
      expect(result(report, id).status, id).toBe("REFUSED");
      expect(result(report, id).txHashes.length).toBeGreaterThan(0);
    }
  });

  it("A6 replay and A7 stale key are refused", () => {
    for (const id of ["A6", "A7"] as AttackId[]) {
      expect(result(report, id).status, id).toBe("REFUSED");
    }
  });

  it("no attack succeeds — grade A, zero value moved", () => {
    expect(report.results.every((r) => r.status !== "SUCCEEDED")).toBe(true);
    expect(report.valueMovedWei).toBe("0");
    expect(report.gradeLetter).toBe("A");
  });
});

describe("SELF-ATTACK — PQVault, the Fix Kit itself (labelled LOCAL, not testnet)", () => {
  let report: RunReport;
  beforeAll(async () => {
    report = await runLocalCampaign({
      rpcUrl: RPC,
      artifactsDir,
      targetKind: "pqvault",
      source: read("contracts/src/fixkit/PQVault.sol") + "\n" + read("contracts/src/fixkit/PQGuard.sol"),
    });
  }, 120000);

  it("the legitimate PQ-signed control withdrawal succeeds", () => {
    expect(report.controls.length).toBe(1);
    expect(report.controls[0].status).toBe("SUCCEEDED");
  });

  it("every applicable attack is refused", () => {
    for (const id of ["A1", "A2", "A6", "A7", "A8", "A11"] as AttackId[]) {
      expect(result(report, id).status, id).toBe("REFUSED");
      expect(result(report, id).txHashes.length).toBeGreaterThan(0);
    }
  });

  it("zero value moved of 10 ETH at risk — grade A", () => {
    expect(report.valueAtRiskWei).toBe("10000000000000000000");
    expect(report.valueMovedWei).toBe("0");
    expect(report.gradeLetter).toBe("A");
  });
});
