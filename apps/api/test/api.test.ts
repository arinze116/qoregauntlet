import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "node:http";
import type { RunReport } from "@qoregauntlet/shared";
import { JsonStore, type Run, type Target } from "../src/store.js";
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

/** Diana test double: a DIANA_TESTNET-labelled report + attestation.
 *  Verifies routing, persistence and the attested-run shape — never
 *  presented anywhere as a real campaign (the production runner spawns
 *  the testnet pipeline; the seed path exercises the real chain). */
const fakeDianaReport: RunReport = {
  ...fakeReport,
  manifest: { ...fakeReport.manifest, environment: "DIANA_TESTNET", chainId: 9800 },
  valueAtRiskWei: "1000000000000000000",
  valueMovedWei: "0",
  grade: 10,
  gradeLetter: "A",
};

const fakeDianaRunner = async (target: Target) => {
  const kinds = [...new Set([target.kind, "reference-vulnerable" as const, "reference-hardened" as const])];
  return kinds.map((kind) => ({
    kind,
    report: fakeDianaReport,
    attestation: {
      registry: "0x17a51c21d4d70fe6ad6cf9904bf6e7acc608dfbd",
      registryRunId: "0x" + "ab".repeat(32),
      recordTx: "0x" + "cd".repeat(32),
      attestTx: "0x" + "ef".repeat(32),
    },
  }));
};

let server: Server;
let base: string;
let dir: string;
let store: JsonStore;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "qg-api-test-"));
  store = new JsonStore(join(dir, "store.json"));
  const worker = new CampaignWorker(store, fakeRunner, fakeDianaRunner);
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

