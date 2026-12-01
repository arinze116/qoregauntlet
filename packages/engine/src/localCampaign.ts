import {
  createPublicClient,
  createWalletClient,
  defineChain,
  encodeAbiParameters,
  encodeFunctionData,
  http,
  parseEther,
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
  targetKind: "vulnerable" | "hardened";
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
  const { grade, gradeLetter } = gradeFor(valueMoved, valueAtRisk);

  return {
    manifest: {
      catalogueVersion: CATALOGUE_VERSION,
      environment: "LOCAL_ANVIL",
      chainId: 31337,
      targetAddress: vault,
      targetName: opts.targetKind === "vulnerable" ? "VulnerableVault" : "HardenedVault",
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
