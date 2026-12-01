/**
 * 01 — PQC key registration + accomplice funding.
 *
 * 1. Operator: MsgRegisterPQCKeyV2 with proof of possession, broadcast
 *    classical-signed (the chain's bootstrap exemption). Idempotent:
 *    skipped when the registered key already matches the local keypair.
 * 2. Operator -> accomplice: hybrid-signed bank send (creates the
 *    accomplice account on-chain).
 * 3. Accomplice: same registration as (1).
 * Every step is verified over REST before the script reports success.
 */
import { ACCOMPLICE_SEED_UQOR } from "./config.js";
import {
  bankSendMsg,
  loadAccounts,
  loadState,
  log,
  nativeAccountExists,
  nativeBalanceUqor,
  nativeBroadcast,
  probePqc,
  registerPqcMsg,
  saveState,
} from "./lib.js";

async function main(): Promise<void> {
  const state = loadState();
  state.accounts = state.accounts ?? {};
  const { operator, accomplice } = await loadAccounts();
  state.accounts.operator = { cosmos: operator.cosmos, evm: operator.evm };
  state.accounts.accomplice = { cosmos: accomplice.cosmos, evm: accomplice.evm };
  state.native = state.native ?? {};

  // 1. Operator registration
  const opBefore = await probePqc(operator.cosmos, operator.pqc.publicKey);
  if (opBefore.registered && opBefore.pubkeyMatchesLocal) {
    log("register", "operator PQC key already registered and matches local keypair — skipping");
  } else if (opBefore.registered) {
    throw new Error("operator has a DIFFERENT PQC key registered — refusing to proceed");
  } else {
    const result = await nativeBroadcast(operator, [registerPqcMsg(operator)], {
      signMode: "classical",
    });
    state.native.operatorRegistrationTx = result.transactionHash;
    log("register", `operator registration broadcast: ${result.transactionHash} (height ${result.height})`);
  }
  const opAfter = await probePqc(operator.cosmos, operator.pqc.publicKey);
  if (!opAfter.registered || !opAfter.pubkeyMatchesLocal) {
    throw new Error(`operator PQC verification failed: ${JSON.stringify(opAfter)}`);
  }
  log(
    "register",
    `operator PQC verified on-chain (algorithmId ${opAfter.algorithmId}, ${opAfter.pubkeyLength} bytes, possessionProven ${opAfter.possessionProven})`,
  );

  // 2. Seed the accomplice (hybrid bank send)
  if (await nativeAccountExists(accomplice.cosmos)) {
    log("register", "accomplice account already exists on-chain — skipping seed send");
  } else {
    const result = await nativeBroadcast(operator, [
      bankSendMsg(operator.cosmos, accomplice.cosmos, ACCOMPLICE_SEED_UQOR),
    ]);
    state.native.accompliceSeedTx = result.transactionHash;
    log("register", `accomplice seed send broadcast: ${result.transactionHash} (height ${result.height})`);
  }
  const accBalance = await nativeBalanceUqor(accomplice.cosmos);
  if (accBalance === 0n) throw new Error("accomplice still has zero balance after seed send");
  log("register", `accomplice balance verified: ${accBalance} uqor`);

  // 3. Accomplice registration
  const accBefore = await probePqc(accomplice.cosmos, accomplice.pqc.publicKey);
  if (accBefore.registered && accBefore.pubkeyMatchesLocal) {
    log("register", "accomplice PQC key already registered and matches — skipping");
  } else if (accBefore.registered) {
    throw new Error("accomplice has a DIFFERENT PQC key registered — refusing to proceed");
  } else {
    const result = await nativeBroadcast(accomplice, [registerPqcMsg(accomplice)], {
      signMode: "classical",
    });
    state.native.accompliceRegistrationTx = result.transactionHash;
    log("register", `accomplice registration broadcast: ${result.transactionHash} (height ${result.height})`);
  }
  const accAfter = await probePqc(accomplice.cosmos, accomplice.pqc.publicKey);
  if (!accAfter.registered || !accAfter.pubkeyMatchesLocal) {
    throw new Error(`accomplice PQC verification failed: ${JSON.stringify(accAfter)}`);
  }
  log("register", "accomplice PQC verified on-chain");
  saveState(state);
  log("register", "done");
}

main().catch((err) => {
  console.error("[register] FAILED:", err instanceof Error ? err.message : err);
  process.exit(1);
});
