/**
 * 00 — Read-only on-chain status of the pipeline accounts on diana.
 * Broadcasts nothing. Run: node dist/status.js
 */
import { fetchEvmWindow } from "@qorechain/sdk";
import { REST } from "./config.js";
import {
  loadAccounts,
  log,
  nativeAccountExists,
  nativeBalanceUqor,
  probePqc,
  publicClient,
  resolveRegisteredPqc,
} from "./lib.js";

async function describe(label: string, cosmos: string, evm: string, localPubkey?: Uint8Array) {
  const pub = publicClient();
  const [exists, balance, pqc, evmBalance, evmNonce, window] = await Promise.all([
    nativeAccountExists(cosmos),
    nativeBalanceUqor(cosmos),
    probePqc(cosmos, localPubkey),
    pub.getBalance({ address: evm as `0x${string}` }),
    pub.getTransactionCount({ address: evm as `0x${string}` }),
    fetchEvmWindow({ rest: REST, address: cosmos }),
  ]);
  log("status", `${label}: ${cosmos} / ${evm}`);
  log("status", `  native account exists: ${exists}`);
  log("status", `  native balance: ${balance} uqor (${Number(balance) / 1e6} QOR)`);
  log(
    "status",
    `  PQC key registered: ${pqc.registered}` +
      (pqc.registered
        ? ` (algorithmId ${pqc.algorithmId}, pubkey ${pqc.pubkeyLength} bytes, matches local keypair: ${pqc.pubkeyMatchesLocal})`
        : ""),
  );
  log("status", `  EVM balance: ${evmBalance} wei, EVM nonce: ${evmNonce}`);
  log("status", `  EVM window: ${window.found ? JSON.stringify(window) : "none open"}`);
}

async function main(): Promise<void> {
  const { operator, accomplice, mnemonic } = await loadAccounts();
  // The operator's registered key may be a rotation keypair (post-A7),
  // not the canonical derivation — resolve it before describing.
  let operatorPubkey: Uint8Array = operator.pqc.publicKey;
  try {
    const resolved = await resolveRegisteredPqc(operator, mnemonic);
    operatorPubkey = resolved.keypair.publicKey;
    log("status", `operator registered key: ${resolved.which}`);
  } catch {
    log("status", "operator registered key: none of the known keypairs (see probe below)");
  }
  await describe("operator", operator.cosmos, operator.evm, operatorPubkey);
  await describe("accomplice", accomplice.cosmos, accomplice.evm, accomplice.pqc.publicKey);
}

main().catch((err) => {
  console.error("[status] FAILED:", err instanceof Error ? err.message : err);
  process.exit(1);
});