function referenceTarget(name: string, options: Partial<Pick<Target, "sourceUrl" | "leaderboardOptIn">> = {}) {
  return store.createTarget({ name, kind: "reference-hardened", categoryUse: "reference", leaderboardOptIn: false, ...options });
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
    const run = (runRes.json as { run: Run }).run;
    expect(run.environment).toBe("LOCAL_ANVIL");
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
    const run = (runRes.json as { run: Run }).run;
    expect(run.environment).toBe("DIANA_TESTNET");
    await worker().drain();
    const runGet = await api("GET", `/api/v1/runs/${run.id}`);
    const done = (runGet.json as { run: { status: string; error: string } }).run;
    expect(done.status).toBe("failed");
    expect(done.error).toContain("deployed through the gauntlet pipeline");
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

describe("campaign admission and ranking", () => {
  it("accepts a Diana environment override for a reference target", async () => {
    const target = await referenceTarget("Diana override");
    const res = await api("POST", `/api/v1/targets/${target.id}/runs`, { environment: "DIANA_TESTNET" });
    expect(res.status).toBe(202);
    expect((res.json as { run: Run }).run.environment).toBe("DIANA_TESTNET");
    await worker().drain();
  });

  it("accepts a local environment override for an evm target but does not run it", async () => {
    const target = await store.createTarget({ name: "Own vault", kind: "evm", categoryUse: "own project", leaderboardOptIn: false });
    const res = await api("POST", `/api/v1/targets/${target.id}/runs`, { environment: "LOCAL_ANVIL" });
    expect(res.status).toBe(202);
    const run = (res.json as { run: Run }).run;
    expect(run.environment).toBe("LOCAL_ANVIL");
    await worker().drain();
    expect(store.getRun(run.id)).toMatchObject({ status: "failed", error: expect.stringContaining("Local campaigns") });
    expect(store.getReport(run.id)).toBeUndefined();
  });

  it("rejects invalid environments without creating a run", async () => {
    const target = await referenceTarget("Invalid environment");
    const path = `/api/v1/targets/${target.id}/runs`;
    for (const environment of [null, "MAINNET", 9800, {}]) {
      const res = await api("POST", path, { environment });
      expect(res.status).toBe(400);
    }
    expect(store.listRuns(target.id)).toHaveLength(0);
  });

  it("executes a Diana run through the diana runner and stores it attested, with its sibling runs", async () => {
    const target = await referenceTarget("Diana execution");
    const run = await store.createRun(target.id, "DIANA_TESTNET");
    worker().enqueue(run.id);
    await worker().drain();
    const done = store.getRun(run.id);
    expect(done?.status).toBe("attested");
    expect(done?.gradeLetter).toBe("A");
    expect(done?.attestation?.registry).toBe("0x17a51c21d4d70fe6ad6cf9904bf6e7acc608dfbd");
    expect(done?.registryTx).toBe(done?.attestation?.recordTx);
    const stored = store.getReport(run.id);
    expect(stored?.report.manifest.environment).toBe("DIANA_TESTNET");
    expect(stored?.reportHash).toBe(reportHash(fakeDianaReport));
    // The coupled campaign also produced the sibling kind's run.
    const siblingTarget = store.findTargetByKind("reference-vulnerable");
    expect(siblingTarget).toBeTruthy();
    const siblingRuns = store.listRuns(siblingTarget!.id).filter((r) => r.environment === "DIANA_TESTNET");
    expect(siblingRuns.some((r) => r.status === "attested")).toBe(true);
  });

  it("counts Diana admissions against a UTC daily cap and leaves local runs uncapped", async () => {
    const capStore = new JsonStore(join(dir, "daily-cap.json"));
    const capWorker = new CampaignWorker(capStore, fakeRunner, fakeDianaRunner);
    const capTarget = await capStore.createTarget({ name: "UTC cap", kind: "reference-hardened", categoryUse: "reference", leaderboardOptIn: false });
    vi.stubEnv("QG_DIANA_DAILY_CAP", "1");
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-12-01T23:59:59.999Z"));
      await capStore.createRun(capTarget.id, "DIANA_TESTNET");
      await capStore.createRun(capTarget.id, "LOCAL_ANVIL");
      vi.setSystemTime(new Date("2026-12-02T00:00:00.000Z"));
      const local = await capStore.createRun(capTarget.id, "LOCAL_ANVIL");
      const first = await capStore.createRun(capTarget.id, "DIANA_TESTNET");
      capWorker.enqueue(first.id);
      await capWorker.drain();
      expect(first.error ?? "").not.toContain("daily diana campaign cap reached");

      const overflow = await capStore.createRun(capTarget.id, "DIANA_TESTNET");
      capWorker.enqueue(overflow.id);
      capWorker.enqueue(local.id);
      await capWorker.drain();
      expect(overflow.error).toBe("daily diana campaign cap reached");
      expect(overflow.status).toBe("failed");
      expect(capStore.getReport(overflow.id)).toBeUndefined();
      expect(local.status).toBe("completed");
    } finally {
      vi.useRealTimers();
      vi.unstubAllEnvs();
    }
  });

  it("returns queue-full at eight active runs and admits a run when a slot opens", async () => {
    const sourceUrl = "https://example.invalid/queue-cap";
    const target = await referenceTarget("Queue cap", { sourceUrl });
    const statuses = ["queued", "attacking", "scanning", "scoring", "recording", "queued", "attacking", "queued"] as const;
    const activeRuns = await Promise.all(statuses.map(async (status) => {
      const run = await store.createRun(target.id, "LOCAL_ANVIL");
      return store.updateRun(run.id, { status });
    }));

    const path = `/api/v1/targets/${target.id}/runs`;
    const full = await api("POST", path);
    expect(full.status).toBe(429);
    expect(full.json).toMatchObject({ error: "queue-full" });
    const webhook = await api("POST", "/api/v1/webhooks/github", { repositoryUrl: sourceUrl });
    expect(webhook.status).toBe(429);
    expect(webhook.json).toMatchObject({ error: "queue-full" });
    expect(store.listRuns(target.id)).toHaveLength(8);

    await store.updateRun(activeRuns[0].id, { status: "failed" });
    expect((await api("POST", path)).status).toBe(202);
    await worker().drain();
  });

  it("breaks leaderboard ties by oldest finish, then by name, with missing dates last", async () => {
    const earlier = "2026-12-01T10:00:00.000Z";
    const later = "2026-12-01T11:00:00.000Z";
    const rows = [["A Later", later], ["Z Earlier", earlier], ["B Earlier", earlier], ["A Undated", undefined]] as const;
    const targetIds = new Set<string>();
    for (const [name, finishedAt] of rows) {
      const target = await referenceTarget(name, { leaderboardOptIn: true });
      targetIds.add(target.id);
      const run = await store.createRun(target.id, "LOCAL_ANVIL");
      await store.updateRun(run.id, { status: "completed", grade: 10, valueMovedWei: "0", valueAtRiskWei: "1", finishedAt });
    }

    const res = await api("GET", "/api/v1/leaderboard");
    expect(res.status).toBe(200);
    const { entries } = res.json as { entries: { targetId: string; targetName: string }[] };
    expect(entries.filter((entry) => targetIds.has(entry.targetId)).map((entry) => entry.targetName))
      .toEqual(["B Earlier", "Z Earlier", "A Later", "A Undated"]);
  });
});
