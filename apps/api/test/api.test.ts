import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "node:http";
import type { RunReport } from "@qoregauntlet/shared";
import { JsonStore } from "../src/store.js";
import { CampaignWorker, type CampaignRunner } from "../src/worker.js";
import { createApiServer } from "../src/server.js";
import { reportHash } from "../src/hash.js";

/**
 * Endpoint tests. The campaign runner is a test double returning a fixed
 * LOCAL_ANVIL-labelled report — these tests verify HTTP behaviour,
 * validation, persistence and the drill-key discard rule, NOT engine
 * behaviour (the engine has its own suite, and the seed path runs the
 * real runner). The double's numbers are never presented anywhere as a
 * real campaign result.
 */
const fakeReport: RunReport = {
  manifest: {
    catalogueVersion: "1.0.0",
    environment: "LOCAL_ANVIL",
    chainId: 31337,
    targetAddress: "0x0000000000000000000000000000000000000001",
    targetName: "VulnerableVault",
    startBlock: 1,
    drillAccount: "0x0000000000000000000000000000000000000002",
    bountyWei: "12000000000000000000",
  },
  surface: { entries: [], findings: [] },
  controls: [],
  results: [],
  valueAtRiskWei: "12000000000000000000",
  valueMovedWei: "8000000000000000000",
  grade: 5,
  gradeLetter: "F",
};

const fakeRunner: CampaignRunner = async () => fakeReport;

let server: Server;
let base: string;
let dir: string;
let store: JsonStore;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "qg-api-test-"));
  store = new JsonStore(join(dir, "store.json"));
  const worker = new CampaignWorker(store, fakeRunner);
  server = createApiServer(store, worker);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
  // keep worker reachable for drain in tests
  (globalThis as Record<string, unknown>).__worker = worker;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  rmSync(dir, { recursive: true, force: true });
});

const worker = () => (globalThis as Record<string, unknown>).__worker as CampaignWorker;

async function api(method: string, path: string, body?: unknown) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, json: (await res.json()) as Record<string, never> };
}

describe("targets", () => {
  it("registers a reference target (201) and lists it", async () => {
    const { status, json } = await api("POST", "/api/v1/targets", { name: "VulnerableVault (reference target)", kind: "reference-vulnerable" });
    expect(status).toBe(201);
    const target = (json as { target: { id: string } }).target;
    expect(target.id).toBeTruthy();
    const list = await api("GET", "/api/v1/targets");
    expect((list.json as { targets: unknown[] }).targets.length).toBeGreaterThanOrEqual(1);
  });

  it("rejects an evm target without a control proof (400)", async () => {
    const { status } = await api("POST", "/api/v1/targets", {
      name: "Someone elses vault",
      kind: "evm",
      evmAddress: "0x0000000000000000000000000000000000000001",
    });
    expect(status).toBe(400);
  });

  it("rejects an evm target with a malformed address (400)", async () => {
    const { status } = await api("POST", "/api/v1/targets", {
      name: "Bad address",
      kind: "evm",
      evmAddress: "0x123",
      controlProofSig: "sig",
    });
    expect(status).toBe(400);
  });

  it("404s an unknown target", async () => {
    const { status } = await api("GET", "/api/v1/targets/nope");
    expect(status).toBe(404);
  });
});

