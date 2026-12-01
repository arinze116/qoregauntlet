/**
 * 05 — On-chain self-attestation (SPEC §13.5).
 *
 * For each diana campaign report in scripts/testnet/reports/:
 *   reportHash = SHA-256 of the canonical-JSON report (byte-identical
 *                to the API's hash — lib.reportHashHex),
 *   runId      = keccak256(reportHash hex string) — deterministic,
 * then recordRun + attest in the deployed VerdictRegistry, both
 * authorised with real ML-DSA-87 signatures from the operator's
 * CURRENTLY REGISTERED keypair (after the A7 episode that is the
 * rotation-v2 keypair, resolved from the chain — never assumed).
 * Each record is verified afterwards through latestGrade/getRun
 * from an independent read client. Idempotent: a run that is
 * already recorded (and attested) is verified, not re-sent.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  encodeAbiParameters,
  encodeFunctionData,
  keccak256,
  toBytes,
  type Address,
  type Hex,
} from "viem";
import type { AbiItem } from "@qoregauntlet/scanner";
import type { RunReport } from "@qoregauntlet/shared";
import { WINDOWS } from "./config.js";
import {
  REPO_ROOT,
  deadline,
  loadAccounts,
  loadArtifact,
  loadState,
  log,
  probePqc,
  publicClient,
  reportHashHex,
  resolveRegisteredPqc,
  saveState,
  signDigest,
  walletClient,
  type PipelineState,
} from "./lib.js";
import { closeWindow, openWindow } from "./window.js";
import type { PqcKeypair } from "@qorechain/sdk";

const GRADE_UINT: Record<string, number> = { A: 1, B: 2, C: 3, D: 4, F: 5 };
const REPORT_FILES = ["vulnerable", "hardened", "pqvault", "registry"] as const;

async function main(): Promise<void> {
  const state: PipelineState = loadState();
  const registryAddr = state.deployments?.VerdictRegistry?.address as Address | undefined;
  if (!registryAddr) throw new Error("no VerdictRegistry deployment in state — run 03-deploy first");

  const { operator, mnemonic } = await loadAccounts();
  const { keypair: currentPqc, which } = await resolveRegisteredPqc(operator, mnemonic);
  log("attest", `registered operator key: ${which} — all PQ authorisations use it`);

  const art = loadArtifact("VerdictRegistry");
  const abi = art.abi as AbiItem[];
  const pub = publicClient();
  const wallet = walletClient(operator);
  const opEvm = operator.evm as Address;

  const read = (fn: string, args: readonly unknown[] = []) =>
    pub.readContract({ address: registryAddr, abi: abi as never, functionName: fn, args: args as never } as never);

  const pqAuthorize = async (
    opClass: Hex,
    payload: Hex,
    dl: bigint,
    kp: PqcKeypair,
  ): Promise<Hex> => {
    const nonce = (await read("pqcNonces", [opEvm, opClass])) as bigint;
    const digest = (await read("pqcDigest", [opEvm, opClass, payload, nonce, dl])) as Hex;
    return signDigest(digest, kp);
  };

  // Plain EVM send with explicit gas (same pattern as the campaign):
  const sendCall = async (fn: string, args: readonly unknown[]): Promise<{ hash: Hex; success: boolean }> => {
    const gasPrice = await pub.getGasPrice();
    const data = (encodeFunctionData as (a: unknown) => Hex)({ abi, functionName: fn, args });
    const hash = await wallet.sendTransaction({
      to: registryAddr,
      data,
      gas: 1_500_000n,
      gasPrice,
    } as never);
    const receipt = await pub.waitForTransactionReceipt({ hash });
    return { hash, success: receipt.status === "success" };
  };

  state.windows = state.windows ?? {};
  state.windows.attestation = await openWindow(operator, WINDOWS.attestation, "attestation", currentPqc);
  saveState(state);

  state.attestations = state.attestations ?? {};
  try {
    for (const key of REPORT_FILES) {
      const report = JSON.parse(
        readFileSync(join(REPO_ROOT, "scripts/testnet/reports", `${key}.json`), "utf8"),
      ) as RunReport & {
        manifest: { targetAddress: Address; targetName: string; catalogueVersion: string };
        valueAtRiskWei: string;
        valueMovedWei: string;
        gradeLetter: string;
      };
      const target = report.manifest.targetAddress;
      const hashHex = reportHashHex(report);
      const reportHash = (`0x${hashHex}`) as Hex;
      const runId = keccak256(toBytes(hashHex));
      const grade = GRADE_UINT[report.gradeLetter];
      if (!grade) throw new Error(`${key}: unknown grade letter ${report.gradeLetter}`);
      const valueAtRisk = BigInt(report.valueAtRiskWei);
      const valueMoved = BigInt(report.valueMovedWei);
      const version = report.manifest.catalogueVersion;

      // getRun reverts RunNotFound() for an unrecorded run — that
      // revert IS the "not recorded yet" signal.
      let existing: { recordedAt: bigint } | null = null;
      try {
        existing = (await read("getRun", [runId])) as { recordedAt: bigint };
      } catch {
        existing = null;
      }
      let recordTx: Hex | undefined;
      let attestTx: Hex | undefined;
      if (!existing || existing.recordedAt === 0n) {
        const opRecord = (await read("OP_RECORD_RUN")) as Hex;
        const payload = encodeAbiParameters(
          [
            { type: "address" },
            { type: "bytes32" },
            { type: "bytes32" },
            { type: "uint8" },
            { type: "uint256" },
            { type: "uint256" },
            { type: "bytes32" },
          ],
          [target, runId, reportHash, grade, valueAtRisk, valueMoved, keccak256(toBytes(version))],
        );
        const dl = deadline(3600);
        const sig = await pqAuthorize(opRecord, payload, dl, currentPqc);
        const out = await sendCall("recordRun", [
          target, runId, reportHash, grade, valueAtRisk, valueMoved, version, dl, sig,
        ]);
        if (!out.success) throw new Error(`${key}: recordRun tx ${out.hash} reverted`);
        recordTx = out.hash;
        log("attest", `${key}: recorded run ${runId} (tx ${recordTx})`);
      } else {
        log("attest", `${key}: run ${runId} already recorded — verifying instead of re-sending`);
      }

      const afterRecord = (await read("getRun", [runId])) as { attested: boolean };
      if (!afterRecord.attested) {
        const opAttest = (await read("OP_ATTEST")) as Hex;
        const payload = encodeAbiParameters(
          [{ type: "bytes32" }, { type: "address" }, { type: "bytes32" }],
          [runId, target, reportHash],
        );
        const dl = deadline(3600);
        const sig = await pqAuthorize(opAttest, payload, dl, currentPqc);
        const out = await sendCall("attest", [runId, dl, sig]);
        if (!out.success) throw new Error(`${key}: attest tx ${out.hash} reverted`);
        attestTx = out.hash;
        log("attest", `${key}: attested (tx ${attestTx})`);
      }

      // Independent verification of the final on-chain record.
      const [latestGrade, latestRunId, latestAttested] = (await read("latestGrade", [target])) as [
        number,
        Hex,
        boolean,
      ];
      const run = (await read("getRun", [runId])) as {
        target: Address;
        reportHash: Hex;
        grade: number;
        valueAtRisk: bigint;
        valueMoved: bigint;
        catalogueVersion: string;
        attested: boolean;
        recordedAt: bigint;
      };
      const ok =
        latestGrade === grade &&
        latestRunId.toLowerCase() === runId.toLowerCase() &&
        latestAttested === true &&
        run.attested === true &&
        run.reportHash.toLowerCase() === reportHash.toLowerCase() &&
        run.grade === grade &&
        run.valueAtRisk === valueAtRisk &&
        run.valueMoved === valueMoved &&
        run.catalogueVersion === version;
      if (!ok) {
        throw new Error(
          `${key}: on-chain verification mismatch — latestGrade=(${latestGrade}, ${latestRunId}, ${latestAttested}), run=${JSON.stringify(run, (_, v) => (typeof v === "bigint" ? v.toString() : v))}`,
        );
      }
      state.attestations[key] = {
        target,
        runId,
        reportHash,
        grade: report.gradeLetter,
        recordTx: recordTx ?? state.attestations[key]?.recordTx,
        attestTx: attestTx ?? state.attestations[key]?.attestTx,
      };
      saveState(state);
      log("attest", `${key}: verified on-chain — grade ${report.gradeLetter}, attested`);
    }
  } finally {
    await closeWindow(operator, "attestation", currentPqc);
  }

  const probe = await probePqc(operator.cosmos, currentPqc.publicKey);
  if (!probe.registered || !probe.pubkeyMatchesLocal) {
    throw new Error("final PQC probe does not show the resolved key as registered");
  }
  log("attest", "done: all four diana runs recorded, attested and verified in the VerdictRegistry");
}

main().catch((err: unknown) => {
  console.error(`[attest] FAILED: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
