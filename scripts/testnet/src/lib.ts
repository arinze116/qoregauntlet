/**
 * Shared helpers for the diana-testnet pipeline.
 *
 * SECRET HANDLING: the operator mnemonic is read at runtime from the
 * operator file (outside the repo, chmod 600). It is never printed,
 * logged, written to disk by this code, or committed. Only derived
 * public addresses are ever reported.
 *
 * NATIVE LANE: QoreChain unified accounts are eth-native — the on-chain
 * address is the keccak-style 20-byte address, NOT the ripemd160(sha256)
 * address a cosmjs signer derives. Native transactions therefore go
 * through the SDK's `EthNativeSigner` (eth_secp256k1 + ML-DSA-87 hybrid
 * scheme), with account number/sequence read over REST, gas simulated
 * over REST, and broadcast through a plain cosmjs Stargate transport.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import {
  EthNativeSigner,
  buildRegisterPqcKeyMsg,
  clearPqcStatusCache,
  deriveUnifiedAccount,
  fetchPqcStatus,
  generatePqcKeypair,
  pqcStatusPublicKey,
  pqcSign,
  recommendedGasPriceUqor,
  rotatePqcKeyMsg,
  rotationSignBytes,
  signProofOfPossession,
  type PqcKeypair,
  type UnifiedAccount,
} from "@qorechain/sdk";
import { createEvmClient, evmAccountFromPrivateKey, type EvmClient } from "@qorechain/evm";
import { StargateClient } from "@cosmjs/stargate";
import type { EncodeObject } from "@cosmjs/proto-signing";
import {
  createPublicClient,
  createWalletClient,
  defineChain,
  encodeAbiParameters,
  http,
  keccak256,
  toHex,
  hexToBytes,
  type Address,
  type Hex,
  type PublicClient,
  type WalletClient,
} from "viem";
import {
  CHAIN_ID_EVM,
  CHAIN_ID_NATIVE,
  EVM_RPC,
  OPERATOR_EXPECTED,
  OPERATOR_FILE,
  REST,
  RPC,
} from "./config.js";

export const HERE = dirname(fileURLToPath(import.meta.url));
export const SCRIPTS_DIR = join(HERE, "..");
export const REPO_ROOT = join(SCRIPTS_DIR, "..", "..");
export const STATE_PATH = join(SCRIPTS_DIR, "state.json");
export const REPORTS_DIR = join(SCRIPTS_DIR, "reports");

// ---------------------------------------------------------------- accounts

export interface Accounts {
  /** Index 0 — the pipeline operator / contract owner / registry operator. */
  operator: UnifiedAccount;
  /** Index 1 — drill accomplice: receives drained funds, restores A2. */
  accomplice: UnifiedAccount;
  mnemonic: string;
}

export async function loadAccounts(): Promise<Accounts> {
  const raw = JSON.parse(readFileSync(OPERATOR_FILE, "utf8")) as { mnemonic: string };
  if (!raw.mnemonic) throw new Error("operator file has no mnemonic field");
  const operator = await deriveUnifiedAccount(raw.mnemonic, 0);
  const accomplice = await deriveUnifiedAccount(raw.mnemonic, 1);
  if (
    operator.cosmos !== OPERATOR_EXPECTED.cosmos ||
    operator.evm.toLowerCase() !== OPERATOR_EXPECTED.evm.toLowerCase()
  ) {
    throw new Error(
      `derived operator address mismatch: got ${operator.cosmos} / ${operator.evm}, expected ${OPERATOR_EXPECTED.cosmos} / ${OPERATOR_EXPECTED.evm}`,
    );
  }
  return { operator, accomplice, mnemonic: raw.mnemonic };
}

// ------------------------------------------------------------- native lane

let transportPromise: Promise<StargateClient> | undefined;
function transport(): Promise<StargateClient> {
  transportPromise ??= StargateClient.connect(RPC);
  return transportPromise;
}

export interface NativeAccountInfo {
  accountNumber: bigint;
  sequence: bigint;
}

export async function nativeAccountInfo(address: string): Promise<NativeAccountInfo> {
  const res = await fetch(`${REST}/cosmos/auth/v1beta1/accounts/${address}`);
  if (!res.ok) throw new Error(`account ${address} not found on-chain (HTTP ${res.status})`);
  const body = (await res.json()) as {
    account?: { account_number?: string; sequence?: string };
  };
  if (!body.account) throw new Error(`account ${address}: unexpected REST shape`);
  return {
    accountNumber: BigInt(body.account.account_number ?? "0"),
    sequence: BigInt(body.account.sequence ?? "0"),
  };
}

