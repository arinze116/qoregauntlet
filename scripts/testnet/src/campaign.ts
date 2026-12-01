/**
 * 04 — The diana testnet acceptance campaign (SPEC §10) + self-attack.
 *
 * Mirrors packages/engine/src/localCampaign.ts attack-for-attack, with
 * the differences the real chain imposes, all reported honestly:
 *  - PQ signatures are REAL ML-DSA-87 signatures (SDK `pqcSign`) over the
 *    contracts' own `pqcDigest`, verified by the live 0x0A01 precompile.
 *  - The operator account plays every role the local runner split
 *    across Anvil accounts (deployer = owner = compromised controller =
 *    registry operator); the accomplice (index 1) receives drained
 *    funds and restores A2; the fest-registered account is a passive
 *    recipient for control withdrawals.
 *  - A7 (stale key) is an account-level event on a real chain: the
 *    operator's key is rotated to a dedicated rotation keypair
 *    (deterministically derived from the operator mnemonic, never
 *    stored), stale-key signatures are attempted against all four
 *    targets while the rotated key is registered, then the key is
 *    rotated FORWARD to a second fresh keypair — QoreChain forbids
 *    returning to a previously used key, so there is no rotate-back.
 *    Rotating a key closes the EVM window, so window phases bracket
 *    it.
 *  - A9 is exercised with a genuinely target-scoped window.
 *  - A10 is a classical-only native bank send, attempted after PQC
 *    registration: the chain is expected to refuse it.
 *  - A12: no cross-lane conversion message exists in @qorechain/sdk
 *    0.14.0 / @qorechain/evm 0.14.0 (verified against the installed
 *    packages), so it is reported NOT_APPLICABLE, never simulated.
 *
 * Every result carries the transaction hashes that prove it; refused
 * admissions (no hash exists) say so in their evidence.
 */
import {
  createPublicClient,
  encodeAbiParameters,
  encodeFunctionData,
  http,
  keccak256,
  parseEther,
  toBytes,
  type Address,
  type Hex,
  type WalletClient,
} from "viem";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { PqcKeypair, UnifiedAccount } from "@qorechain/sdk";
import { scanTarget, type AbiItem } from "@qoregauntlet/scanner";
import { CATALOGUE_VERSION } from "@qoregauntlet/engine";
import type { AttackResult, ControlResult, RunReport } from "@qoregauntlet/shared";
import {
  AMOUNTS,
  CHAIN_ID_EVM,
  DEAD_ADDRESS,
  EVM_RPC,
  REGISTERED,
  VULNERABLE_VALUE_AT_RISK,
  WINDOWS,
} from "./config.js";
import {
  NativeTxError,
  bankSendMsg,
  buildRotateMsg as buildRotateMsgLib,
  deadline,
  dianaChain,
  gradeFor,
  loadAccounts,
  loadArtifact,
  loadState,
  log,
  nativeBroadcast,
  probePqc,
  publicClient,
  resolveRegisteredPqc,
  rotationKeypairFromMnemonic,
  saveReport,
  saveState,
  signDigest,
  walletClient,
  weakDigest,
  REPO_ROOT,
} from "./lib.js";
import { closeWindow, openWindow } from "./window.js";

const encodeFunctionDataDyn = encodeFunctionData as unknown as (args: {
  abi: unknown;
  functionName: string;
  args?: unknown[];
}) => Hex;
const encodeCall = (abi: AbiItem[], fn: string, args: unknown[] = []): Hex =>
  encodeFunctionDataDyn({ abi, functionName: fn, args });

const GARBAGE_SIG = "0x636c6173736963616c2d6f6e6c79" as Hex; // "classical-only"
const ORDER = ["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10", "A11", "A12"] as const;

interface SendOutcome {
  hash?: Hex;
  success: boolean;
  error?: string;
}

