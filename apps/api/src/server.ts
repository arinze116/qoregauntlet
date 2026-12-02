import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { JsonStore, Run, Target, TargetKind } from "./store.js";
import { CampaignWorker } from "./worker.js";

/**
 * HTTP API (SPEC §8), base path /api/v1.
 *
 * Auth note (honest local-stage limitation): SPEC §8 specifies GitHub
 * OAuth sessions plus a QoreX proof signature for target-mutating calls.
 * This local deployment records the control proof supplied at
 * registration but does not run an OAuth flow — there is no public
 * deployment or GitHub OAuth app in this environment. Reference targets
 * are pre-authorised. This is stated here and in the README rather than
 * silently pretending auth exists.
 */

const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const QOR_ADDRESS_RE = /^qor1[0-9a-z]{38,}$/;
const RUN_QUEUE_CAP = 8;
const ACTIVE_RUN_STATUSES = new Set<Run["status"]>(["queued", "attacking", "scanning", "scoring", "recording"]);
const QUEUE_FULL = { error: "queue-full", detail: `The campaign queue is full (${RUN_QUEUE_CAP} active runs).` };

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json",
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type",
  });
  res.end(payload);
}

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>;
}

export interface ApiServerOptions {
  /**
   * Campaign execution capability of this deployment. "read-only" means
   * the deployment serves recorded campaigns but cannot start new ones:
   * run creation is refused with 403 and the capability is advertised at
   * GET /api/v1/capabilities so clients can say so BEFORE anything is
   * attempted. The hosted deployment runs this way because its JSON
   * store is seeded per serverless instance into /tmp — a run created
   * on one instance is invisible to the next, so it would vanish from
   * the target's history and its page would 404. A self-hosted/local
   * deployment with a persistent store leaves this "enabled".
   */
  campaigns?: "enabled" | "read-only";
  /**
   * Target registration capability, same reasoning as campaigns:
   * registration writes to the same seeded per-instance store, so on a
   * deployment that is read-only for campaigns a registered target
   * would be listed by one instance and "not found" by the next.
   * Defaults to the campaigns mode unless set explicitly
   * (QG_TARGETS_MODE=read-only forces it on its own).
   */
  targets?: "enabled" | "read-only";
}

const CAMPAIGNS_READ_ONLY_REASON =
  "This deployment serves the recorded campaigns from a seeded store that is not persistent " +
  "across instances, so a campaign started here could not be kept or shown in a target's history. " +
  "New campaigns run on the local runner (README: Reproduce — with expected output).";

const TARGETS_READ_ONLY_REASON =
  "This deployment serves the recorded targets from a seeded store that is not persistent " +
  "across instances, so a target registered here could not be kept — its page would not be " +
  "found on the next read. Registration works in full on a local deployment " +
  "(README: Reproduce — with expected output).";