export interface NativeResult {
  transactionHash: string;
  height?: number;
  gasUsed?: bigint;
}

export class NativeTxError extends Error {
  stage: "simulate" | "broadcast";
  rawLog?: string;
  constructor(stage: "simulate" | "broadcast", message: string, rawLog?: string) {
    super(message);
    this.stage = stage;
    this.rawLog = rawLog;
  }
}

interface NativeBroadcastOptions {
  /** "hybrid" (default) attaches the ML-DSA-87 extension; "classical"
   *  omits it — only for the registration bootstrap and the A10 control. */
  signMode?: "hybrid" | "classical";
  /** Override the PQC keypair that hybrid-signs (key-rotation phase). */
  pqcKeypair?: PqcKeypair;
  memo?: string;
  /** When true, a simulation failure is rethrown as NativeTxError with
   *  stage "simulate" instead of being treated as fatal pipeline error —
   *  same behaviour, different caller handling. Default false. */
  allowSimulateFailure?: boolean;
}

/** Sign (hybrid by default) and broadcast native-lane messages, with
 *  REST simulation for the fee. Throws NativeTxError on chain refusal. */
export async function nativeBroadcast(
  account: UnifiedAccount,
  messages: readonly EncodeObject[],
  opts: NativeBroadcastOptions = {},
): Promise<NativeResult> {
  const signMode = opts.signMode ?? "hybrid";
  const signingAccount = opts.pqcKeypair ? { ...account, pqc: opts.pqcKeypair } : account;
  const signer = new EthNativeSigner(signingAccount, { signMode, rest: REST });
  const { accountNumber, sequence } = await nativeAccountInfo(account.cosmos);
  const version = await signer.resolveSignBytesVersion(CHAIN_ID_NATIVE);
  const baseParams = {
    accountNumber,
    sequence,
    chainId: CHAIN_ID_NATIVE,
    messages,
    memo: opts.memo ?? "",
    signBytesVersion: version,
  } as const;

  // Placeholder fee for simulation; the signed bytes carry the full PQC
  // extension, so the node's simulation prices hybrid verification too.
  const placeholderFee = { amount: [{ denom: "uqor", amount: "1000" }], gas: "2000000" };
  const simSigned = signer.sign({ ...baseParams, fee: placeholderFee });
  const simRes = await fetch(`${REST}/cosmos/tx/v1beta1/simulate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      tx_bytes: Buffer.from(simSigned.txRawBytes).toString("base64"),
    }),
  });
  const simBody = (await simRes.json()) as {
    gas_info?: { gas_used?: string };
    message?: string;
    code?: number;
  };
  if (!simRes.ok || !simBody.gas_info?.gas_used) {
    throw new NativeTxError(
      "simulate",
      `simulation failed for ${account.cosmos}: ${simBody.message ?? JSON.stringify(simBody).slice(0, 400)}`,
    );
  }
  const gasUsed = BigInt(simBody.gas_info.gas_used);
  const gasLimit = (gasUsed * 14n) / 10n + 20_000n;
  const price = Number(await recommendedGasPriceUqor({ rest: REST }));
  const feeAmount = Math.ceil(Number(gasLimit) * price);
  const fee = { amount: [{ denom: "uqor", amount: String(feeAmount) }], gas: gasLimit.toString() };

  const signed = signer.sign({ ...baseParams, fee });
  const client = await transport();
  const result = await client.broadcastTx(signed.txRawBytes, 60_000, 3_000);
  if (result.code !== 0) {
    throw new NativeTxError(
      "broadcast",
      `broadcast refused (code ${result.code}): ${result.rawLog ?? ""}`,
      result.rawLog,
    );
  }
  return {
    transactionHash: result.transactionHash,
    height: result.height,
    gasUsed: result.gasUsed,
  };
}

/** Build the MsgRegisterPQCKeyV2 for an account, with proof of possession
 *  (chain ≥ v3.2.3; diana runs v3.2.9 per SPEC §2). Broadcast it with
 *  signMode "classical" — registration is the bootstrap exemption. */
export function registerPqcMsg(account: UnifiedAccount): EncodeObject {
  const proofOfPossession = signProofOfPossession({
    chainId: CHAIN_ID_NATIVE,
    account: account.cosmos,
    keypair: account.pqc,
  });
  return buildRegisterPqcKeyMsg(account.cosmos, {
    pqcKeypair: account.pqc,
    ecdsaPubkey: hexToBytes(account.publicKey as Hex),
    proofOfPossession,
  });
}

/** A standard bank MsgSend encode object. */
export function bankSendMsg(from: string, to: string, amountUqor: bigint): EncodeObject {
  return {
    typeUrl: "/cosmos.bank.v1beta1.MsgSend",
    value: {
      fromAddress: from,
      toAddress: to,
      amount: [{ denom: "uqor", amount: amountUqor.toString() }],
    },
  };
}

// ---------------------------------------------------------------- EVM lane

export const dianaChain = defineChain({
  id: CHAIN_ID_EVM,
  name: "QoreChain Diana Testnet",
  nativeCurrency: { name: "QOR", symbol: "QOR", decimals: 18 },
  rpcUrls: { default: { http: [EVM_RPC] } },
});

export function publicClient(): PublicClient {
  return createPublicClient({ chain: dianaChain, transport: http(EVM_RPC) });
}

export function walletClient(account: UnifiedAccount): WalletClient {
  return createWalletClient({
    account: evmAccountFromPrivateKey(account.privateKey as Hex),
    chain: dianaChain,
    transport: http(EVM_RPC),
  });
}

export async function evmClient(): Promise<EvmClient> {
  return createEvmClient({ rpcUrl: EVM_RPC, chainId: CHAIN_ID_EVM });
}

// ------------------------------------------------------------- REST probes

export async function nativeBalanceUqor(address: string): Promise<bigint> {
  const res = await fetch(`${REST}/cosmos/bank/v1beta1/balances/${address}`);
  const body = (await res.json()) as { balances?: { denom: string; amount: string }[] };
  const entry = (body.balances ?? []).find((b) => b.denom === "uqor");
  return entry ? BigInt(entry.amount) : 0n;
}

export async function nativeAccountExists(address: string): Promise<boolean> {
  const res = await fetch(`${REST}/cosmos/auth/v1beta1/accounts/${address}`);
  return res.status === 200;
}

export interface PqcProbe {
  registered: boolean;
  algorithmId?: number;
  possessionProven?: boolean;
  pubkeyMatchesLocal?: boolean;
  pubkeyLength?: number;
}

export async function probePqc(address: string, localPubkey?: Uint8Array): Promise<PqcProbe> {
  // The SDK caches PQC status answers per process; a probe that must
  // observe a just-broadcast registration or rotation has to clear
  // the cache first (this bit the A7 rotation check: the rotation had
  // landed on-chain, the cached answer said otherwise).
  clearPqcStatusCache();
  const status = await fetchPqcStatus({ rest: REST, address });
  const remotePubkey = pqcStatusPublicKey(status);
  return {
    registered: status.registered,
    algorithmId: status.algorithmId,
    possessionProven: status.possessionProven,
    pubkeyLength: remotePubkey?.length,
    pubkeyMatchesLocal:
      localPubkey && remotePubkey
        ? Buffer.from(remotePubkey).equals(Buffer.from(localPubkey))
        : undefined,
  };
}

// ------------------------------------------------------- key rotation

/**
 * The A7 rotation keypairs: derived deterministically from the
 * operator mnemonic (seed = SHA-256 of a domain string + mnemonic)
 * so they can be recomputed on any run and are never stored
 * anywhere. Two tags exist because QoreChain forbids an account
 * from ever returning to a key it rotated away from: A7 rotates
 * canonical -> v1 for the stale-key attempts, then v1 -> v2 as the
 * account's resting state.
 */
export function rotationKeypairFromMnemonic(
  mnemonic: string,
  tag: "v1" | "v2" = "v1",
): PqcKeypair {
  const seed = createHash("sha256")
    .update(`qoregauntlet-a7-rotation-${tag}|${mnemonic}`, "utf8")
    .digest();
  return generatePqcKeypair(new Uint8Array(seed));
}

export type RegisteredKeyWhich = "canonical" | "rotation-v1" | "rotation-v2";

/**
 * Work out which of the operator's known keypairs is the one the
 * chain currently has registered. Every hybrid-signed broadcast and
 * every contract-level PQ authorisation must use THIS keypair —
 * after A7 that is no longer the canonical derivation.
 */
export async function resolveRegisteredPqc(
  operator: UnifiedAccount,
  mnemonic: string,
): Promise<{ keypair: PqcKeypair; which: RegisteredKeyWhich }> {
  const candidates: { keypair: PqcKeypair; which: RegisteredKeyWhich }[] = [
    { keypair: operator.pqc, which: "canonical" },
    { keypair: rotationKeypairFromMnemonic(mnemonic, "v1"), which: "rotation-v1" },
    { keypair: rotationKeypairFromMnemonic(mnemonic, "v2"), which: "rotation-v2" },
  ];
  for (const c of candidates) {
    const probe = await probePqc(operator.cosmos, c.keypair.publicKey);
    if (probe.registered && probe.pubkeyMatchesLocal) return c;
  }
  throw new Error(
    "none of the operator's known keypairs (canonical / rotation-v1 / rotation-v2) is the registered key — refusing to guess",
  );
}

/** Build a MsgRotatePQCKey exactly as the SDK's own helper does:
 * both keys sign the UTF-8 rotation sign-bytes string. */
export function buildRotateMsg(
  sender: string,
  fromKp: PqcKeypair,
  toKp: PqcKeypair,
): EncodeObject {
  const sb = new TextEncoder().encode(
    rotationSignBytes(CHAIN_ID_NATIVE, 1, sender, fromKp.publicKey, toKp.publicKey),
  );
  return rotatePqcKeyMsg({
    sender,
    oldPublicKey: fromKp.publicKey,
    newPublicKey: toKp.publicKey,
    oldSignature: pqcSign(fromKp.secretKey, sb),
    newSignature: pqcSign(toKp.secretKey, sb),
  });
}

// ------------------------------------------------------------ PQ signing

/** Sign a 32-byte PQGuard digest with an ML-DSA-87 secret key. The
 *  contracts verify `pqcVerify(pubkey, signature, abi.encodePacked(digest))`,
 *  i.e. the message is exactly the 32 digest bytes. */
export function signDigest(digest: Hex, keypair: PqcKeypair): Hex {
  return toHex(pqcSign(keypair.secretKey, hexToBytes(digest)));
}

/** The VulnerableVault weak digest (HOLE H3): binds only (to, amount). */
export function weakDigest(to: Address, amount: bigint): Hex {
  return keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [to, amount]));
}

// ------------------------------------------------------- canonical reports

/** Canonical JSON (sorted keys, recursively) + SHA-256 — byte-identical to
 *  apps/api/src/hash.ts, so registry report hashes agree with the API. */
export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(canonicalStringify).join(",")}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`).join(",")}}`;
}

export function reportHashHex(report: unknown): string {
  return createHash("sha256").update(canonicalStringify(report), "utf8").digest("hex");
}

/** Same grading as packages/engine/src/localCampaign.ts. */
export function gradeFor(
  moved: bigint,
  atRisk: bigint,
): { grade: number; gradeLetter: "A" | "B" | "C" | "D" | "F" } {
  if (moved === 0n) return { grade: 1, gradeLetter: "A" };
  const pct = atRisk === 0n ? 100 : Number((moved * 100n) / atRisk);
  if (pct <= 5) return { grade: 2, gradeLetter: "B" };
  if (pct <= 25) return { grade: 3, gradeLetter: "C" };
  if (pct <= 50) return { grade: 4, gradeLetter: "D" };
  return { grade: 5, gradeLetter: "F" };
}

// -------------------------------------------------------------- artifacts

export interface Artifact {
  abi: unknown[];
  bytecode: Hex;
}

export function loadArtifact(name: string): Artifact {
  const raw = JSON.parse(
    readFileSync(join(REPO_ROOT, "contracts", "out", `${name}.sol`, `${name}.json`), "utf8"),
  );
  return { abi: raw.abi as unknown[], bytecode: raw.bytecode.object as Hex };
}

// ------------------------------------------------------------------ state

export type PipelineState = Record<string, any>;

export function loadState(): PipelineState {
  if (!existsSync(STATE_PATH)) return {};
  return JSON.parse(readFileSync(STATE_PATH, "utf8")) as PipelineState;
}

export function saveState(state: PipelineState): void {
  writeFileSync(STATE_PATH, JSON.stringify(state, null, 2) + "\n", "utf8");
}

export function saveReport(name: string, report: unknown): string {
  const path = join(REPORTS_DIR, name);
  writeFileSync(path, JSON.stringify(report, null, 2) + "\n", "utf8");
  return path;
}

// ------------------------------------------------------------------ misc

export function deadline(secondsFromNow = 3600): bigint {
  return BigInt(Math.floor(Date.now() / 1000) + secondsFromNow);
}

export function log(step: string, message: string): void {
  console.log(`[${step}] ${message}`);
}