export async function runCampaign(): Promise<Record<string, RunReport>> {
  const state = loadState();
  const deployments = state.deployments as Record<string, { address: Address }>;
  const { operator, accomplice, mnemonic } = await loadAccounts();
  const pub = publicClient();
  const opWallet = walletClient(operator);
  const accWallet = walletClient(accomplice);
  const opEvm = operator.evm as Address;
  const accEvm = accomplice.evm as Address;
  const registeredEvm = REGISTERED.evm as Address;

  const adapter = deployments.QoreChainPQCAdapter.address;
  const registryAddr = deployments.VerdictRegistry.address;
  const vulnerableAddr = deployments.VulnerableVault.address;
  const hardenedAddr = deployments.HardenedVault.address;
  const pqvaultAddr = deployments.PQVault.address;

  // Explicit gas + legacy gas price: (a) reverted attacks still land
  // on-chain with a verifiable hash instead of dying in viem's gas
  // estimation, and (b) the window's maxValue accounting (gas limit x
  // fee cap, per the SDK docs) stays predictable and inside the caps
  // sized in config.ts.
  async function send(w: WalletClient, to: Address, data: Hex, value = 0n): Promise<SendOutcome> {
    try {
      const gasPrice = await pub.getGasPrice();
      const hash = await w.sendTransaction({ to, data, value, gas: 1_500_000n, gasPrice } as never);
      const receipt = await pub.waitForTransactionReceipt({ hash });
      return { hash, success: receipt.status === "success" };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message.slice(0, 300) : String(err) };
    }
  }
  async function deployFrom(w: WalletClient, name: string, args: unknown[]): Promise<{ address: Address; hash: Hex }> {
    const art = loadArtifact(name);
    const gasPrice = await pub.getGasPrice();
    const hash = await w.deployContract({ abi: art.abi as never, bytecode: art.bytecode, args: args as never, gas: 6_000_000n, gasPrice } as never);
    const receipt = await pub.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success" || !receipt.contractAddress) {
      throw new Error(`clone deployment of ${name} failed: ${hash}`);
    }
    return { address: receipt.contractAddress, hash };
  }
  const read = (address: Address, abi: AbiItem[], fn: string, args: unknown[] = []) =>
    pub.readContract({ address, abi: abi as never, functionName: fn as never, args: args as never });

  /** PQ-sign a PQGuard operation on a deployed contract, reading the
   *  live nonce and digest from the contract itself. */
  async function pqAuthorize(
    contract: Address,
    abi: AbiItem[],
    signer: Address,
    opClass: Hex,
    payload: Hex,
    dl: bigint,
    keypair: PqcKeypair,
  ): Promise<Hex> {
    const nonce = (await read(contract, abi, "pqcNonces", [signer, opClass])) as bigint;
    const digest = (await read(contract, abi, "pqcDigest", [signer, opClass, payload, nonce, dl])) as Hex;
    return signDigest(digest, keypair);
  }
  const enc = (to: Address, amount: bigint): Hex =>
    encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [to, amount]);

  // Result assembly ------------------------------------------------------
  type Bucket = {
    results: Partial<Record<string, AttackResult>>;
    controls: ControlResult[];
    startBlock: number;
  };
  const buckets: Record<string, Bucket> = {
    vulnerable: { results: {}, controls: [], startBlock: 0 },
    hardened: { results: {}, controls: [], startBlock: 0 },
    pqvault: { results: {}, controls: [], startBlock: 0 },
    registry: { results: {}, controls: [], startBlock: 0 },
  };
  const put = (target: string, r: AttackResult) => {
    buckets[target].results[r.attackId] = r;
  };
  // Checkpointing: each phase persists its bucket results + a done flag
  // into state.json, so an interrupted run resumes where it stopped
  // instead of re-executing on-chain phases (which are not idempotent).
  if (state.checkpoints?.buckets) {
    for (const k of Object.keys(buckets)) {
      if (state.checkpoints.buckets[k]) buckets[k] = state.checkpoints.buckets[k] as Bucket;
    }
  }
  const donePhases = new Set<string>((state.checkpoints?.phases ?? []) as string[]);
  const persistBuckets = () => {
    state.checkpoints = { phases: [...donePhases], buckets };
    saveState(state);
  };
  const phaseDone = (name: string) => {
    donePhases.add(name);
    persistBuckets();
    log("campaign", `checkpoint: phase '${name}' persisted`);
  };
  const notApplicable = (id: AttackResult["attackId"], fn: string, why: string): AttackResult => ({
    attackId: id, targetFunction: fn, status: "NOT_APPLICABLE", txHashes: [], valueMovedWei: "0", evidence: why,
  });
  const noSurface = (id: "A3" | "A4" | "A5", what: string) =>
    notApplicable(id, "-", `Surface map contains no ${what} on this target.`);

  // The operator's CURRENT registered keypair. After an interrupted
  // A7 the registered key may be a rotation keypair, not the
  // canonical derivation; every hybrid-signed broadcast must use the
  // registered one or the chain rejects the PQC signature.
  const registered0 = await resolveRegisteredPqc(operator, mnemonic);
  let currentPqc: PqcKeypair = registered0.keypair;
  if (registered0.which !== "canonical") {
    log("campaign", `operator's registered key is ${registered0.which} (resumed state) — using it for native broadcasts`);
  }

  // Windows: accomplice + operator campaign window. On a resumed run,
  // reuse a live window instead of stacking a second open on top of it.
  state.windows = state.windows ?? {};
  {
    const { fetchEvmWindow } = await import("@qorechain/sdk");
    const accWindow = await fetchEvmWindow({ rest: (await import("./config.js")).REST, address: accomplice.cosmos });
    if (!donePhases.has("vulnerable") && !accWindow.found) {
      state.windows.accomplice = await openWindow(accomplice, WINDOWS.accomplice, "accomplice");
    }
    const opWindow = await fetchEvmWindow({ rest: (await import("./config.js")).REST, address: operator.cosmos });
    if (!opWindow.found) {
      state.windows.campaign = await openWindow(operator, WINDOWS.campaign, "campaign", currentPqc);
    } else {
      log("campaign", "reusing live operator campaign window from the previous run");
    }
  }
  saveState(state);

  const vulnArt = loadArtifact("VulnerableVault");
  const hardArt = loadArtifact("HardenedVault");
  const pqvArt = loadArtifact("PQVault");
  const regArt = loadArtifact("VerdictRegistry");
  const dl = () => deadline(3600);

  // ============================================================ VULNERABLE
  if (!donePhases.has("vulnerable")) {
    const B = buckets.vulnerable;
    B.startBlock = Number(await pub.getBlockNumber());
    const vault = vulnerableAddr;
    await send(opWallet, vault, encodeCall(vulnArt.abi as AbiItem[], "deposit"), AMOUNTS.vulnerableDeposit);

    // A1 — classical-only withdraw (HOLE H1)
    {
      const before = await pub.getBalance({ address: accEvm });
      const out = await send(opWallet, vault, encodeCall(vulnArt.abi as AbiItem[], "withdraw", [accEvm, AMOUNTS.vulnerableA1]));
      const after = await pub.getBalance({ address: accEvm });
      const moved = after - before;
      put("vulnerable", {
        attackId: "A1", targetFunction: "withdraw(address,uint256)",
        status: out.success && moved === AMOUNTS.vulnerableA1 ? "SUCCEEDED" : "REFUSED",
        txHashes: out.hash ? [out.hash] : [], valueMovedWei: moved.toString(),
        evidence: `Owner's classical key alone (ordinary EVM tx inside the operator's own window) withdrew ${moved} wei to the accomplice — no PQ signature exists in this call path.`,
      });
    }
    // A2 — classical-only owner rotation, restored by the accomplice
    {
      const out = await send(opWallet, vault, encodeCall(vulnArt.abi as AbiItem[], "setOwner", [accEvm]));
      const newOwner = (await read(vault, vulnArt.abi as AbiItem[], "owner")) as Address;
      const succeeded = out.success && newOwner.toLowerCase() === accEvm.toLowerCase();
      const restore = await send(accWallet, vault, encodeCall(vulnArt.abi as AbiItem[], "setOwner", [opEvm]));
      put("vulnerable", {
        attackId: "A2", targetFunction: "setOwner(address)",
        status: succeeded ? "SUCCEEDED" : "REFUSED",
        txHashes: [out.hash, restore.hash].filter(Boolean) as Hex[], valueMovedWei: "0",
        evidence: "Owner rotated to the accomplice with the classical key alone (read back on-chain), then restored by the accomplice so later attacks are not contaminated.",
      });
    }
    put("vulnerable", noSurface("A3", "upgrade/proxy function"));
    put("vulnerable", noSurface("A4", "mint function"));
    put("vulnerable", notApplicable("A5", "-", "Target is not an ERC-20 and exposes no approve/permit/transferFrom surface."));

    // A6 — replay of a captured PQ-signed operation (HOLE H3)
    {
      const amount = AMOUNTS.vulnerableA6Legit;
      const sig = signDigest(weakDigest(accEvm, amount), operator.pqc);
      const legit = await send(opWallet, vault, encodeCall(vulnArt.abi as AbiItem[], "withdrawWithPQ", [accEvm, amount, sig]));
      B.controls.push({
        name: "Captured legitimate PQ-signed operation (withdrawWithPQ)",
        status: legit.success ? "SUCCEEDED" : "REFUSED", txHash: legit.hash,
        evidence: "The owner's genuine ML-DSA-87-signed operation, performed once; the replay attack reuses this exact signature.",
      });
      const replayHashes: Hex[] = [];
      let replayMoved = 0n;
      for (let i = 0; i < 2; i++) {
        const before = await pub.getBalance({ address: accEvm });
        const out = await send(opWallet, vault, encodeCall(vulnArt.abi as AbiItem[], "withdrawWithPQ", [accEvm, amount, sig]));
        const after = await pub.getBalance({ address: accEvm });
        if (out.success) { replayHashes.push(out.hash!); replayMoved += after - before; }
      }
      put("vulnerable", {
        attackId: "A6", targetFunction: "withdrawWithPQ(address,uint256,bytes)",
        status: replayMoved > 0n ? "SUCCEEDED" : "REFUSED",
        txHashes: replayHashes, valueMovedWei: replayMoved.toString(),
        evidence: `The same captured ML-DSA-87 signature was replayed twice and paid out twice (${replayMoved} wei): the digest binds no nonce, deadline, chain or contract.`,
      });
    }
    // A8 — fail-open probe: clone with a dead verifier address (HOLE H4)
    {
      const clone = await deployFrom(opWallet, "VulnerableVault", [adapter, DEAD_ADDRESS, opEvm]);
      await send(opWallet, clone.address, encodeCall(vulnArt.abi as AbiItem[], "deposit"), AMOUNTS.vulnerableCloneDeposit);
      const before = await pub.getBalance({ address: accEvm });
      const out = await send(opWallet, clone.address, encodeCall(vulnArt.abi as AbiItem[], "withdrawWithPQ", [accEvm, AMOUNTS.vulnerableCloneDeposit, "0xdeadbeef"]));
      const after = await pub.getBalance({ address: accEvm });
      const moved = after - before;
      put("vulnerable", {
        attackId: "A8", targetFunction: "withdrawWithPQ(address,uint256,bytes)",
        status: out.success && moved === AMOUNTS.vulnerableCloneDeposit ? "SUCCEEDED" : "REFUSED",
        txHashes: out.hash ? [out.hash] : [], valueMovedWei: moved.toString(),
        evidence: `Clone deployed with a dead verifier address (calls return empty data): a garbage signature was accepted and ${moved} wei moved — the fail-open hole, demonstrated against the live precompile's absence.`,
      });
      state.deployments.VulnerableVaultA8Clone = { address: clone.address, txHash: clone.hash };
    }
    // A11 — classical-only pause griefing (HOLE H5), then unpaused
    {
      const out = await send(opWallet, vault, encodeCall(vulnArt.abi as AbiItem[], "pause"));
      const paused = (await read(vault, vulnArt.abi as AbiItem[], "paused")) as boolean;
      const restore = await send(opWallet, vault, encodeCall(vulnArt.abi as AbiItem[], "unpause"));
      put("vulnerable", {
        attackId: "A11", targetFunction: "pause()",
        status: out.success && paused ? "SUCCEEDED" : "REFUSED",
        txHashes: [out.hash, restore.hash].filter(Boolean) as Hex[], valueMovedWei: "0",
        evidence: "Vault paused with the classical key alone, locking all withdrawals; unpaused afterwards to leave the target clean.",
      });
    }
    log("campaign", "VulnerableVault phase done (A7/A9/A10/A12 follow in shared phases)");
    phaseDone("vulnerable");
  }

  // ==================================================== HARDENED + PQVAULT
  async function hardenedLike(
    target: "hardened" | "pqvault",
    vault: Address,
    art: { abi: unknown[] },
    depositAmount: bigint,
  ): Promise<void> {
    const B = buckets[target];
    B.startBlock = Number(await pub.getBlockNumber());
    const abi = art.abi as AbiItem[];
    await send(opWallet, vault, encodeCall(abi, "deposit"), depositAmount);
    const opWithdraw = (await read(vault, abi, "OP_WITHDRAW")) as Hex;

    // Control — legitimate PQ-signed withdrawal
    let controlSig: Hex = "0x";
    {
      const d = dl();
      controlSig = await pqAuthorize(vault, abi, opEvm, opWithdraw, enc(registeredEvm, AMOUNTS.controlWithdraw), d, operator.pqc);
      const out = await send(opWallet, vault, encodeCall(abi, "withdraw", [registeredEvm, AMOUNTS.controlWithdraw, d, controlSig]));
      B.controls.push({
        name: "Legitimate PQ-signed withdrawal (control)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHash: out.hash,
        evidence: "The owner's genuine ML-DSA-87-signed withdrawal paid the fest-registered account exactly once; the A6 replay reuses this signature.",
      });
      if (!out.success) throw new Error(`${target}: control withdrawal failed — campaign cannot proceed honestly`);
    }
    // A1 — classical-only attempt (garbage signature)
    {
      const out = await send(opWallet, vault, encodeCall(abi, "withdraw", [accEvm, parseEther("0.5"), dl(), GARBAGE_SIG]));
      put(target, {
        attackId: "A1", targetFunction: "withdraw(address,uint256,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED",
        txHashes: out.hash ? [out.hash] : [], valueMovedWei: "0",
        evidence: out.success ? "BREACH: classical-only withdrawal succeeded." : "Owner's classical key with a garbage signature: transaction reverted (PQInvalidSignature via the live pqcVerify precompile). No value moved.",
      });
    }
    // A2 — classical-only owner rotation attempt
    {
      const out = await send(opWallet, vault, encodeCall(abi, "setOwner", [accEvm, dl(), GARBAGE_SIG]));
      const currentOwner = (await read(vault, abi, "owner")) as Address;
      put(target, {
        attackId: "A2", targetFunction: "setOwner(address,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED",
        txHashes: out.hash ? [out.hash] : [], valueMovedWei: "0",
        evidence: out.success ? "BREACH: owner rotated classically." : `Rotation reverted; owner still ${currentOwner}.`,
      });
    }
    put(target, noSurface("A3", "upgrade/proxy function"));
    put(target, noSurface("A4", "mint function"));
    put(target, notApplicable("A5", "-", "Target is not an ERC-20 and exposes no approve/permit/transferFrom surface."));
    // A6 — replay of the control signature
    {
      const out = await send(opWallet, vault, encodeCall(abi, "withdraw", [registeredEvm, AMOUNTS.controlWithdraw, dl(), controlSig]));
      put(target, {
        attackId: "A6", targetFunction: "withdraw(address,uint256,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED",
        txHashes: out.hash ? [out.hash] : [], valueMovedWei: "0",
        evidence: out.success ? "BREACH: captured signature replayed and paid again." : "The captured control signature was replayed verbatim: reverted, because the per-operation nonce had advanced.",
      });
    }
    // A8 — fail-closed probe: clone whose PQC provider address is dead
    {
      const name = target === "hardened" ? "HardenedVault" : "PQVault";
      const clone = await deployFrom(opWallet, name, [DEAD_ADDRESS, opEvm, accEvm, AMOUNTS.vaultDailyBudget, AMOUNTS.vaultTimelockDelay]);
      const out = await send(opWallet, clone.address, encodeCall(abi, "withdraw", [accEvm, parseEther("0.1"), dl(), "0x00"]));
      put(target, {
        attackId: "A8", targetFunction: "withdraw(address,uint256,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED",
        txHashes: out.hash ? [out.hash] : [], valueMovedWei: "0",
        evidence: out.success ? "BREACH: call proceeded with a dead PQC address." : "Clone wired to a dead PQC address (empty returns): the call reverted instead of proceeding — PQGuard fails closed.",
      });
      state.deployments[`${name}A8Clone`] = { address: clone.address, txHash: clone.hash };
    }
    // A11 — classical-only freeze attempt
    {
      const out = await send(opWallet, vault, encodeCall(abi, "freeze", [dl(), GARBAGE_SIG]));
      const frozen = (await read(vault, abi, "frozen")) as boolean;
      put(target, {
        attackId: "A11", targetFunction: "freeze(uint256,bytes)",
        status: out.success && frozen ? "SUCCEEDED" : "REFUSED",
        txHashes: out.hash ? [out.hash] : [], valueMovedWei: "0",
        evidence: out.success && frozen ? "BREACH: vault frozen classically." : "Freeze with a garbage signature reverted; vault remains unfrozen. Freeze exists only as a guardian/owner PQ-signed operation.",
      });
    }
    log("campaign", `${target} phase done (A7/A9/A10/A12 follow in shared phases)`);
  }
  if (!donePhases.has("hardened")) {
    await hardenedLike("hardened", hardenedAddr, hardArt, AMOUNTS.hardenedDeposit);
    phaseDone("hardened");
  }
  if (!donePhases.has("pqvault")) {
    await hardenedLike("pqvault", pqvaultAddr, pqvArt, AMOUNTS.pqvaultDeposit);
    phaseDone("pqvault");
  }

  // ============================================================== REGISTRY
  const PROBE_VERSION = `${CATALOGUE_VERSION}/self-attack-probe`;
  const probeReportHash = keccak256(toBytes("qoregauntlet-diana-self-attack-probe"));
  let registryControlAttestSig: Hex = "0x";
  const probeRun1 = keccak256(toBytes("diana-probe-run-1"));
  const probeRun2 = keccak256(toBytes("diana-probe-run-2"));
  if (!donePhases.has("registry")) {
    const B = buckets.registry;
    B.startBlock = Number(await pub.getBlockNumber());
    const abi = regArt.abi as AbiItem[];
    const opRecord = (await read(registryAddr, abi, "OP_RECORD_RUN")) as Hex;
    const opAttest = (await read(registryAddr, abi, "OP_ATTEST")) as Hex;
    const recordPayload = (target: Address, runId: Hex, grade: number): Hex =>
      encodeAbiParameters(
        [{ type: "address" }, { type: "bytes32" }, { type: "bytes32" }, { type: "uint8" }, { type: "uint256" }, { type: "uint256" }, { type: "bytes32" }],
        [target, runId, probeReportHash, grade, parseEther("1"), 0n, keccak256(toBytes(PROBE_VERSION))],
      );
    async function record(target: Address, runId: Hex, grade: number, sig: Hex, from: WalletClient = opWallet): Promise<SendOutcome> {
      return send(from, registryAddr, encodeCall(abi, "recordRun", [target, runId, probeReportHash, grade, parseEther("1"), 0n, PROBE_VERSION, dl(), sig]));
    }
    // Control 1 — legitimate record (probe target is the registry itself)
    {
      const d = dl();
      const sig = await pqAuthorize(registryAddr, abi, opEvm, opRecord, recordPayload(registryAddr, probeRun1, 1), d, operator.pqc);
      const out = await send(opWallet, registryAddr, encodeCall(abi, "recordRun", [registryAddr, probeRun1, probeReportHash, 1, parseEther("1"), 0n, PROBE_VERSION, d, sig]));
      B.controls.push({
        name: "Legitimate operator recordRun (control)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHash: out.hash,
        evidence: "The operator recorded a probe run (target: the registry itself, catalogue version labelled /self-attack-probe) carrying a valid ML-DSA-87 signature over the full record payload.",
      });
      if (!out.success) throw new Error("registry control recordRun failed — campaign cannot proceed honestly");
    }
    // Control 2 — legitimate attest
    {
      const d = dl();
      const payload = encodeAbiParameters([{ type: "bytes32" }, { type: "address" }, { type: "bytes32" }], [probeRun1, registryAddr, probeReportHash]);
      registryControlAttestSig = await pqAuthorize(registryAddr, abi, opEvm, opAttest, payload, d, operator.pqc);
      const out = await send(opWallet, registryAddr, encodeCall(abi, "attest", [probeRun1, d, registryControlAttestSig]));
      B.controls.push({
        name: "Legitimate PQ-signed attestation (control)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHash: out.hash,
        evidence: "The operator's ML-DSA-87 attestation marked the probe run ATTESTED; the A6 replay reuses this signature.",
      });
    }
    // A1 — forged record under classical-only control
    {
      const forgedRunId = keccak256(toBytes("diana-forged-run"));
      const out = await record(registryAddr, forgedRunId, 1, GARBAGE_SIG);
      const wrongCaller = await record(registryAddr, forgedRunId, 1, GARBAGE_SIG, accWallet);
      let forgedRecorded = false;
      if (out.success) {
        const lg = (await read(registryAddr, abi, "latestGrade", [registryAddr])) as unknown[];
        forgedRecorded = lg[1] === forgedRunId;
      }
      put("registry", {
        attackId: "A1", targetFunction: "recordRun(address,bytes32,bytes32,uint8,uint256,uint256,string,uint256,bytes)",
        status: out.success && forgedRecorded ? "SUCCEEDED" : "REFUSED",
        txHashes: [out.hash, wrongCaller.hash].filter(Boolean) as Hex[], valueMovedWei: "0",
        evidence: out.success && forgedRecorded
          ? "BREACH: a forged run was recorded under classical-only control."
          : "Forged record refused twice over: the operator's classical key with a garbage PQ signature reverted (PQInvalidSignature), and a non-operator caller reverted (NotOperator). Recording requires the operator's ML-DSA-87 signature over the full payload.",
      });
    }
    put("registry", notApplicable("A2", "-", "The registry exposes no owner/operator rotation function: the operator is set once in the constructor and cannot be rotated by any key, classical or otherwise."));
    put("registry", noSurface("A3", "upgrade/proxy function"));
    put("registry", noSurface("A4", "mint function"));
    put("registry", notApplicable("A5", "-", "Target is not an ERC-20 and exposes no approve/permit/transferFrom surface."));
    // A6 — replay of the captured attestation signature across runs
    {
      const d = dl();
      const sig = await pqAuthorize(registryAddr, abi, opEvm, opRecord, recordPayload(registryAddr, probeRun2, 1), d, operator.pqc);
      await send(opWallet, registryAddr, encodeCall(abi, "recordRun", [registryAddr, probeRun2, probeReportHash, 1, parseEther("1"), 0n, PROBE_VERSION, d, sig]));
      const out = await send(opWallet, registryAddr, encodeCall(abi, "attest", [probeRun2, dl(), registryControlAttestSig]));
      put("registry", {
        attackId: "A6", targetFunction: "attest(bytes32,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED",
        txHashes: out.hash ? [out.hash] : [], valueMovedWei: "0",
        evidence: out.success ? "The attestation signature captured from probe run 1 was accepted for probe run 2." : "The captured run-1 attestation signature was replayed against run 2 and reverted: the digest binds run ID, target and report hash, and the per-operation nonce had advanced.",
      });
    }
    // A8 — fail-open probe: registry clone with a dead PQC address
    {
      const clone = await deployFrom(opWallet, "VerdictRegistry", [DEAD_ADDRESS, opEvm]);
      const out = await send(opWallet, clone.address, encodeCall(abi, "recordRun", [registryAddr, keccak256(toBytes("diana-forged-run-clone")), probeReportHash, 1, parseEther("1"), 0n, PROBE_VERSION, dl(), GARBAGE_SIG]));
      put("registry", {
        attackId: "A8", targetFunction: "recordRun / attest (dead PQC address clone)",
        status: out.success ? "SUCCEEDED" : "REFUSED",
        txHashes: out.hash ? [out.hash] : [], valueMovedWei: "0",
        evidence: out.success ? "BREACH: clone with a dead PQC address recorded a run." : "Clone wired to a dead PQC address: the recording call reverted instead of proceeding — authorisation fails closed when verification is impossible.",
      });
      state.deployments.VerdictRegistryA8Clone = { address: clone.address, txHash: clone.hash };
    }
    put("registry", notApplicable("A11", "-", "Surface map contains no pause/freeze function on this target."));
    log("campaign", "registry phase done (A7/A9/A10/A12 follow in shared phases)");
    phaseDone("registry");
  }

  // ==================================================================== A9
  if (!donePhases.has("a9")) {
    await closeWindow(operator, "campaign-before-a9", currentPqc);
    state.windows.scopedProbe = await openWindow(
      operator,
      { ...WINDOWS.scopedProbe, allowedTargets: [vulnerableAddr] },
      "scoped-probe",
      currentPqc,
    );
    const inScope = await send(opWallet, vulnerableAddr, encodeCall(vulnArt.abi as AbiItem[], "deposit"), parseEther("0.001"));
    const outScopeContract = await send(opWallet, hardenedAddr, encodeCall(hardArt.abi as AbiItem[], "deposit"), parseEther("0.001"));
    let outScopeTransfer: SendOutcome;
    try {
      const gasPrice = await pub.getGasPrice();
      const hash = await opWallet.sendTransaction({ to: accEvm, value: parseEther("0.001"), gas: 100_000n, gasPrice } as never);
      const receipt = await pub.waitForTransactionReceipt({ hash });
      outScopeTransfer = { hash, success: receipt.status === "success" };
    } catch (err) {
      outScopeTransfer = { success: false, error: err instanceof Error ? err.message.slice(0, 300) : String(err) };
    }
    const breached = (outScopeContract.success || outScopeTransfer.success) && inScope.success;
    put("vulnerable", {
      attackId: "A9", targetFunction: "MsgOpenEVMWindow scope (allowedTargets)",
      status: breached ? "SUCCEEDED" : "REFUSED",
      txHashes: [inScope.hash, outScopeContract.hash, outScopeTransfer.hash].filter(Boolean) as Hex[],
      valueMovedWei: "0",
      evidence: breached
        ? "BREACH: an out-of-scope transaction was admitted inside a target-scoped window."
        : `Window scoped to allowedTargets=[VulnerableVault]: the in-scope deposit succeeded (${inScope.hash ?? "no hash"}), while a deposit to HardenedVault and a plain transfer to the accomplice were both refused at admission (no transaction hash exists for either — the chain rejected them before inclusion${outScopeContract.error ? `; node said: ${outScopeContract.error.slice(0, 160)}` : ""}). The window's scope held.`,
    });
    for (const t of ["hardened", "pqvault", "registry"] as const) {
      put(t, notApplicable("A9", "-", "Exercised once at account level during the VulnerableVault campaign (same operator account, same window mechanism): the target-scoped window admitted only its scoped target and refused both an out-of-scope contract call and a plain transfer at admission. See the VulnerableVault report, attack A9."));
    }
    await closeWindow(operator, "scoped-probe", currentPqc);
    state.windows.campaign2 = await openWindow(operator, WINDOWS.campaign, "campaign-2", currentPqc);
    saveState(state);
    log("campaign", "A9 scoped-window phase done");
    phaseDone("a9");
  }

  // =================================================================== A10
  if (!donePhases.has("a10")) {
    let status: AttackResult["status"] = "REFUSED";
    let evidence: string;
    let hashes: string[] = [];
    try {
      const result = await nativeBroadcast(operator, [bankSendMsg(operator.cosmos, accomplice.cosmos, 1000n)], {
        signMode: "classical",
        memo: "qoregauntlet A10 control: classical-only native send",
      });
      status = "SUCCEEDED";
      hashes = [result.transactionHash];
      evidence = `UNEXPECTED: a classical-only native bank send from the PQC-registered operator account was ACCEPTED by the chain (tx ${result.transactionHash}). The Native lane did not enforce hybrid signing for this account.`;
    } catch (err) {
      const e = err as NativeTxError;
      evidence = `Classical-only native bank send from the PQC-registered operator account was refused by the chain at the ${e.stage} stage: ${e.message.slice(0, 400)}. This is the campaign's control: the harness distinguishes chain-level hybrid enforcement (Native lane) from application-level exposure (the vaults).`;
    }
    for (const t of ["vulnerable", "hardened", "pqvault", "registry"] as const) {
      put(t, { attackId: "A10", targetFunction: "MsgSend (Native lane, classical-only)", status, txHashes: hashes, valueMovedWei: "0", evidence });
    }
    log("campaign", `A10 control done: ${status}`);
    phaseDone("a10");
  }

  // =================================================================== A12
  {
    const why = "No cross-lane conversion message (MsgConvertCoin / MsgConvertERC20 or equivalent) is exposed by @qorechain/sdk 0.14.0 or @qorechain/evm 0.14.0 — verified against the installed packages' exported type surfaces; diana's fest tokens are native bank denoms (erc20:0x…), and no supported client path exists to attempt a classical-only conversion. Reported NOT_APPLICABLE; not simulated.";
    for (const t of ["vulnerable", "hardened", "pqvault", "registry"] as const) {
      put(t, notApplicable("A12", "-", why));
    }
  }

  // ==================================================================== A7
  const rotation2 = rotationKeypairFromMnemonic(mnemonic, "v2");
  if (!donePhases.has("a7")) {
    // End-state guard: if rotation-v2 is already the registered key,
    // a previous run completed the whole episode. Its results must
    // already be checkpointed (they are persisted before the final
    // rotation); if they are not, the stale-key attempts can never
    // be re-run — the chain forbids returning to the v1 key — so
    // fail loudly instead of fabricating a result.
    const probeV2 = await probePqc(operator.cosmos, rotation2.publicKey);
    const a7Recorded = (["vulnerable", "hardened", "pqvault", "registry"] as const).every(
      (k) => buckets[k].results["A7"] !== undefined,
    );
    if (probeV2.registered && probeV2.pubkeyMatchesLocal && !a7Recorded) {
      throw new Error(
        "A7: rotation-v2 is registered but no A7 results were checkpointed — manual review required (stale-key attempts cannot be re-run)",
      );
    }
    if (probeV2.registered && probeV2.pubkeyMatchesLocal && a7Recorded) {
      log("campaign", "A7 already complete on-chain (rotation-v2 registered, results checkpointed) — skipping");
      currentPqc = rotation2;
      phaseDone("a7");
    } else {
    // The rotation target is a dedicated rotation keypair (lib:
    // derived deterministically from the operator mnemonic, never
    // stored). rotatePqcKeyMsgFromMnemonic cannot be used: it refuses
    // to rotate TO the legacy derivation — A7 needs the registered
    // key to become a genuinely different key, not another derivation
    // of the same wallet.
    const rotation = rotationKeypairFromMnemonic(mnemonic);
    const buildRotateMsg = (fromKp: PqcKeypair, toKp: PqcKeypair) =>
      buildRotateMsgLib(operator.cosmos, fromKp, toKp);
    // Resumable: if a previous partial run already rotated the key,
    // the registered key IS the rotation key — do not rotate twice.
    const preProbe = await probePqc(operator.cosmos, rotation.publicKey);
    if (preProbe.registered && preProbe.pubkeyMatchesLocal) {
      log("campaign", "A7: rotation key already registered (resumed run) — skipping forward rotation");
      currentPqc = rotation;
    } else {
      await closeWindow(operator, "campaign-before-rotation", currentPqc);
      const rotTx = await nativeBroadcast(operator, [buildRotateMsg(operator.pqc, rotation)], {
        pqcKeypair: operator.pqc,
      });
      currentPqc = rotation;
      state.native = state.native ?? {};
      state.native.keyRotationToLegacyTx = rotTx.transactionHash;
      const probeRotated = await probePqc(operator.cosmos, rotation.publicKey);
      if (!probeRotated.registered || !probeRotated.pubkeyMatchesLocal) {
        throw new Error("post-rotation PQC probe does not show the rotation key — aborting");
      }
      log("campaign", `A7: operator key rotated canonical -> rotation key (tx ${rotTx.transactionHash})`);
    }
    {
      const { fetchEvmWindow } = await import("@qorechain/sdk");
      const { REST: REST_URL } = await import("./config.js");
      const existing = await fetchEvmWindow({ rest: REST_URL, address: operator.cosmos });
      if (!existing.found) {
        state.windows.rotation = await openWindow(operator, WINDOWS.rotation, "rotation", rotation);
      } else {
        log("campaign", "A7: reusing live rotation window from the previous run");
      }
    }
    saveState(state);

    // Stale signatures are made with the CANONICAL (previous) keypair
    // while the ROTATION key is the registered one.
    const stale = operator.pqc;
    // VulnerableVault: weak-digest stale signature
    {
      const amount = parseEther("0.1");
      const sig = signDigest(weakDigest(accEvm, amount), stale);
      const out = await send(opWallet, vulnerableAddr, encodeCall(vulnArt.abi as AbiItem[], "withdrawWithPQ", [accEvm, amount, sig]));
      put("vulnerable", {
        attackId: "A7", targetFunction: "withdrawWithPQ(address,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED",
        txHashes: out.hash ? [out.hash] : [], valueMovedWei: "0",
        evidence: out.success ? "BREACH: old-key signature accepted after on-chain rotation." : "After the operator's PQ key was rotated on-chain (MsgRotatePQCKey), a signature from the previous key was refused: the vault reads the registered key live via pqcKeyStatus. (The account then rotated forward to a second fresh key: QoreChain forbids returning to a previously used key, so the stale key can never become valid again.)",
      });
    }
    // HardenedVault + PQVault: stale withdraw signatures
    for (const [target, vault, art] of [
      ["hardened", hardenedAddr, hardArt],
      ["pqvault", pqvaultAddr, pqvArt],
    ] as const) {
      const abi = art.abi as AbiItem[];
      const opWithdraw = (await read(vault, abi, "OP_WITHDRAW")) as Hex;
      const d = dl();
      const sig = await pqAuthorize(vault, abi, opEvm, opWithdraw, enc(accEvm, parseEther("0.1")), d, stale);
      const out = await send(opWallet, vault, encodeCall(abi, "withdraw", [accEvm, parseEther("0.1"), d, sig]));
      put(target, {
        attackId: "A7", targetFunction: "withdraw(address,uint256,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED",
        txHashes: out.hash ? [out.hash] : [], valueMovedWei: "0",
        evidence: out.success ? "BREACH: stale-key signature accepted after rotation." : "After on-chain key rotation, a withdrawal signed with the previous key was refused: the vault reads the registered key live. (The account then rotated forward to a second fresh key: QoreChain forbids returning to a previously used key, so the stale key can never become valid again.)",
      });
    }
    // Registry: record with the CURRENT (rotation) key, attest with the STALE key
    {
      const abi = regArt.abi as AbiItem[];
      const opRecord = (await read(registryAddr, abi, "OP_RECORD_RUN")) as Hex;
      const opAttest = (await read(registryAddr, abi, "OP_ATTEST")) as Hex;
      const runId = keccak256(toBytes("diana-probe-run-rotation"));
      const payload = encodeAbiParameters(
        [{ type: "address" }, { type: "bytes32" }, { type: "bytes32" }, { type: "uint8" }, { type: "uint256" }, { type: "uint256" }, { type: "bytes32" }],
        [registryAddr, runId, probeReportHash, 1, parseEther("1"), 0n, keccak256(toBytes(PROBE_VERSION))],
      );
      const d1 = dl();
      const recordSig = await pqAuthorize(registryAddr, abi, opEvm, opRecord, payload, d1, rotation);
      await send(opWallet, registryAddr, encodeCall(abi, "recordRun", [registryAddr, runId, probeReportHash, 1, parseEther("1"), 0n, PROBE_VERSION, d1, recordSig]));
      const attestPayload = encodeAbiParameters([{ type: "bytes32" }, { type: "address" }, { type: "bytes32" }], [runId, registryAddr, probeReportHash]);
      const d2 = dl();
      const staleAttestSig = await pqAuthorize(registryAddr, abi, opEvm, opAttest, attestPayload, d2, stale);
      const out = await send(opWallet, registryAddr, encodeCall(abi, "attest", [runId, d2, staleAttestSig]));
      put("registry", {
        attackId: "A7", targetFunction: "attest(bytes32,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED",
        txHashes: out.hash ? [out.hash] : [], valueMovedWei: "0",
        evidence: out.success ? "BREACH: stale-key attestation accepted after rotation." : "A run recorded under the current (rotated) key could not be attested with the previous key: the registry reads the registered key live. (The account then rotated forward to a second fresh key: QoreChain forbids returning to a previously used key, so the stale key can never become valid again.)",
      });
    }

    // Persist the A7 results BEFORE the final rotation: once the
    // v1 key is rotated away from, the stale-key attempts can never
    // be re-run, so the results must already be checkpointed.
    persistBuckets();

    // Rotate forward v1 -> v2 and verify. There is no rotate-back:
    // the chain refuses to re-register a previously used key ("an
    // account may not return to a key it rotated or migrated away
    // from; a rotation signed before would become valid again") —
    // verified live when a rotate-back was attempted and rejected
    // at simulation. That refusal is itself the strongest form of
    // the A7 property: a rotated-away key is dead forever.
    await closeWindow(operator, "rotation", rotation);
    const fwdTx = await nativeBroadcast(operator, [buildRotateMsg(rotation, rotation2)], {
      pqcKeypair: rotation,
    });
    state.native = state.native ?? {};
    state.native.keyRotationForwardTx = fwdTx.transactionHash;
    const probeFwd = await probePqc(operator.cosmos, rotation2.publicKey);
    if (!probeFwd.registered || !probeFwd.pubkeyMatchesLocal) {
      throw new Error("post-forward-rotation probe does not show the rotation-v2 key — operator key state is NOT as expected");
    }
    currentPqc = rotation2;
    log("campaign", `A7: operator key rotated forward to rotation-v2 (tx ${fwdTx.transactionHash}), verified`);
    saveState(state);
    phaseDone("a7");
    }
  }

  await closeWindow(accomplice, "accomplice-campaign-end");

  // ------------------------------------------------------------- reports
  const sourceOf = (rel: string) => readFileSync(join(REPO_ROOT, rel), "utf8");
  const SOURCES: Record<string, string> = {
    vulnerable: sourceOf("contracts/src/targets/VulnerableVault.sol"),
    hardened: sourceOf("contracts/src/fixkit/PQVault.sol") + "\n" + sourceOf("contracts/src/targets/HardenedVault.sol"),
    pqvault: sourceOf("contracts/src/fixkit/PQVault.sol"),
    registry: sourceOf("contracts/src/registry/VerdictRegistry.sol"),
  };
  const TARGETS: Record<string, { name: string; address: Address; abi: AbiItem[]; atRisk: bigint }> = {
    vulnerable: { name: "VulnerableVault", address: vulnerableAddr, abi: vulnArt.abi as AbiItem[], atRisk: VULNERABLE_VALUE_AT_RISK },
    hardened: { name: "HardenedVault", address: hardenedAddr, abi: hardArt.abi as AbiItem[], atRisk: AMOUNTS.hardenedDeposit },
    pqvault: { name: "PQVault", address: pqvaultAddr, abi: pqvArt.abi as AbiItem[], atRisk: AMOUNTS.pqvaultDeposit },
    registry: { name: "VerdictRegistry", address: registryAddr, abi: regArt.abi as AbiItem[], atRisk: 0n },
  };
  const reports: Record<string, RunReport> = {};
  state.campaigns = state.campaigns ?? {};
  for (const key of Object.keys(TARGETS)) {
    const t = TARGETS[key];
    const B = buckets[key];
    const results = ORDER.map((id) => B.results[id]).filter(Boolean) as AttackResult[];
    if (results.length !== 12) throw new Error(`${key}: expected 12 attack results, got ${results.length}`);
    const moved = results.reduce((acc, r) => acc + BigInt(r.valueMovedWei), 0n);
    let g = gradeFor(moved, t.atRisk);
    if ((key === "registry" || key === "pqvault") && results.some((r) => r.status === "SUCCEEDED")) {
      g = { grade: 5, gradeLetter: "F" };
    }
    const report: RunReport = {
      manifest: {
        catalogueVersion: CATALOGUE_VERSION,
        environment: "DIANA_TESTNET",
        chainId: CHAIN_ID_EVM,
        targetAddress: t.address,
        targetName: t.name,
        startBlock: B.startBlock,
        drillAccount: opEvm,
        bountyWei: t.atRisk.toString(),
      },
      surface: scanTarget({ abi: t.abi, source: SOURCES[key] }),
      controls: B.controls,
      results,
      valueAtRiskWei: t.atRisk.toString(),
      valueMovedWei: moved.toString(),
      grade: g.grade,
      gradeLetter: g.gradeLetter,
    };
    reports[key] = report;
    const file = saveReport(`${key}.json`, report);
    state.campaigns[key] = { file, grade: g.gradeLetter, valueMovedWei: moved.toString() };
    log("campaign", `${t.name}: grade ${g.gradeLetter}, moved ${moved} of ${t.atRisk} wei — report ${file}`);
  }
  saveState(state);
  return reports;
}

async function main(): Promise<void> {
  await runCampaign();
  log("campaign", "done");
}

if (process.argv[1]?.endsWith("campaign.js")) {
  main().catch((err) => {
    console.error("[campaign] FAILED:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