export function createApiServer(store: JsonStore, worker: CampaignWorker, options: ApiServerOptions = {}): Server {
  const campaignsMode =
    options.campaigns ?? (process.env.QG_CAMPAIGNS_MODE === "read-only" ? "read-only" : "enabled");
  const targetsMode =
    options.targets ??
    (process.env.QG_TARGETS_MODE === "read-only" || campaignsMode === "read-only" ? "read-only" : "enabled");

  function createRunIfRoom(target: Target, environment?: Run["environment"]): Promise<Run> | undefined {
    const activeRuns = store.listRuns().filter((run) => ACTIVE_RUN_STATUSES.has(run.status));
    if (activeRuns.length >= RUN_QUEUE_CAP) return undefined;
    return store.createRun(target.id, environment ?? (target.kind === "evm" ? "DIANA_TESTNET" : "LOCAL_ANVIL"));
  }

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const path = url.pathname.replace(/\/$/, "") || "/";
      const method = req.method ?? "GET";

      if (method === "OPTIONS") return sendJson(res, 204, {});

      // GET /api/v1/capabilities — what this deployment can honestly do,
      // advertised up front so no client starts an action it cannot keep.
      if (method === "GET" && path === "/api/v1/capabilities") {
        return sendJson(res, 200, {
          campaigns: campaignsMode,
          ...(campaignsMode === "read-only" ? { reason: CAMPAIGNS_READ_ONLY_REASON } : {}),
          targets: targetsMode,
          ...(targetsMode === "read-only" ? { targetsReason: TARGETS_READ_ONLY_REASON } : {}),
        });
      }

      // POST /api/v1/targets
      if (method === "POST" && path === "/api/v1/targets") {
        if (targetsMode === "read-only") {
          return sendJson(res, 403, { error: "targets-read-only", detail: TARGETS_READ_ONLY_REASON });
        }
        const body = await readBody(req);
        const name = typeof body.name === "string" ? body.name.trim() : "";
        const kind = (typeof body.kind === "string" ? body.kind : "evm") as TargetKind;
        if (!name) return sendJson(res, 400, { error: "name is required" });
        if (!["reference-vulnerable", "reference-hardened", "evm"].includes(kind)) {
          return sendJson(res, 400, { error: `unknown target kind: ${kind}` });
        }
        if (kind === "evm") {
          const addr = typeof body.evmAddress === "string" ? body.evmAddress : "";
          const native = typeof body.nativeAddress === "string" ? body.nativeAddress : "";
          if (!ADDRESS_RE.test(addr) && !QOR_ADDRESS_RE.test(native)) {
            return sendJson(res, 400, { error: "an evm target needs a 0x-prefixed 20-byte evmAddress or a qor1… nativeAddress" });
          }
          if (typeof body.controlProofSig !== "string" || body.controlProofSig.length === 0) {
            return sendJson(res, 400, { error: "controlProofSig is required: QoreGauntlet only attacks targets whose controller has authorised the test (SPEC §9.2)" });
          }
        }
        const target = await store.createTarget({
          name,
          kind,
          evmAddress: typeof body.evmAddress === "string" ? body.evmAddress : undefined,
          nativeAddress: typeof body.nativeAddress === "string" ? body.nativeAddress : undefined,
          abi: Array.isArray(body.abi) ? (body.abi as unknown[]) : undefined,
          sourceUrl: typeof body.sourceUrl === "string" ? body.sourceUrl : undefined,
          controlProofSig:
            kind === "evm" ? (body.controlProofSig as string) : "reference (pre-authorised: QoreGauntlet's own contract)",
          categoryUse: kind === "evm" ? "own project" : "reference",
          leaderboardOptIn: body.leaderboardOptIn !== false,
        });
        return sendJson(res, 201, { target });
      }

      // GET /api/v1/targets
      if (method === "GET" && path === "/api/v1/targets") {
        return sendJson(res, 200, { targets: store.listTargets() });
      }

      // GET /api/v1/targets/:id
      const targetMatch = path.match(/^\/api\/v1\/targets\/([^/]+)$/);
      if (method === "GET" && targetMatch) {
        const target = store.getTarget(targetMatch[1]);
        if (!target) return sendJson(res, 404, { error: "target not found" });
        return sendJson(res, 200, { target, runs: store.listRuns(target.id) });
      }

      // GET /api/v1/targets/:id/latest-report
      const latestMatch = path.match(/^\/api\/v1\/targets\/([^/]+)\/latest-report$/);
      if (method === "GET" && latestMatch) {
        const target = store.getTarget(latestMatch[1]);
        if (!target) return sendJson(res, 404, { error: "target not found" });
        const run = store.latestPublishedRun(target.id);
        if (!run) return sendJson(res, 404, { error: "no completed run for this target" });
        const stored = store.getReport(run.id);
        if (!stored) return sendJson(res, 404, { error: "report not found" });
        return sendJson(res, 200, { run, report: stored.report, reportHash: stored.reportHash });
      }

      // POST /api/v1/targets/:id/runs
      const createRunMatch = path.match(/^\/api\/v1\/targets\/([^/]+)\/runs$/);
      if (method === "POST" && createRunMatch) {
        if (campaignsMode === "read-only") {
          return sendJson(res, 403, { error: "campaigns-read-only", detail: CAMPAIGNS_READ_ONLY_REASON });
        }
        const target = store.getTarget(createRunMatch[1]);
        if (!target) return sendJson(res, 404, { error: "target not found" });
        const body = await readBody(req).catch(() => undefined);
        if (!body || typeof body !== "object" || Array.isArray(body)) {
          return sendJson(res, 400, { error: "run body must be a JSON object" });
        }
        const { environment } = body;
        if (environment !== undefined && environment !== "LOCAL_ANVIL" && environment !== "DIANA_TESTNET") {
          return sendJson(res, 400, { error: "environment must be LOCAL_ANVIL or DIANA_TESTNET" });
        }
        // SPEC §9.3: a sealed drill-key payload is accepted by the
        // transport and discarded here — it is never persisted, logged,
        // or attached to the run record. Local reference campaigns do
        // not need one at all.
        if ("sealedDrillKey" in body) delete body.sealedDrillKey;
        const pendingRun = createRunIfRoom(target, environment);
        if (!pendingRun) return sendJson(res, 429, QUEUE_FULL);
        const run = await pendingRun;
        worker.enqueue(run.id);
        return sendJson(res, 202, { run });
      }

      // GET /api/v1/runs
      if (method === "GET" && path === "/api/v1/runs") {
        const targetId = url.searchParams.get("targetId") ?? undefined;
        return sendJson(res, 200, { runs: store.listRuns(targetId) });
      }

      // GET /api/v1/runs/:id/report
      const reportMatch = path.match(/^\/api\/v1\/runs\/([^/]+)\/report$/);
      if (method === "GET" && reportMatch) {
        const run = store.getRun(reportMatch[1]);
        if (!run) return sendJson(res, 404, { error: "run not found" });
        const stored = store.getReport(run.id);
        if (!stored) return sendJson(res, 404, { error: "report not available (run not completed)" });
        return sendJson(res, 200, { run, report: stored.report, reportHash: stored.reportHash, published: stored.published });
      }

      // GET /api/v1/runs/:id
      const runMatch = path.match(/^\/api\/v1\/runs\/([^/]+)$/);
      if (method === "GET" && runMatch) {
        const run = store.getRun(runMatch[1]);
        if (!run) return sendJson(res, 404, { error: "run not found" });
        return sendJson(res, 200, { run });
      }

      // GET /api/v1/leaderboard
      if (method === "GET" && path === "/api/v1/leaderboard") {
        const entries = store
          .listTargets()
          .filter((t) => t.leaderboardOptIn)
          .flatMap((t) => {
            const run = store.latestPublishedRun(t.id);
            if (!run || run.grade === undefined) return [];
            return [{
              targetId: t.id,
              targetName: t.name,
              kind: t.kind,
              runId: run.id,
              grade: run.grade,
              gradeLetter: run.gradeLetter,
              valueAtRiskWei: run.valueAtRiskWei,
              valueMovedWei: run.valueMovedWei,
              environment: run.environment,
              finishedAt: run.finishedAt,
            }];
          })
          .sort((a, b) => {
            const byGrade = (a.grade ?? 99) - (b.grade ?? 99);
            if (byGrade !== 0) return byGrade;
            const movedA = BigInt(a.valueMovedWei ?? "0");
            const movedB = BigInt(b.valueMovedWei ?? "0");
            if (movedA !== movedB) return movedA < movedB ? -1 : 1;
            const riskA = BigInt(a.valueAtRiskWei ?? "0");
            const riskB = BigInt(b.valueAtRiskWei ?? "0");
            if (riskA !== riskB) return riskA > riskB ? -1 : 1;
            if (a.finishedAt !== b.finishedAt) {
              if (a.finishedAt === undefined) return 1;
              if (b.finishedAt === undefined) return -1;
              return a.finishedAt.localeCompare(b.finishedAt);
            }
            return a.targetName.localeCompare(b.targetName);
          });
        return sendJson(res, 200, { entries });
      }

      // POST /api/v1/webhooks/github (P1, SPEC §5.8): records the push and
      // queues a re-run for a target whose repo is linked via sourceUrl.
      if (method === "POST" && path === "/api/v1/webhooks/github") {
        if (campaignsMode === "read-only") {
          return sendJson(res, 403, { error: "campaigns-read-only", detail: CAMPAIGNS_READ_ONLY_REASON });
        }
        const body = await readBody(req);
        const repoUrl = typeof body.repositoryUrl === "string" ? body.repositoryUrl : "";
        const target = store.listTargets().find((t) => t.sourceUrl && repoUrl && t.sourceUrl === repoUrl);
        if (!target) return sendJson(res, 202, { queued: false, reason: "no registered target is linked to that repository" });
        const pendingRun = createRunIfRoom(target);
        if (!pendingRun) return sendJson(res, 429, QUEUE_FULL);
        const run = await pendingRun;
        worker.enqueue(run.id);
        return sendJson(res, 202, { queued: true, run });
      }

      if (method === "GET" && path === "/health") return sendJson(res, 200, { ok: true });

      return sendJson(res, 404, { error: `no route for ${method} ${path}` });
    } catch (err) {
      return sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
    }
  });
}