describe("runs and reports", () => {
  it("creates a run, the worker completes it, and the report hash verifies", async () => {
    // Capability signal: this deployment executes campaigns, and says so.
    const caps = await api("GET", "/api/v1/capabilities");
    expect(caps.status).toBe(200);
    expect((caps.json as { campaigns: string }).campaigns).toBe("enabled");
    expect((caps.json as { targets: string }).targets).toBe("enabled");

    const created = await api("POST", "/api/v1/targets", { name: "HardenedVault (reference target)", kind: "reference-hardened" });
    const targetId = (created.json as { target: { id: string } }).target.id;

    // A read-only deployment (the hosted one) advertises the fact and
    // refuses run creation with 403 — creating nothing — instead of
    // starting a run its seeded store cannot persist.
    const roServer = createApiServer(store, worker(), { campaigns: "read-only" });
    await new Promise<void>((resolve) => roServer.listen(0, "127.0.0.1", resolve));
    try {
      const roAddr = roServer.address();
      const roBase = `http://127.0.0.1:${typeof roAddr === "object" && roAddr ? roAddr.port : 0}`;
      const roCaps = (await (await fetch(`${roBase}/api/v1/capabilities`)).json()) as { campaigns: string; targets: string };
      expect(roCaps.campaigns).toBe("read-only");
      // Registration follows the same rule: a deployment that cannot
      // persist campaigns cannot persist targets either (same store).
      expect(roCaps.targets).toBe("read-only");
      const runsBefore = store.listRuns(targetId).length;
      const roRun = await fetch(`${roBase}/api/v1/targets/${targetId}/runs`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      expect(roRun.status).toBe(403);
      expect(((await roRun.json()) as { error: string }).error).toBe("campaigns-read-only");
      expect(store.listRuns(targetId).length).toBe(runsBefore);
      const targetsBefore = store.listTargets().length;
      const roTarget = await fetch(`${roBase}/api/v1/targets`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "PhantomVault", kind: "reference-vulnerable" }),
      });
      expect(roTarget.status).toBe(403);
      expect(((await roTarget.json()) as { error: string }).error).toBe("targets-read-only");
      expect(store.listTargets().length).toBe(targetsBefore);
    } finally {
      await new Promise<void>((resolve) => roServer.close(() => resolve()));
    }

    const runRes = await api("POST", `/api/v1/targets/${targetId}/runs`, { sealedDrillKey: "must-never-be-stored" });
    expect(runRes.status).toBe(202);
    const run = (runRes.json as { run: { id: string } }).run;
    await worker().drain();

    const runGet = await api("GET", `/api/v1/runs/${run.id}`);
    const done = (runGet.json as { run: { status: string; gradeLetter: string } }).run;
    expect(done.status).toBe("completed");
    expect(done.gradeLetter).toBe("F"); // the double's fixed report

    const reportRes = await api("GET", `/api/v1/runs/${run.id}/report`);
    expect(reportRes.status).toBe(200);
    const { report, reportHash: hash } = reportRes.json as unknown as { report: RunReport; reportHash: string };
    expect(report.manifest.environment).toBe("LOCAL_ANVIL");
    expect(hash).toBe(reportHash(report));

    const latest = await api("GET", `/api/v1/targets/${targetId}/latest-report`);
    expect(latest.status).toBe(200);
  });

  it("never persists a drill key anywhere in the store", async () => {
    const raw = JSON.stringify(store.listTargets()) + JSON.stringify(store.listRuns());
    expect(raw).not.toContain("must-never-be-stored");
  });

  it("an evm target's run fails honestly with the diana blocker, not a fake result", async () => {
    const created = await api("POST", "/api/v1/targets", {
      name: "My diana vault",
      kind: "evm",
      evmAddress: "0x0000000000000000000000000000000000000001",
      controlProofSig: "ml-dsa-proof",
    });
    const targetId = (created.json as { target: { id: string } }).target.id;
    const runRes = await api("POST", `/api/v1/targets/${targetId}/runs`, {});
    const run = (runRes.json as { run: { id: string } }).run;
    await worker().drain();
    const runGet = await api("GET", `/api/v1/runs/${run.id}`);
    const done = (runGet.json as { run: { status: string; error: string } }).run;
    expect(done.status).toBe("failed");
    expect(done.error).toContain("funded qorechain-diana testnet account");
    const reportRes = await api("GET", `/api/v1/runs/${run.id}/report`);
    expect(reportRes.status).toBe(404);
  });

  it("leaderboard lists completed, opted-in targets ordered by grade", async () => {
    const { status, json } = await api("GET", "/api/v1/leaderboard");
    expect(status).toBe(200);
    const entries = (json as { entries: { gradeLetter: string }[] }).entries;
    expect(entries.length).toBeGreaterThanOrEqual(1);
    expect(entries[0].gradeLetter).toBe("F");
  });
});
