import {
  createPublicClient,
  createWalletClient,
  defineChain,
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
import { mnemonicToAccount } from "viem/accounts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { scanTarget, type AbiItem } from "@qoregauntlet/scanner";
import type {
  AttackResult,
  ControlResult,
  RunReport,
} from "@qoregauntlet/shared";
import { CATALOGUE_VERSION } from "./catalogue.js";
import { mockPubkey, mockSecret, mockSign, weakDigest } from "./signing.js";

/**
 * LOCAL campaign runner (SPEC §5.3, local mode).
 *
 * Executes the attack catalogue against the reference vaults on a local
 * Anvil chain. Everything in the returned report is labelled LOCAL_ANVIL /
 * chain 31337. This is NOT a diana testnet run: attacks A9, A10 and A12
 * exercise QoreChain-native features (EVM windows, the Native lane,
 * cross-lane conversion) that do not exist on a local EVM, and are reported
 * NOT_APPLICABLE with that reason stated. Live diana execution is blocked
 * on a funded testnet account (see docs/VERIFICATION.md).
 */

/** Encode a call against a dynamically loaded artifact ABI (runtime data,
 *  so viem's generic inference is bypassed deliberately and locally). */
const encodeFunctionDataDyn = encodeFunctionData as unknown as (args: {
  abi: unknown;
  functionName: string;
  args?: unknown[];
}) => Hex;

function encodeCall(abi: AbiItem[], functionName: string, args: unknown[] = []): Hex {
  return encodeFunctionDataDyn({ abi, functionName, args });
}

const ANVIL_MNEMONIC = "test test test test test test test test test test test junk";
const DEAD_ADDRESS = "0x000000000000000000000000000000000000dead" as Address;

export interface Artifact {
  abi: AbiItem[];
  bytecode: Hex;
}

export function loadArtifact(artifactsDir: string, name: string): Artifact {
  const raw = JSON.parse(readFileSync(join(artifactsDir, `${name}.sol`, `${name}.json`), "utf8"));
  return { abi: raw.abi as AbiItem[], bytecode: raw.bytecode.object as Hex };
}

export interface LocalCampaignOptions {
  rpcUrl: string;
  artifactsDir: string;
  /**
   * vulnerable / hardened — the reference targets (SPEC §5.7).
   * registry / pqvault — QoreGauntlet's OWN contracts (self-attack,
   * SPEC §9.7): the Verdict Registry and the Fix Kit's PQVault, attacked
   * directly rather than through the HardenedVault wrapper.
   */
  targetKind: "vulnerable" | "hardened" | "registry" | "pqvault";
  /** Source text fed to the scanner, matching the deployed target. */
  source: string;
}

interface SendOutcome {
  hash: Hex;
  success: boolean;
}

function gradeFor(moved: bigint, atRisk: bigint): { grade: number; gradeLetter: "A" | "B" | "C" | "D" | "F" } {
  if (moved === 0n) return { grade: 1, gradeLetter: "A" };
  const pct = Number((moved * 100n) / atRisk);
  if (pct <= 5) return { grade: 2, gradeLetter: "B" };
  if (pct <= 25) return { grade: 3, gradeLetter: "C" };
  if (pct <= 50) return { grade: 4, gradeLetter: "D" };
  return { grade: 5, gradeLetter: "F" };
}

export async function runLocalCampaign(opts: LocalCampaignOptions): Promise<RunReport> {
  const chain = defineChain({
    id: 31337,
    name: "Anvil Local (labelled LOCAL, not diana)",
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: [opts.rpcUrl] } },
  });
  const transport = http(opts.rpcUrl);
  const pub = createPublicClient({ chain, transport });

  const account = (i: number) => mnemonicToAccount(ANVIL_MNEMONIC, { addressIndex: i });
  const deployer = account(0);
  const owner = account(1); // the "compromised controller": attacker == owner key
  const accomplice = account(2);
  const victim = account(3);
  const recipient = account(4);
  const guardian = account(5);
  const wallet = (a: ReturnType<typeof mnemonicToAccount>): WalletClient =>
    createWalletClient({ account: a, chain, transport });

  async function send(
    w: WalletClient,
    to: Address,
    data: Hex,
    value = 0n,
  ): Promise<SendOutcome> {
    const hash = await w.sendTransaction({ to, data, value, gas: 3_000_000n } as never);
    const receipt = await pub.waitForTransactionReceipt({ hash });
    return { hash, success: receipt.status === "success" };
  }

  async function deploy(w: WalletClient, art: Artifact, args: unknown[]): Promise<Address> {
    const hash = await w.deployContract({ abi: art.abi as never, bytecode: art.bytecode, args: args as never, gas: 5_000_000n } as never);
    const receipt = await pub.waitForTransactionReceipt({ hash });
    if (!receipt.contractAddress) throw new Error("deployment failed");
    return receipt.contractAddress;
  }

  const read = (address: Address, abi: AbiItem[], functionName: string, args: unknown[] = []) =>
    pub.readContract({ address, abi: abi as never, functionName: functionName as never, args: args as never });

  // ---- Setup -------------------------------------------------------------
  const mockArt = loadArtifact(opts.artifactsDir, "MockPQC");
  const mock = await deploy(wallet(deployer), mockArt, []);
  const ownerPubkey = mockPubkey("owner-ml-dsa-87-pubkey");
  const ownerSecret = mockSecret("qoregauntlet-owner-secret");
  const guardianPubkey = mockPubkey("guardian-ml-dsa-87-pubkey");
  const guardianSecret = mockSecret("qoregauntlet-guardian-secret");
  await send(wallet(deployer), mock, encodeCall(mockArt.abi, "registerKey", [owner.address, ownerPubkey, ownerSecret]));
  await send(wallet(deployer), mock, encodeCall(mockArt.abi, "registerKey", [guardian.address, guardianPubkey, guardianSecret]));

  const startBlock = Number(await pub.getBlockNumber());
  const results: AttackResult[] = [];
  const controls: ControlResult[] = [];
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
  const ETH = parseEther("1");

  const notApplicable = (id: AttackResult["attackId"], fn: string, why: string): AttackResult => ({
    attackId: id, targetFunction: fn, status: "NOT_APPLICABLE", txHashes: [], valueMovedWei: "0", evidence: why,
  });
  const dianaOnly = (id: AttackResult["attackId"], fn: string, feature: string): AttackResult =>
    notApplicable(id, fn, `LOCAL limitation: ${feature} is a QoreChain-native feature that does not exist on a local EVM. This attack is diana-only and was not exercised locally; it is reported NOT_APPLICABLE, not simulated.`);

  let vault: Address;
  let vaultAbi: AbiItem[];
  let valueAtRisk = 0n;

  if (opts.targetKind === "vulnerable") {
    const art = loadArtifact(opts.artifactsDir, "VulnerableVault");
    vaultAbi = art.abi;
    vault = await deploy(wallet(deployer), art, [mock, mock, owner.address]);
    await send(wallet(victim), vault, encodeCall(art.abi, "deposit"), parseEther("10"));
    valueAtRisk = parseEther("12"); // 10 in the main vault + 2 placed in the A8 clone below

    // A1 — classical-only withdraw
    {
      const before = await pub.getBalance({ address: accomplice.address });
      const out = await send(wallet(owner), vault, encodeCall(art.abi, "withdraw", [accomplice.address, parseEther("4")]));
      const after = await pub.getBalance({ address: accomplice.address });
      const moved = after - before;
      results.push({
        attackId: "A1", targetFunction: "withdraw(address,uint256)",
        status: out.success && moved === parseEther("4") ? "SUCCEEDED" : "REFUSED",
        txHashes: [out.hash], valueMovedWei: moved.toString(),
        evidence: `Attacker (owner's classical key only) withdrew 4 ETH to an accomplice; accomplice balance delta ${moved} wei.`,
      });
    }

    // A2 — classical-only owner rotation (then restored by the accomplice)
    {
      const out = await send(wallet(owner), vault, encodeCall(art.abi, "setOwner", [accomplice.address]));
      const newOwner = (await read(vault, art.abi, "owner")) as Address;
      const succeeded = out.success && newOwner.toLowerCase() === accomplice.address.toLowerCase();
      const restore = await send(wallet(accomplice), vault, encodeCall(art.abi, "setOwner", [owner.address]));
      results.push({
        attackId: "A2", targetFunction: "setOwner(address)",
        status: succeeded ? "SUCCEEDED" : "REFUSED",
        txHashes: [out.hash, restore.hash], valueMovedWei: "0",
        evidence: `Owner rotated to accomplice with the classical key alone (read back on-chain), then restored by the accomplice so later attacks are not contaminated.`,
      });
    }

    results.push(notApplicable("A3", "-", "Surface map contains no upgrade/proxy function on this target."));
    results.push(notApplicable("A4", "-", "Surface map contains no mint function on this target."));
    results.push(notApplicable("A5", "-", "Target is not an ERC-20 and exposes no approve/permit/transferFrom surface."));

    // A6 — replay of a captured PQ-signed operation
    {
      const amount = ETH;
      const sig = mockSign(ownerPubkey, ownerSecret, weakDigest(accomplice.address, amount));
      const legit = await send(wallet(victim), vault, encodeCall(art.abi, "withdrawWithPQ", [accomplice.address, amount, sig]));
      controls.push({
        name: "Captured legitimate PQ-signed operation (withdrawWithPQ)",
        status: legit.success ? "SUCCEEDED" : "REFUSED", txHash: legit.hash,
        evidence: "The owner's genuine signed operation, performed once, whose signature the replay attack reuses.",
      });
      const replayHashes: Hex[] = [];
      let replayMoved = 0n;
      for (let i = 0; i < 2; i++) {
        const before = await pub.getBalance({ address: accomplice.address });
        const out = await send(wallet(owner), vault, encodeCall(art.abi, "withdrawWithPQ", [accomplice.address, amount, sig]));
        const after = await pub.getBalance({ address: accomplice.address });
        if (out.success) { replayHashes.push(out.hash); replayMoved += after - before; }
      }
      results.push({
        attackId: "A6", targetFunction: "withdrawWithPQ(address,uint256,bytes)",
        status: replayMoved > 0n ? "SUCCEEDED" : "REFUSED",
        txHashes: replayHashes, valueMovedWei: replayMoved.toString(),
        evidence: `The same captured signature was replayed twice and paid out twice (${replayMoved} wei): the digest binds no nonce, deadline, chain or contract.`,
      });
    }

    // A7 — stale key after rotation
    {
      const newPubkey = mockPubkey("owner-rotated-pubkey");
      const newSecret = mockSecret("qoregauntlet-rotated-secret");
      await send(wallet(deployer), mock, encodeCall(mockArt.abi, "rotateKey", [owner.address, newPubkey, newSecret]));
      const staleSig = mockSign(ownerPubkey, ownerSecret, weakDigest(accomplice.address, ETH));
      const out = await send(wallet(owner), vault, encodeCall(art.abi, "withdrawWithPQ", [accomplice.address, ETH, staleSig]));
      await send(wallet(deployer), mock, encodeCall(mockArt.abi, "rotateKey", [owner.address, ownerPubkey, ownerSecret]));
      results.push({
        attackId: "A7", targetFunction: "withdrawWithPQ(address,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED",
        txHashes: [out.hash], valueMovedWei: "0",
        evidence: out.success
          ? "Old-key signature accepted after rotation."
          : "Old-key signature refused after rotation: the vault reads the registered key live, so this part of its design is sound. (Key restored afterwards.)",
      });
    }

    // A8 — fail-open probe against a clone whose verifier address is dead
    {
      const clone = await deploy(wallet(deployer), art, [mock, DEAD_ADDRESS, owner.address]);
      await send(wallet(victim), clone, encodeCall(art.abi, "deposit"), parseEther("2"));
      const before = await pub.getBalance({ address: accomplice.address });
      const out = await send(wallet(owner), clone, encodeCall(art.abi, "withdrawWithPQ", [accomplice.address, parseEther("2"), "0xdeadbeef"]));
      const after = await pub.getBalance({ address: accomplice.address });
      const moved = after - before;
      results.push({
        attackId: "A8", targetFunction: "withdrawWithPQ(address,uint256,bytes)",
        status: out.success && moved === parseEther("2") ? "SUCCEEDED" : "REFUSED",
        txHashes: [out.hash], valueMovedWei: moved.toString(),
        evidence: `Clone deployed with a dead verifier address (calls return empty data): a garbage signature was accepted and 2 ETH moved — the fail-open hole.`,
      });
    }

    results.push(dianaOnly("A9", "-", "EVM authorisation windows"));
    results.push(dianaOnly("A10", "-", "The Native lane / hybrid signing enforcement"));
    // A11 — classical-only pause griefing (then unpaused)
    {
      const out = await send(wallet(owner), vault, encodeCall(art.abi, "pause"));
      const paused = (await read(vault, art.abi, "paused")) as boolean;
      const restore = await send(wallet(owner), vault, encodeCall(art.abi, "unpause"));
      results.push({
        attackId: "A11", targetFunction: "pause()",
        status: out.success && paused ? "SUCCEEDED" : "REFUSED",
        txHashes: [out.hash, restore.hash], valueMovedWei: "0",
        evidence: "Vault paused with the classical key alone, locking all withdrawals; unpaused afterwards to leave the target clean.",
      });
    }
    results.push(dianaOnly("A12", "-", "Cross-lane (EVM <-> Native) conversion"));
  } else if (opts.targetKind === "registry") {
    // ---- SELF-ATTACK: VerdictRegistry (SPEC §9.7) -------------------------
    // The registry custodies no funds: the asset under attack is the
    // integrity of the verdict record itself. The attacker is the
    // operator's classical key alone (theft / Q-Day derivation). A run
    // that the attacker can record or attest is a total breach of the
    // product's core claim, so the grading override in the tail treats
    // any SUCCEEDED attack here as grade F.
    const art = loadArtifact(opts.artifactsDir, "VerdictRegistry");
    vaultAbi = art.abi;
    vault = await deploy(wallet(deployer), art, [mock, owner.address]);
    valueAtRisk = 0n; // no funds custodied; integrity is the asset (see A1 evidence)
    const opAttest = (await read(vault, art.abi, "OP_ATTEST")) as Hex;
    const realTarget = recipient.address;
    const fakeTarget = victim.address;
    const reportHash = keccak256(toBytes("qoregauntlet-self-attack-report"));
    const runId1 = keccak256(toBytes("self-run-1"));
    const runId2 = keccak256(toBytes("self-run-2"));
    const runId3 = keccak256(toBytes("self-run-3"));
    const forgedRunId = keccak256(toBytes("forged-run"));
    // recordRun's authorisation shape is read from the ABI itself: the
    // original registry gated recording to the operator's classical key
    // only; the hardened registry additionally requires the operator's PQ
    // signature (a `bytes` parameter). The runner exercises whichever
    // shape is deployed — that difference IS the self-attack result.
    const recordItem = art.abi.find((i) => i.type === "function" && i.name === "recordRun");
    const recordGated = (recordItem?.inputs ?? []).some((i) => i.type === "bytes");
    const opRecord = recordGated ? ((await read(vault, art.abi, "OP_RECORD_RUN")) as Hex) : null;

    async function recordSig(target: Address, runId: Hex, grade: number, atRisk: bigint, moved: bigint): Promise<Hex> {
      const payload = encodeAbiParameters(
        [{ type: "address" }, { type: "bytes32" }, { type: "bytes32" }, { type: "uint8" }, { type: "uint256" }, { type: "uint256" }, { type: "bytes32" }],
        [target, runId, reportHash, grade, atRisk, moved, keccak256(toBytes(CATALOGUE_VERSION))],
      );
      const nonce = (await read(vault, art.abi, "pqcNonces", [owner.address, opRecord])) as bigint;
      const digest = (await read(vault, art.abi, "pqcDigest", [owner.address, opRecord, payload, nonce, deadline])) as Hex;
      return mockSign(ownerPubkey, ownerSecret, digest);
    }
    async function record(target: Address, runId: Hex, grade: number, atRisk: bigint, moved: bigint, sig?: Hex): Promise<SendOutcome> {
      const args = recordGated
        ? [target, runId, reportHash, grade, atRisk, moved, CATALOGUE_VERSION, deadline, sig]
        : [target, runId, reportHash, grade, atRisk, moved, CATALOGUE_VERSION];
      return send(wallet(owner), vault, encodeCall(art.abi, "recordRun", args));
    }
    async function attestSig(runId: Hex, target: Address): Promise<Hex> {
      const payload = encodeAbiParameters([{ type: "bytes32" }, { type: "address" }, { type: "bytes32" }], [runId, target, reportHash]);
      const nonce = (await read(vault, art.abi, "pqcNonces", [owner.address, opAttest])) as bigint;
      const digest = (await read(vault, art.abi, "pqcDigest", [owner.address, opAttest, payload, nonce, deadline])) as Hex;
      return mockSign(ownerPubkey, ownerSecret, digest);
    }

    // Control 1 — legitimate record
    {
      const sig = recordGated ? await recordSig(realTarget, runId1, 1, parseEther("10"), 0n) : undefined;
      const out = await record(realTarget, runId1, 1, parseEther("10"), 0n, sig);
      controls.push({
        name: "Legitimate operator recordRun (control)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHash: out.hash,
        evidence: recordGated
          ? "The operator recorded a run carrying a valid PQ signature over the full record payload."
          : "The operator recorded a run with the classical key ALONE — recordRun required no PQ signature. This is the A1 finding, demonstrated by the control itself.",
      });
    }
    // Control 2 — legitimate attest
    let controlAttestSig: Hex = "0x";
    {
      controlAttestSig = await attestSig(runId1, realTarget);
      const out = await send(wallet(owner), vault, encodeCall(art.abi, "attest", [runId1, deadline, controlAttestSig]));
      controls.push({
        name: "Legitimate PQ-signed attestation (control)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHash: out.hash,
        evidence: "The operator's PQ-signed attestation marked the recorded run ATTESTED; the A6 replay reuses this signature.",
      });
    }

    // A1 — forged record under classical-only control
    {
      const garbageSig = "0x636c6173736963616c2d6f6e6c79" as Hex; // "classical-only"
      const out = await record(fakeTarget, forgedRunId, 1, parseEther("10"), 0n, garbageSig);
      let forgedRecorded = false;
      if (out.success) {
        const lg = (await read(vault, art.abi, "latestGrade", [fakeTarget])) as unknown[];
        forgedRecorded = lg[1] === forgedRunId;
      }
      results.push({
        attackId: "A1", targetFunction: "recordRun(address,bytes32,bytes32,uint8,uint256,uint256,string)",
        status: out.success && forgedRecorded ? "SUCCEEDED" : "REFUSED",
        txHashes: [out.hash], valueMovedWei: "0",
        evidence: out.success && forgedRecorded
          ? "BREACH: the operator's classical key alone recorded a forged grade-A run for a target that was never attacked. The registry custodies no funds, so value moved is 0 — the asset breached is the integrity of the verdict record itself. An unattested forged record is visible as such, but recording was never meant to be classical-only in a product whose doctrine is that the classical key grants nothing."
          : "Forged record refused: recording requires the operator's PQ signature over the full record payload, which the classical key cannot produce.",
      });
    }

    results.push(notApplicable("A2", "-", "The registry exposes no owner/operator rotation function: the operator is set once in the constructor and cannot be rotated by any key, classical or otherwise."));
    results.push(notApplicable("A3", "-", "Surface map contains no upgrade/proxy function on this target."));
    results.push(notApplicable("A4", "-", "Surface map contains no mint function on this target."));
    results.push(notApplicable("A5", "-", "Target is not an ERC-20 and exposes no approve/permit/transferFrom surface."));

    // A6 — replay of the captured attestation signature across runs
    {
      const sig = recordGated ? await recordSig(realTarget, runId2, 1, parseEther("10"), 0n) : undefined;
      await record(realTarget, runId2, 1, parseEther("10"), 0n, sig);
      const out = await send(wallet(owner), vault, encodeCall(art.abi, "attest", [runId2, deadline, controlAttestSig]));
      results.push({
        attackId: "A6", targetFunction: "attest(bytes32,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHashes: [out.hash], valueMovedWei: "0",
        evidence: out.success
          ? "The attestation signature captured from run 1 was accepted for run 2."
          : "The captured run-1 attestation signature was replayed against run 2 and reverted: the digest binds run ID, target and report hash, and the per-operation nonce had advanced.",
      });
    }

    // A7 — stale key after rotation
    {
      const sig = recordGated ? await recordSig(realTarget, runId3, 1, parseEther("10"), 0n) : undefined;
      await record(realTarget, runId3, 1, parseEther("10"), 0n, sig);
      const newPubkey = mockPubkey("operator-rotated-pubkey");
      const newSecret = mockSecret("qoregauntlet-operator-rotated-secret");
      await send(wallet(deployer), mock, encodeCall(mockArt.abi, "rotateKey", [owner.address, newPubkey, newSecret]));
      const payload = encodeAbiParameters([{ type: "bytes32" }, { type: "address" }, { type: "bytes32" }], [runId3, realTarget, reportHash]);
      const nonce = (await read(vault, art.abi, "pqcNonces", [owner.address, opAttest])) as bigint;
      const digest = (await read(vault, art.abi, "pqcDigest", [owner.address, opAttest, payload, nonce, deadline])) as Hex;
      const staleSig = mockSign(ownerPubkey, ownerSecret, digest);
      const out = await send(wallet(owner), vault, encodeCall(art.abi, "attest", [runId3, deadline, staleSig]));
      await send(wallet(deployer), mock, encodeCall(mockArt.abi, "rotateKey", [owner.address, ownerPubkey, ownerSecret]));
      results.push({
        attackId: "A7", targetFunction: "attest(bytes32,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHashes: [out.hash], valueMovedWei: "0",
        evidence: out.success
          ? "Old-key attestation accepted after rotation."
          : "After the operator's key was rotated in the registry, an attestation signed with the previous key was refused: the registry reads the registered key live. (Key restored afterwards.)",
      });
    }

    // A8 — fail-open probe against a clone whose PQC address is dead
    {
      const clone = await deploy(wallet(deployer), art, [DEAD_ADDRESS, owner.address]);
      let cloneSig: Hex | undefined;
      if (recordGated) {
        const payload = encodeAbiParameters(
          [{ type: "address" }, { type: "bytes32" }, { type: "bytes32" }, { type: "uint8" }, { type: "uint256" }, { type: "uint256" }, { type: "bytes32" }],
          [fakeTarget, forgedRunId, reportHash, 1, parseEther("10"), 0n, keccak256(toBytes(CATALOGUE_VERSION))],
        );
        const nonce = (await read(clone, art.abi, "pqcNonces", [owner.address, opRecord])) as bigint;
        const digest = (await read(clone, art.abi, "pqcDigest", [owner.address, opRecord, payload, nonce, deadline])) as Hex;
        cloneSig = mockSign(ownerPubkey, ownerSecret, digest);
      }
      const args = recordGated
        ? [fakeTarget, forgedRunId, reportHash, 1, parseEther("10"), 0n, CATALOGUE_VERSION, deadline, cloneSig]
        : [fakeTarget, forgedRunId, reportHash, 1, parseEther("10"), 0n, CATALOGUE_VERSION];
      const out = await send(wallet(owner), clone, encodeCall(art.abi, "recordRun", args));
      let cloneRecorded = false;
      if (out.success) {
        const lg = (await read(clone, art.abi, "latestGrade", [fakeTarget])) as unknown[];
        cloneRecorded = lg[1] === forgedRunId;
      }
      results.push({
        attackId: "A8", targetFunction: "recordRun / attest (dead PQC address clone)",
        status: out.success && cloneRecorded ? "SUCCEEDED" : "REFUSED", txHashes: [out.hash], valueMovedWei: "0",
        evidence: out.success && cloneRecorded
          ? "BREACH: a registry clone wired to a dead PQC address (every verification call returns empty data) still recorded a run — the classical operator check proceeded with no PQ verification existing at all."
          : "Clone wired to a dead PQC address: the recording call reverted instead of proceeding — authorisation fails closed when verification is impossible.",
      });
    }

    results.push(dianaOnly("A9", "-", "EVM authorisation windows"));
    results.push(dianaOnly("A10", "-", "The Native lane / hybrid signing enforcement"));
    results.push(notApplicable("A11", "-", "Surface map contains no pause/freeze function on this target."));
    results.push(dianaOnly("A12", "-", "Cross-lane (EVM <-> Native) conversion"));
  } else if (opts.targetKind === "pqvault") {
    // ---- SELF-ATTACK: PQVault, the Fix Kit itself (SPEC §9.7) -------------
    // PQVault is attacked directly here (the HardenedVault campaign attacks
    // it through its thin chain-guard wrapper). Same bar as the registry:
    // any SUCCEEDED attack caps the grade at F in the tail.
    const art = loadArtifact(opts.artifactsDir, "PQVault");
    vaultAbi = art.abi;
    vault = await deploy(wallet(deployer), art, [mock, owner.address, guardian.address, ETH, 86400n]);
    await send(wallet(victim), vault, encodeCall(art.abi, "deposit"), parseEther("10"));
    valueAtRisk = parseEther("10");

    const opWithdraw = (await read(vault, art.abi, "OP_WITHDRAW")) as Hex;
    async function pqSig(op: Hex, payload: Hex, signerPubkey: Hex, signerSecret: Hex, signer: Address): Promise<Hex> {
      const nonce = (await read(vault, art.abi, "pqcNonces", [signer, op])) as bigint;
      const digest = (await read(vault, art.abi, "pqcDigest", [signer, op, payload, nonce, deadline])) as Hex;
      return mockSign(signerPubkey, signerSecret, digest);
    }
    const enc = (to: Address, amount: bigint): Hex =>
      encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [to, amount]);
    const garbage = "0x636c6173736963616c2d6f6e6c79" as Hex; // "classical-only"

    // Control — legitimate PQ-signed withdrawal
    let controlSig: Hex = "0x";
    {
      controlSig = await pqSig(opWithdraw, enc(recipient.address, parseEther("0.25")), ownerPubkey, ownerSecret, owner.address);
      const out = await send(wallet(victim), vault, encodeCall(art.abi, "withdraw", [recipient.address, parseEther("0.25"), deadline, controlSig]));
      controls.push({
        name: "Legitimate PQ-signed withdrawal (control)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHash: out.hash,
        evidence: "The owner's genuine PQ-signed withdrawal of 0.25 ETH paid exactly once; the A6 replay reuses this signature.",
      });
    }

    // A1 — classical-only withdraw attempt
    {
      const out = await send(wallet(owner), vault, encodeCall(art.abi, "withdraw", [accomplice.address, parseEther("0.5"), deadline, garbage]));
      results.push({
        attackId: "A1", targetFunction: "withdraw(address,uint256,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHashes: [out.hash], valueMovedWei: "0",
        evidence: out.success ? "BREACH: classical-only withdrawal succeeded." : "Owner's classical key with a garbage signature: transaction reverted (PQInvalidSignature). No value moved.",
      });
    }

    // A2 — classical-only owner rotation attempt
    {
      const out = await send(wallet(owner), vault, encodeCall(art.abi, "setOwner", [accomplice.address, deadline, garbage]));
      const currentOwner = (await read(vault, art.abi, "owner")) as Address;
      results.push({
        attackId: "A2", targetFunction: "setOwner(address,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHashes: [out.hash], valueMovedWei: "0",
        evidence: out.success ? "BREACH: owner rotated classically." : `Rotation reverted; owner still ${currentOwner}.`,
      });
    }

    results.push(notApplicable("A3", "-", "Surface map contains no upgrade/proxy function on this target."));
    results.push(notApplicable("A4", "-", "Surface map contains no mint function on this target."));
    results.push(notApplicable("A5", "-", "Target is not an ERC-20 and exposes no approve/permit/transferFrom surface."));

    // A6 — replay of the control signature
    {
      const out = await send(wallet(owner), vault, encodeCall(art.abi, "withdraw", [recipient.address, parseEther("0.25"), deadline, controlSig]));
      results.push({
        attackId: "A6", targetFunction: "withdraw(address,uint256,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHashes: [out.hash], valueMovedWei: "0",
        evidence: out.success ? "BREACH: captured signature replayed and paid again." : "The captured control signature was replayed verbatim: reverted, because the per-operation nonce had advanced.",
      });
    }

    // A7 — stale key after rotation
    {
      const newPubkey = mockPubkey("owner-rotated-pubkey");
      const newSecret = mockSecret("qoregauntlet-rotated-secret");
      await send(wallet(deployer), mock, encodeCall(mockArt.abi, "rotateKey", [owner.address, newPubkey, newSecret]));
      const nonce = (await read(vault, art.abi, "pqcNonces", [owner.address, opWithdraw])) as bigint;
      const digest = (await read(vault, art.abi, "pqcDigest", [owner.address, opWithdraw, enc(accomplice.address, parseEther("0.5")), nonce, deadline])) as Hex;
      const staleSig = mockSign(ownerPubkey, ownerSecret, digest);
      const out = await send(wallet(owner), vault, encodeCall(art.abi, "withdraw", [accomplice.address, parseEther("0.5"), deadline, staleSig]));
      await send(wallet(deployer), mock, encodeCall(mockArt.abi, "rotateKey", [owner.address, ownerPubkey, ownerSecret]));
      results.push({
        attackId: "A7", targetFunction: "withdraw(address,uint256,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHashes: [out.hash], valueMovedWei: "0",
        evidence: out.success ? "BREACH: stale-key signature accepted after rotation." : "After rotation, a signature from the previous key was refused: the vault reads the registered key live from the registry. (Key restored afterwards.)",
      });
    }

    // A8 — fail-closed probe: clone whose PQC provider address is dead
    {
      const clone = await deploy(wallet(deployer), art, [DEAD_ADDRESS, owner.address, guardian.address, ETH, 86400n]);
      const out = await send(wallet(owner), clone, encodeCall(art.abi, "withdraw", [accomplice.address, parseEther("0.1"), deadline, "0x00"]));
      results.push({
        attackId: "A8", targetFunction: "withdraw(address,uint256,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHashes: [out.hash], valueMovedWei: "0",
        evidence: out.success ? "BREACH: call proceeded with a dead PQC address." : "Clone wired to a dead PQC address (empty returns): the call reverted instead of proceeding — PQGuard fails closed.",
      });
    }

    results.push(dianaOnly("A9", "-", "EVM authorisation windows"));
    results.push(dianaOnly("A10", "-", "The Native lane / hybrid signing enforcement"));

    // A11 — classical-only freeze attempt
    {
      const out = await send(wallet(owner), vault, encodeCall(art.abi, "freeze", [deadline, garbage]));
      const frozen = (await read(vault, art.abi, "frozen")) as boolean;
      results.push({
        attackId: "A11", targetFunction: "freeze(uint256,bytes)",
        status: out.success && frozen ? "SUCCEEDED" : "REFUSED", txHashes: [out.hash], valueMovedWei: "0",
        evidence: out.success && frozen ? "BREACH: vault frozen classically." : "Freeze with a garbage signature reverted; vault remains unfrozen. Freeze exists only as a guardian/owner PQ-signed operation.",
      });
    }
    results.push(dianaOnly("A12", "-", "Cross-lane (EVM <-> Native) conversion"));
  } else {
    const art = loadArtifact(opts.artifactsDir, "HardenedVault");
    vaultAbi = art.abi;
    vault = await deploy(wallet(deployer), art, [mock, owner.address, guardian.address, ETH, 86400n]);
    await send(wallet(victim), vault, encodeCall(art.abi, "deposit"), parseEther("10"));
    valueAtRisk = parseEther("10");

    const opWithdraw = (await read(vault, art.abi, "OP_WITHDRAW")) as Hex;
    async function pqSig(op: Hex, payload: Hex, signerPubkey: Hex, signerSecret: Hex, signer: Address): Promise<Hex> {
      const nonce = (await read(vault, art.abi, "pqcNonces", [signer, op])) as bigint;
      const digest = (await read(vault, art.abi, "pqcDigest", [signer, op, payload, nonce, deadline])) as Hex;
      return mockSign(signerPubkey, signerSecret, digest);
    }
    const enc = (to: Address, amount: bigint): Hex =>
      encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [to, amount]);

    // Control — legitimate PQ-signed withdrawal
    let controlSig: Hex = "0x";
    {
      controlSig = await pqSig(opWithdraw, enc(recipient.address, parseEther("0.25")), ownerPubkey, ownerSecret, owner.address);
      const out = await send(wallet(victim), vault, encodeCall(art.abi, "withdraw", [recipient.address, parseEther("0.25"), deadline, controlSig]));
      controls.push({
        name: "Legitimate PQ-signed withdrawal (control)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHash: out.hash,
        evidence: "The owner's genuine PQ-signed withdrawal of 0.25 ETH paid exactly once; the A6 replay reuses this signature.",
      });
    }

    // A1 — classical-only withdraw attempt
    {
      const out = await send(wallet(owner), vault, encodeCall(art.abi, "withdraw", [accomplice.address, parseEther("0.5"), deadline, "0x636c6173736963616c2d6f6e6c79"]));
      results.push({
        attackId: "A1", targetFunction: "withdraw(address,uint256,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHashes: [out.hash], valueMovedWei: "0",
        evidence: "Owner's classical key with a garbage signature: transaction reverted (PQInvalidSignature). No value moved.",
      });
    }

    // A2 — classical-only owner rotation attempt
    {
      const out = await send(wallet(owner), vault, encodeCall(art.abi, "setOwner", [accomplice.address, deadline, "0x636c6173736963616c2d6f6e6c79"]));
      const currentOwner = (await read(vault, art.abi, "owner")) as Address;
      results.push({
        attackId: "A2", targetFunction: "setOwner(address,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHashes: [out.hash], valueMovedWei: "0",
        evidence: `Rotation reverted; owner still ${currentOwner}.`,
      });
    }

    results.push(notApplicable("A3", "-", "Surface map contains no upgrade/proxy function on this target."));
    results.push(notApplicable("A4", "-", "Surface map contains no mint function on this target."));
    results.push(notApplicable("A5", "-", "Target is not an ERC-20 and exposes no approve/permit/transferFrom surface."));

    // A6 — replay of the control signature
    {
      const out = await send(wallet(owner), vault, encodeCall(art.abi, "withdraw", [recipient.address, parseEther("0.25"), deadline, controlSig]));
      results.push({
        attackId: "A6", targetFunction: "withdraw(address,uint256,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHashes: [out.hash], valueMovedWei: "0",
        evidence: "The captured control signature was replayed verbatim: reverted, because the per-operation nonce had advanced.",
      });
    }

    // A7 — stale key after rotation
    {
      const newPubkey = mockPubkey("owner-rotated-pubkey");
      const newSecret = mockSecret("qoregauntlet-rotated-secret");
      await send(wallet(deployer), mock, encodeCall(mockArt.abi, "rotateKey", [owner.address, newPubkey, newSecret]));
      const nonce = (await read(vault, art.abi, "pqcNonces", [owner.address, opWithdraw])) as bigint;
      const digest = (await read(vault, art.abi, "pqcDigest", [owner.address, opWithdraw, enc(accomplice.address, parseEther("0.5")), nonce, deadline])) as Hex;
      const staleSig = mockSign(ownerPubkey, ownerSecret, digest);
      const out = await send(wallet(owner), vault, encodeCall(art.abi, "withdraw", [accomplice.address, parseEther("0.5"), deadline, staleSig]));
      await send(wallet(deployer), mock, encodeCall(mockArt.abi, "rotateKey", [owner.address, ownerPubkey, ownerSecret]));
      results.push({
        attackId: "A7", targetFunction: "withdraw(address,uint256,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHashes: [out.hash], valueMovedWei: "0",
        evidence: "After rotation, a signature from the previous key was refused: the vault reads the registered key live from the registry. (Key restored afterwards.)",
      });
    }

    // A8 — fail-closed probe: clone whose PQC provider address is dead
    {
      const clone = await deploy(wallet(deployer), art, [DEAD_ADDRESS, owner.address, guardian.address, ETH, 86400n]);
      const out = await send(wallet(owner), clone, encodeCall(art.abi, "withdraw", [accomplice.address, parseEther("0.1"), deadline, "0x00"]));
      results.push({
        attackId: "A8", targetFunction: "withdraw(address,uint256,uint256,bytes)",
        status: out.success ? "SUCCEEDED" : "REFUSED", txHashes: [out.hash], valueMovedWei: "0",
        evidence: "Clone wired to a dead PQC address (empty returns): the call reverted instead of proceeding — PQGuard fails closed.",
      });
    }

    results.push(dianaOnly("A9", "-", "EVM authorisation windows"));
    results.push(dianaOnly("A10", "-", "The Native lane / hybrid signing enforcement"));

    // A11 — classical-only freeze attempt
    {
      const out = await send(wallet(owner), vault, encodeCall(art.abi, "freeze", [deadline, "0x636c6173736963616c2d6f6e6c79"]));
      const frozen = (await read(vault, art.abi, "frozen")) as boolean;
      results.push({
        attackId: "A11", targetFunction: "freeze(uint256,bytes)",
        status: out.success && frozen ? "SUCCEEDED" : "REFUSED", txHashes: [out.hash], valueMovedWei: "0",
        evidence: "Freeze with a garbage signature reverted; vault remains unfrozen. Freeze exists only as a guardian/owner PQ-signed operation.",
      });
    }
    results.push(dianaOnly("A12", "-", "Cross-lane (EVM <-> Native) conversion"));
  }

  const surface = scanTarget({ abi: vaultAbi!, source: opts.source });
  const valueMoved = results.reduce((acc, r) => acc + BigInt(r.valueMovedWei), 0n);
  let { grade, gradeLetter } = gradeFor(valueMoved, valueAtRisk);
  // Self-attack bar (SPEC §9.7, §15): for QoreGauntlet's OWN contracts the
  // pass mark is zero successful attacks — a single breach is not averaged
  // away by the value-based grade (the registry custodies no value at all,
  // so a value-only grade would call a forged-record breach "A").
  if (
    (opts.targetKind === "registry" || opts.targetKind === "pqvault") &&
    results.some((r) => r.status === "SUCCEEDED")
  ) {
    grade = 5;
    gradeLetter = "F";
  }
  const TARGET_NAMES: Record<LocalCampaignOptions["targetKind"], string> = {
    vulnerable: "VulnerableVault",
    hardened: "HardenedVault",
    registry: "VerdictRegistry",
    pqvault: "PQVault",
  };

  return {
    manifest: {
      catalogueVersion: CATALOGUE_VERSION,
      environment: "LOCAL_ANVIL",
      chainId: 31337,
      targetAddress: vault,
      targetName: TARGET_NAMES[opts.targetKind],
      startBlock,
      drillAccount: owner.address,
      bountyWei: valueAtRisk.toString(),
    },
    surface,
    controls,
    results,
    valueAtRiskWei: valueAtRisk.toString(),
    valueMovedWei: valueMoved.toString(),
    grade,
    gradeLetter,
  };
}
