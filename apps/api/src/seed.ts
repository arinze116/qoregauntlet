import { join } from "node:path";
import { JsonStore } from "./store.js";
import { CampaignWorker, repoRoot } from "./worker.js";
import { seedDianaCampaign } from "./seedDiana.js";

/**
 * Seed (design.md §9, SPEC §11): register the two reference targets and
 * QoreGauntlet's own two contracts (self-attack, SPEC §9.7) and
 * run REAL local campaigns against them through the production worker —
 * the reports the web platform serves are the engine's actual output
 * against a local Anvil chain, labelled LOCAL_ANVIL everywhere.
 * Idempotent: targets/runs that already exist are left alone.
 */
async function main(): Promise<void> {
  const storeFile = process.env.QG_STORE ?? join(repoRoot, "apps", "api", "data", "store.json");
  const store = new JsonStore(storeFile);
  const worker = new CampaignWorker(store);

  const refs = [
    { kind: "reference-vulnerable" as const, name: "VulnerableVault (reference target)", categoryUse: "reference" as const },
    { kind: "reference-hardened" as const, name: "HardenedVault (reference target)", categoryUse: "reference" as const },
    // Self-attack targets (SPEC §9.7): QoreGauntlet's own contracts,
    // attacked with the same catalogue as any other target.
    { kind: "self-registry" as const, name: "VerdictRegistry (QoreGauntlet's own contract)", categoryUse: "own project" as const },
    { kind: "self-pqvault" as const, name: "PQVault — Fix Kit (QoreGauntlet's own contract)", categoryUse: "own project" as const },
  ];
  for (const ref of refs) {
    let target = store.findTargetByKind(ref.kind);
    if (!target) {
      target = await store.createTarget({
        name: ref.name,
        kind: ref.kind,
        controlProofSig: "reference (pre-authorised: QoreGauntlet's own contract)",
        categoryUse: ref.categoryUse,
        leaderboardOptIn: true,
      });
      console.log(`seed: created target ${target.name} (${target.id})`);
    }
    if (!store.latestCompletedRun(target.id)) {
      const run = await store.createRun(target.id, "LOCAL_ANVIL");
      console.log(`seed: running local campaign for ${target.name} (run ${run.id})…`);
      worker.enqueue(run.id);
      await worker.drain();
      const done = store.getRun(run.id);
      console.log(
        `seed: ${target.name} -> status=${done?.status} grade=${done?.gradeLetter ?? "-"} ` +
          `moved=${done?.valueMovedWei ?? "-"} of atRisk=${done?.valueAtRiskWei ?? "-"} wei`,
      );
    } else {
      console.log(`seed: ${target.name} already has a completed run, skipping`);
    }
  }

  // The headline campaign: the real diana testnet runs, attested
  // on-chain (hashes asserted against the registry records at seed).
  await seedDianaCampaign(store);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
