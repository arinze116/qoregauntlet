import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { RunReport } from "@qoregauntlet/shared";
import { reportHash } from "./hash.js";
import type { JsonStore, TargetKind } from "./store.js";
import { repoRoot } from "./worker.js";

/**
 * Seed the REAL diana testnet campaign (docs/DEPLOYMENT.md) into the
 * store, so the platform's headline board is the campaign that actually
 * ran on qorechain-diana and is attested on-chain — not the local Anvil
 * rehearsal. The reports are the pipeline's own RunReport files
 * (scripts/testnet/reports/*.json); their canonical SHA-256 hashes are
 * recomputed here and asserted against the hashes recorded on-chain in
 * the VerdictRegistry before anything is stored — a report whose hash
 * does not match its on-chain record is never seeded.
 *
 * Idempotent: a target that already has a DIANA_TESTNET run is skipped.
 */

const REGISTRY = "0x17a51c21d4d70fe6ad6cf9904bf6e7acc608dfbd";
/** Campaign start (block 11096918) and per-run attestation block times,
 *  read from the chain — see docs/DEPLOYMENT.md. */
const CAMPAIGN_START = "2026-12-01T16:22:10.000Z";

interface DianaSeed {
  file: string;
  kind: TargetKind;
  finishedAt: string; // timestamp of the run's attest block
}

const SEEDS: DianaSeed[] = [
  { file: "vulnerable", kind: "reference-vulnerable", finishedAt: "2026-12-01T16:31:36.000Z" }, // attest block 11097304
  { file: "hardened", kind: "reference-hardened", finishedAt: "2026-12-01T16:31:48.000Z" }, // attest block 11097312
  { file: "pqvault", kind: "self-pqvault", finishedAt: "2026-12-01T16:31:57.000Z" }, // attest block 11097318
  { file: "registry", kind: "self-registry", finishedAt: "2026-12-01T16:32:05.000Z" }, // attest block 11097323
];

interface AttestationRecord {
  target: string;
  runId: string;
  reportHash: string;
  recordTx: string;
  attestTx: string;
  /** Native (Cosmos) hashes of the same two transactions — the form
   *  the block explorer displays. Read from the chain REST endpoint
   *  `cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash='0x…'`,
   *  the same lookup the explorer itself performs. */
  recordTxNative: string;
  attestTxNative: string;
}

const NATIVE_HASH_RE = /^[0-9A-F]{64}$/;

export async function seedDianaCampaign(store: JsonStore): Promise<void> {
  const state = JSON.parse(
    readFileSync(join(repoRoot, "scripts", "testnet", "state.json"), "utf8"),
  ) as { attestations: Record<string, AttestationRecord> };

  for (const seed of SEEDS) {
    const target = store.findTargetByKind(seed.kind);
    if (!target) {
      console.log(`seed-diana: no target of kind ${seed.kind}, skipping ${seed.file}`);
      continue;
    }
    const att = state.attestations[seed.file];
    if (!att) throw new Error(`seed-diana: no attestation record for ${seed.file}`);
    if (!NATIVE_HASH_RE.test(att.recordTxNative) || !NATIVE_HASH_RE.test(att.attestTxNative)) {
      throw new Error(`seed-diana: ${seed.file} native tx hashes missing or malformed in state.json`);
    }
    const existing = store.listRuns(target.id).find((r) => r.environment === "DIANA_TESTNET");
    if (existing) {
      // Backfill the explorer-displayed (native) hashes onto a run that
      // was seeded before they were recorded — matched by its EVM
      // recordTx so a mismatched record can never be patched silently.
      if (
        existing.attestation &&
        existing.attestation.recordTx.toLowerCase() === att.recordTx.toLowerCase() &&
        (existing.attestation.recordTxNative !== att.recordTxNative ||
          existing.attestation.attestTxNative !== att.attestTxNative)
      ) {
        await store.updateRun(existing.id, {
          attestation: {
            ...existing.attestation,
            recordTxNative: att.recordTxNative,
            attestTxNative: att.attestTxNative,
          },
        });
        console.log(`seed-diana: ${target.name} diana run ${existing.id} backfilled with native tx hashes`);
      } else {
        console.log(`seed-diana: ${target.name} already has a diana run, skipping`);
      }
      continue;
    }
    const report = JSON.parse(
      readFileSync(join(repoRoot, "scripts", "testnet", "reports", `${seed.file}.json`), "utf8"),
    ) as RunReport;
    if (report.manifest.environment !== "DIANA_TESTNET") {
      throw new Error(`seed-diana: ${seed.file} report is not a DIANA_TESTNET report`);
    }
    if (report.manifest.targetAddress.toLowerCase() !== att.target.toLowerCase()) {
      throw new Error(`seed-diana: ${seed.file} target address does not match its attestation record`);
    }
    const hash = reportHash(report);
    if (`0x${hash}` !== att.reportHash.toLowerCase()) {
      throw new Error(
        `seed-diana: ${seed.file} report hash ${hash} does not match the on-chain attested hash ${att.reportHash} — refusing to seed`,
      );
    }
    if (!target.evmAddress) {
      await store.updateTarget(target.id, { evmAddress: report.manifest.targetAddress });
    }
    const run = await store.createRun(target.id, "DIANA_TESTNET");
    await store.saveReport({ runId: run.id, report, reportHash: hash, published: true, createdAt: seed.finishedAt });
    await store.updateRun(run.id, {
      status: "attested",
      grade: report.grade,
      gradeLetter: report.gradeLetter,
      valueAtRiskWei: report.valueAtRiskWei,
      valueMovedWei: report.valueMovedWei,
      reportHash: hash,
      registryTx: att.attestTx,
      attestation: {
        registry: REGISTRY,
        registryRunId: att.runId,
        recordTx: att.recordTx,
        attestTx: att.attestTx,
        recordTxNative: att.recordTxNative,
        attestTxNative: att.attestTxNative,
      },
      createdAt: CAMPAIGN_START,
      finishedAt: seed.finishedAt,
    });
    console.log(
      `seed-diana: ${target.name} -> grade=${report.gradeLetter} moved=${report.valueMovedWei} of ${report.valueAtRiskWei} wei, ` +
        `reportHash=${hash.slice(0, 12)}… verified against on-chain record ${att.runId.slice(0, 12)}…`,
    );
  }
}
