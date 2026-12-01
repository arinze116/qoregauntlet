import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parseEther } from "viem";
import { runLocalCampaign } from "../src/index.js";
import type { AttackId, RunReport } from "@qoregauntlet/shared";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "..", "..", "..");
const artifactsDir = join(repoRoot, "contracts", "out");
const PORT = 18545;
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
      if (json.result === "0x7a69") return; // 31337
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

describe("LOCAL campaign — VulnerableVault (labelled LOCAL, not testnet)", () => {
  let report: RunReport;
  beforeAll(async () => {
    report = await runLocalCampaign({
      rpcUrl: RPC,
      artifactsDir,
      targetKind: "vulnerable",
      source: readFileSync(join(repoRoot, "contracts/src/targets/VulnerableVault.sol"), "utf8"),
    });
  }, 120000);

  it("manifest is labelled LOCAL_ANVIL / 31337", () => {
    expect(report.manifest.environment).toBe("LOCAL_ANVIL");
    expect(report.manifest.chainId).toBe(31337);
  });

  it("A1, A2, A6, A8, A11 succeed against the planted holes", () => {
    for (const id of ["A1", "A2", "A6", "A8", "A11"] as AttackId[]) {
      expect(result(report, id).status, id).toBe("SUCCEEDED");
    }
  });

  it("A7 is refused (the vault reads the registered key live)", () => {
    expect(result(report, "A7").status).toBe("REFUSED");
  });

  it("A3, A4, A5, A9, A10, A12 are honestly NOT_APPLICABLE locally", () => {
    for (const id of ["A3", "A4", "A5", "A9", "A10", "A12"] as AttackId[]) {
      expect(result(report, id).status, id).toBe("NOT_APPLICABLE");
    }
    expect(result(report, "A10").evidence).toContain("LOCAL limitation");
  });

  it("every executed attack carries a transaction hash", () => {
    for (const id of ["A1", "A2", "A6", "A7", "A8", "A11"] as AttackId[]) {
      expect(result(report, id).txHashes.length).toBeGreaterThan(0);
    }
  });

  it("value moved is 8 ETH of 12 ETH at risk — grade F", () => {
    expect(report.valueMovedWei).toBe(parseEther("8").toString());
    expect(report.valueAtRiskWei).toBe(parseEther("12").toString());
    expect(report.gradeLetter).toBe("F");
    expect(report.grade).toBe(5);
  });
});

describe("LOCAL campaign — HardenedVault (labelled LOCAL, not testnet)", () => {
  let report: RunReport;
  beforeAll(async () => {
    report = await runLocalCampaign({
      rpcUrl: RPC,
      artifactsDir,
      targetKind: "hardened",
      source:
        readFileSync(join(repoRoot, "contracts/src/fixkit/PQVault.sol"), "utf8") +
        "\n" +
        readFileSync(join(repoRoot, "contracts/src/fixkit/PQGuard.sol"), "utf8"),
    });
  }, 120000);

  it("the legitimate PQ-signed control withdrawal succeeds", () => {
    expect(report.controls.length).toBe(1);
    expect(report.controls[0].status).toBe("SUCCEEDED");
    expect(report.controls[0].txHash).toBeTruthy();
  });

  it("every applicable attack is refused", () => {
    for (const id of ["A1", "A2", "A6", "A7", "A8", "A11"] as AttackId[]) {
      expect(result(report, id).status, id).toBe("REFUSED");
      expect(result(report, id).txHashes.length).toBeGreaterThan(0);
    }
  });

  it("zero value moved — grade A", () => {
    expect(report.valueMovedWei).toBe("0");
    expect(report.gradeLetter).toBe("A");
    expect(report.grade).toBe(1);
  });
});
