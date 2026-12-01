/**
 * Orchestrator: run the whole diana pipeline in order —
 *   00 status → 01 register → 03 deploy → 04 campaign → 05 attest.
 * Every stage is idempotent / checkpoint-resumable, so re-running
 * run-all after an interruption continues rather than restarting.
 * (02-window is a helper used by the stages, not a stage itself.)
 * Each stage runs as its own node process so SDK in-process caches
 * can never carry stale chain state between stages.
 */
import { spawnSync } from "node:child_process";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { log } from "./lib.js";

const STAGES = ["status", "register", "deploy", "campaign", "attest"] as const;

function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  for (const stage of STAGES) {
    log("run-all", `=== stage: ${stage} ===`);
    const res = spawnSync(process.execPath, [`${here}/${stage}.js`], {
      stdio: "inherit",
    });
    if (res.status !== 0) {
      console.error(`[run-all] stage ${stage} failed with exit code ${res.status} — stopping`);
      process.exit(res.status ?? 1);
    }
  }
  log("run-all", "all stages complete");
}

main();
