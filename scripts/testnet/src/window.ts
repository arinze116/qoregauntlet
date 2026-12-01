/**
 * 02 — EVM authorisation window management.
 *
 * Windows are opened with a hybrid-signed native `MsgOpenEVMWindow`
 * (SPEC §2: the classical key alone can never authorise EVM spending)
 * and verified over REST (`fetchEvmWindow`) after broadcast. Opening a
 * window advances the account's EVM nonce — EVM sends always re-read
 * the nonce via the wallet client, so no manual tracking is needed.
 *
 * CLI use: `node dist/window.js open-deployment` opens the operator's
 * deployment window. The campaign script imports the helpers directly
 * for its own window phases (campaign / scoped probe / rotation).
 */
import {
  closeEvmWindowMsg,
  fetchEvmWindow,
  openEvmWindowMsg,
  type PqcKeypair,
  type UnifiedAccount,
} from "@qorechain/sdk";
import { REST, WINDOWS } from "./config.js";
import { loadAccounts, loadState, log, nativeBroadcast, saveState } from "./lib.js";

export interface WindowSpec {
  blocks: number;
  maxTxs: number;
  maxValueUqor: bigint;
  allowedTargets?: readonly string[];
}

export async function openWindow(
  account: UnifiedAccount,
  spec: WindowSpec,
  label: string,
  pqcKeypair?: PqcKeypair,
): Promise<string> {
  const msg = openEvmWindowMsg({
    sender: account.cosmos,
    blocks: spec.blocks,
    maxTxs: spec.maxTxs,
    maxValue: spec.maxValueUqor,
    ...(spec.allowedTargets ? { allowedTargets: spec.allowedTargets } : {}),
  });
  const result = await nativeBroadcast(account, [msg], { pqcKeypair });
  const after = await fetchEvmWindow({ rest: REST, address: account.cosmos });
  if (!after.found) throw new Error(`window '${label}' not found on-chain after opening`);
  log("window", `opened '${label}' for ${account.cosmos}: tx ${result.transactionHash}`);
  return result.transactionHash;
}

export async function closeWindow(
  account: UnifiedAccount,
  label: string,
  pqcKeypair?: PqcKeypair,
): Promise<string | null> {
  const before = await fetchEvmWindow({ rest: REST, address: account.cosmos });
  if (!before.found) {
    log("window", `no window open for ${account.cosmos} — nothing to close ('${label}')`);
    return null;
  }
  const result = await nativeBroadcast(account, [closeEvmWindowMsg(account.cosmos)], {
    pqcKeypair,
  });
  log("window", `closed '${label}' for ${account.cosmos}: tx ${result.transactionHash}`);
  return result.transactionHash;
}

async function main(): Promise<void> {
  const mode = process.argv[2] ?? "open-deployment";
  const state = loadState();
  state.windows = state.windows ?? {};
  const { operator } = await loadAccounts();
  if (mode === "open-deployment") {
    state.windows.deployment = await openWindow(operator, WINDOWS.deployment, "deployment");
  } else if (mode === "close") {
    await closeWindow(operator, "cli-close");
  } else {
    throw new Error(`unknown mode: ${mode}`);
  }
  saveState(state);
}

if (process.argv[1]?.endsWith("window.js")) {
  main().catch((err) => {
    console.error("[window] FAILED:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
