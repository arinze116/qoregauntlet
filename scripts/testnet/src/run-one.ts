/**
 * Hosted-runner entry for the API worker (apps/api): execute a diana
 * campaign request end-to-end and print the results as one JSON line.
 *
 * The diana campaign is a single coupled execution — A9's window-scope
 * evidence and the cross-target checks span all four deployed targets —
 * so the pipeline always runs the full four-target campaign
 * (campaign.ts `runCampaign`) followed by the full attestation stage
 * (attest.ts, spawned as a child because it self-executes on load).
 * The API worker records the requested target's run against the run the
 * user started, and the other three targets' fresh attested runs
 * alongside it: they really ran, so they are recorded, never discarded.
 *
 * Canonical-evidence protection: state.json and reports/*.json on disk
 * are the recorded evidence of the headline campaign (seedDiana asserts
 * their hashes against the on-chain records). This entry snapshots both
 * before the run and restores them afterwards — a hosted run's results
 * travel back through stdout into the API store and never rewrite the
 * recorded evidence files. A snapshot left behind by a crashed run is
 * restored before starting. Native (Cosmos) tx hashes are not produced
 * by the pipeline stages (they were enriched into the headline record
 * separately), so new runs carry the EVM hashes only; the web renders
 * the native form only when present.
 *
 * Usage: node dist/run-one.js <vulnerable|hardened|pqvault|registry>
 * Stdout: exactly one JSON line, printed last:
 *   {"requested": <key>, "results": [{"key", "report", "attestation"}]}
 * The operator account is read through config.ts (QOREGAUNTLET_OPERATOR_FILE).
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { RunReport } from "@qoregauntlet/shared";
import { runCampaign } from "./campaign.js";
import { REPORTS_DIR, SCRIPTS_DIR, STATE_PATH, loadState, log, publicClient } from "./lib.js";
import { OPERATOR_EXPECTED } from "./config.js";

const KEYS = ["vulnerable", "hardened", "pqvault", "registry"] as const;
type CampaignKey = (typeof KEYS)[number];

/** Minimum operator balance to start a campaign+attest cycle: 8 QOR. */
const MIN_START_BALANCE_WEI = 8n * 10n ** 18n;

const here = dirname(fileURLToPath(import.meta.url));
const BACKUP_DIR = join(SCRIPTS_DIR, ".run-backup");

function snapshot(): void {
  rmSync(BACKUP_DIR, { recursive: true, force: true });
  mkdirSync(join(BACKUP_DIR, "reports"), { recursive: true });
  copyFileSync(STATE_PATH, join(BACKUP_DIR, "state.json"));
  for (const f of readdirSync(REPORTS_DIR)) {
    if (f.endsWith(".json")) copyFileSync(join(REPORTS_DIR, f), join(BACKUP_DIR, "reports", f));
  }
}

function restore(): void {
  if (!existsSync(join(BACKUP_DIR, "state.json"))) return;
  copyFileSync(join(BACKUP_DIR, "state.json"), STATE_PATH);
  for (const f of readdirSync(join(BACKUP_DIR, "reports"))) {
    copyFileSync(join(BACKUP_DIR, "reports", f), join(REPORTS_DIR, f));
  }
  rmSync(BACKUP_DIR, { recursive: true, force: true });
}

async function main(): Promise<void> {
  const requested = process.argv[2] as CampaignKey;
  if (!KEYS.includes(requested)) {
    console.error(`run-one: usage: run-one.js <${KEYS.join("|")}>`);
    process.exit(2);
  }

  // A snapshot left by a crashed run means the canonical files on disk
  // may be that run's output — put the recorded evidence back first.
  if (existsSync(BACKUP_DIR)) {
    log("run-one", "found a crashed run's snapshot — restoring canonical evidence files first");
    restore();
  }

  const pub = publicClient();
  const balance = await pub.getBalance({ address: OPERATOR_EXPECTED.evm as `0x${string}` });
  if (balance < MIN_START_BALANCE_WEI) {
    console.error(
      `run-one: operator balance ${balance} wei is below the ${MIN_START_BALANCE_WEI} wei floor — refusing to start a campaign that would die mid-flight`,
    );
    process.exit(1);
  }

  snapshot();
  try {
    const reports: Record<string, RunReport> = await runCampaign();

    const attest = spawnSync(process.execPath, [join(here, "attest.js")], {
      stdio: ["ignore", "inherit", "inherit"],
    });
    if (attest.status !== 0) throw new Error(`attest stage failed with exit code ${attest.status}`);

    const state = loadState() as unknown as {
      deployments?: Record<string, { address: string }>;
      attestations?: Record<
        string,
        {
          runId: string;
          recordTx: string;
          attestTx: string;
          recordTxNative?: string;
          attestTxNative?: string;
        }
      >;
    };
    const registry = state.deployments?.VerdictRegistry?.address;
    if (!registry) throw new Error("no VerdictRegistry deployment in state after attestation");

    const results = KEYS.map((key) => {
      const report = reports[key];
      const att = state.attestations?.[key];
      if (!report) throw new Error(`campaign produced no report for ${key}`);
      if (!att) throw new Error(`attestation produced no record for ${key}`);
      return {
        key,
        report,
        attestation: {
          registry,
          registryRunId: att.runId,
          recordTx: att.recordTx,
          attestTx: att.attestTx,
          ...(att.recordTxNative ? { recordTxNative: att.recordTxNative } : {}),
          ...(att.attestTxNative ? { attestTxNative: att.attestTxNative } : {}),
        },
      };
    });

    // Printed last, on its own line: the worker scans stdout from the
    // end for this payload (the pipeline stages log to stdout too).
    writeFileSync(1, `${JSON.stringify({ requested, results })}\n`);
  } finally {
    restore();
  }
}

main().catch((err: unknown) => {
  console.error(`[run-one] FAILED: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
