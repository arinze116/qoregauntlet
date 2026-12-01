/**
 * 03 — Deploy the QoreGauntlet contracts to diana.
 *
 * Order: QoreChainPQCAdapter (production precompile adapter — the real
 * 0x0A01/0x0A02 precompiles, never MockPQC) -> VerdictRegistry ->
 * VulnerableVault -> HardenedVault -> PQVault. All EVM traffic runs
 * inside the scoped deployment window (opened first, closed after).
 * Every deployment is verified: receipt success, non-empty code, and
 * the adapter's pqcKeyStatus(operator) read back against the registered
 * ML-DSA-87 key.
 */
import { toHex, type Address, type Hex } from "viem";
import {
  AMOUNTS,
  PQC_VERIFY_PRECOMPILE,
  WINDOWS,
} from "./config.js";
import {
  loadAccounts,
  loadArtifact,
  loadState,
  log,
  publicClient,
  saveState,
  walletClient,
} from "./lib.js";
import { closeWindow, openWindow } from "./window.js";

async function main(): Promise<void> {
  const state = loadState();
  state.windows = state.windows ?? {};
  state.deployments = state.deployments ?? {};
  const { operator, accomplice } = await loadAccounts();
  const pub = publicClient();
  const wallet = walletClient(operator);
  const operatorEvm = operator.evm as Address;
  const accompliceEvm = accomplice.evm as Address;

  state.windows.deployment = await openWindow(operator, WINDOWS.deployment, "deployment");
  saveState(state);

  async function deploy(name: string, args: unknown[]): Promise<Address> {
    if (state.deployments[name]?.address) {
      log("deploy", `${name} already deployed at ${state.deployments[name].address} — skipping`);
      return state.deployments[name].address as Address;
    }
    const art = loadArtifact(name);
    const hash = await wallet.deployContract({
      abi: art.abi as never,
      bytecode: art.bytecode,
      args: args as never,
    } as never);
    const receipt = await pub.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success" || !receipt.contractAddress) {
      throw new Error(`${name} deployment failed: tx ${hash} status ${receipt.status}`);
    }
    const code = await pub.getCode({ address: receipt.contractAddress });
    if (!code || code === "0x") throw new Error(`${name}: no code at ${receipt.contractAddress}`);
    state.deployments[name] = {
      address: receipt.contractAddress,
      txHash: hash,
      block: Number(receipt.blockNumber),
    };
    saveState(state);
    log("deploy", `${name} deployed at ${receipt.contractAddress} (tx ${hash}, block ${receipt.blockNumber})`);
    return receipt.contractAddress;
  }

  const adapter = await deploy("QoreChainPQCAdapter", []);
  const registry = await deploy("VerdictRegistry", [adapter, operatorEvm]);
  // VulnerableVault's verifier_ is the RAW pqcVerify precompile: the
  // contract raw-calls pqcVerify(bytes,bytes,bytes) on it (HOLE H4 is
  // about what happens when that address returns empty data).
  const vulnerable = await deploy("VulnerableVault", [adapter, PQC_VERIFY_PRECOMPILE, operatorEvm]);
  const hardened = await deploy("HardenedVault", [
    adapter,
    operatorEvm,
    accompliceEvm,
    AMOUNTS.vaultDailyBudget,
    AMOUNTS.vaultTimelockDelay,
  ]);
  const pqvault = await deploy("PQVault", [
    adapter,
    operatorEvm,
    accompliceEvm,
    AMOUNTS.vaultDailyBudget,
    AMOUNTS.vaultTimelockDelay,
  ]);

  // Verify the production adapter against the live precompiles: the
  // operator's registered key must read back byte-identical.
  const adapterArt = loadArtifact("QoreChainPQCAdapter");
  const status = (await pub.readContract({
    address: adapter,
    abi: adapterArt.abi as never,
    functionName: "pqcKeyStatus" as never,
    args: [operatorEvm] as never,
  })) as unknown as [boolean, number, Hex];
  const [registered, algorithmId, pubkey] = status;
  const expectedPubkey = toHex(operator.pqc.publicKey);
  if (!registered) throw new Error("adapter pqcKeyStatus: operator not registered");
  if (pubkey.toLowerCase() !== expectedPubkey.toLowerCase()) {
    throw new Error("adapter pqcKeyStatus: pubkey does not match the registered local keypair");
  }
  log(
    "deploy",
    `adapter verified against live precompiles: operator registered, algorithmId ${algorithmId}, pubkey ${operator.pqc.publicKey.length} bytes, byte-identical`,
  );

  state.windows.deploymentClosed = await closeWindow(operator, "deployment");
  saveState(state);
  log("deploy", `done: registry ${registry}, vulnerable ${vulnerable}, hardened ${hardened}, pqvault ${pqvault}`);
}

main().catch((err) => {
  console.error("[deploy] FAILED:", err instanceof Error ? err.message : err);
  process.exit(1);
});
