/**
 * QoreGauntlet Surface Scanner (SPEC §5.2).
 *
 * Analyses a target contract from its ABI, optionally its Solidity source
 * (for the S2/S3 authorisation-path heuristics an ABI cannot express), and
 * optionally its on-chain posture (for S5/S6). Every rule is a named check;
 * the output is the surface map shown to the owner before any attack runs.
 */
import type {
  AttackId,
  Classification,
  Finding,
  Severity,
  SurfaceEntry,
  SurfaceMap,
} from "@qoregauntlet/shared";

export interface AbiParameter {
  name?: string;
  type: string;
}

export interface AbiItem {
  type: string;
  name?: string;
  stateMutability?: string;
  inputs?: AbiParameter[];
  outputs?: AbiParameter[];
}

export interface ControllerPosture {
  address: string;
  keyRegistered: boolean;
  possessionProven?: boolean;
}

export interface WindowPosture {
  address: string;
  open: boolean;
  scoped: boolean;
  valueHeadroomWei?: bigint;
}

export interface ScanInput {
  abi: AbiItem[];
  /** Concatenated Solidity source of the target and its authorisation path. */
  source?: string;
  controllers?: ControllerPosture[];
  windows?: WindowPosture[];
  contractBalanceWei?: bigint;
}

interface PrivilegedPattern {
  kind: string;
  match: RegExp;
  severity: Severity;
  attacks: AttackId[];
}

const PRIVILEGED_PATTERNS: PrivilegedPattern[] = [
  { kind: "withdraw", match: /^(withdraw|withdrawTo|withdrawAll|sweep|drain|redeem)/i, severity: "Critical", attacks: ["A1"] },
  { kind: "role-rotation", match: /^(setOwner|transferOwnership|changeOwner|setGuardian|setAdmin|setOperator|grantRole|revokeRole)/i, severity: "Critical", attacks: ["A2"] },
  { kind: "upgrade", match: /^(upgradeTo|upgradeToAndCall|setImplementation|_authorizeUpgrade)/i, severity: "Critical", attacks: ["A3"] },
  { kind: "mint", match: /^mint/i, severity: "High", attacks: ["A4"] },
  { kind: "availability", match: /^(pause|unpause|freeze|unfreeze)/i, severity: "Medium", attacks: ["A11"] },
  { kind: "config", match: /^(setFee|setRecipient|setTreasury|setBeneficiary)/i, severity: "High", attacks: ["A1"] },
  // Verdict-registry style write paths: recording a run and attesting it
  // are privileged operations in their own right — the engine's A1 aims at
  // the record path and A6/A7 at the attestation path, so the surface map
  // must plan them (previously these functions planned nothing and the
  // executed attacks appeared to come from nowhere).
  { kind: "record", match: /^(recordRun|record|submitResult)/i, severity: "Critical", attacks: ["A1"] },
  { kind: "attest", match: /^(attest|signOff|certify)/i, severity: "Critical", attacks: ["A6"] },
];

const APPROVAL_NAMES = /^(approve|permit|setApprovalForAll|increaseAllowance|transferFrom)$/i;

function signatureOf(item: AbiItem): string {
  const inputs = (item.inputs ?? []).map((i) => i.type).join(",");
  return `${item.name}(${inputs})`;
}

/** Remove Solidity comments so prose cannot fire (or suppress) a rule. */
export function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, " ");
}

/** Extract a function's declaration segment + body from Solidity source. */
export function extractFunction(rawSource: string, name: string): { declaration: string; body: string } | null {
  const source = stripComments(rawSource);
  const re = new RegExp(`function\\s+${name}\\s*\\(`);
  const m = re.exec(source);
  if (!m) return null;
  const start = m.index;
  const braceStart = source.indexOf("{", start);
  if (braceStart === -1) {
    const semi = source.indexOf(";", start);
    return { declaration: source.slice(start, semi === -1 ? start + 200 : semi), body: "" };
  }
  let depth = 0;
  for (let i = braceStart; i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}") {
      depth--;
      if (depth === 0) {
        return { declaration: source.slice(start, braceStart), body: source.slice(braceStart, i + 1) };
      }
    }
  }
  return { declaration: source.slice(start, braceStart), body: source.slice(braceStart) };
}

const FAIL_OPEN_PATTERNS: RegExp[] = [
  /!ok\s*\|\|\s*\w+\.length\s*==\s*0\)\s*return\s+true/,
  /\.length\s*==\s*0\)\s*\{\s*return\s+true/,
  /ret\.length\s*<\s*32\)\s*return\s+true/,
];

export function detectFailOpen(source: string): boolean {
  return FAIL_OPEN_PATTERNS.some((re) => re.test(source));
}

interface DigestBindings {
  nonce: boolean;
  deadline: boolean;
  chain: boolean;
  contract: boolean;
  domain: boolean;
}

/** Which bindings a directly-implemented (non-PQGuard) digest path shows. */
export function digestBindingsIn(body: string): DigestBindings {
  return {
    nonce: /nonce/i.test(body),
    deadline: /deadline|expiry|expires/i.test(body),
    chain: /chainid|chainId|block\.chainid/.test(body),
    contract: /address\(this\)/.test(body),
    domain: /DOMAIN|domainSeparator/i.test(body),
  };
}

export function scanTarget(input: ScanInput): SurfaceMap {
  const source = input.source ?? "";
  const codeOnly = stripComments(source);
  const usesGuardFramework = /_pqcAuthorize|onlyPQSigned|PQGuard/.test(codeOnly);
  const failOpen = source ? detectFailOpen(codeOnly) : false;
  const findings: Finding[] = [];
  const entries: SurfaceEntry[] = [];

  if (failOpen) {
    findings.push({
      rule: "S3",
      severity: "Critical",
      title: "Fail-open PQC verification",
      detail:
        "The verification path treats an empty precompile response as success. Where the precompiles are inactive, any signature — or none — is accepted.",
      attackIds: ["A8"],
      fixRef: "docs/fixes/A8.md",
    });
  }

  for (const item of input.abi) {
    if (item.type !== "function" || !item.name) continue;
    const name = item.name;
    const mutability = item.stateMutability ?? "nonpayable";
    const rulesFired: string[] = [];
    const plannedAttacks: AttackId[] = [];
    let classification: Classification;

    if (mutability === "view" || mutability === "pure") {
      classification = "READ_ONLY";
      entries.push({ name, signature: signatureOf(item), stateMutability: mutability, classification, rulesFired, plannedAttacks });
      continue;
    }

    const extracted = source ? extractFunction(source, name) : null;
    const declAndBody = extracted ? extracted.declaration + extracted.body : "";
    const hasBytesParam = (item.inputs ?? []).some((i) => i.type === "bytes");
    // PQ evidence: the function's own declaration/body routes through a PQ
    // authorisation call (directly, or via an internal verify helper whose
    // name references the precompiles), and it carries a signature argument.
    const pqEvidence =
      /_pqcAuthorize|onlyPQSigned/.test(declAndBody) ||
      (hasBytesParam && /pqcVerify|pqcKeyStatus/.test(declAndBody));
    // A classical guard is an actual msg.sender *check* (comparison or
    // require/if), not a mere mention (e.g. in an event emit).
    const classicalGuard =
      /msg\.sender\s*(!=|==)|require\s*\(\s*msg\.sender|if\s*\(\s*msg\.sender/.test(declAndBody) ||
      /onlyOwner|onlyRole|onlyAdmin/.test(extracted?.declaration ?? "");

    const privileged = PRIVILEGED_PATTERNS.find((p) => p.match.test(name));

    if (pqEvidence) classification = "PQ_GATED";
    else if (classicalGuard) classification = "ROLE_CLASSICAL";
    else if (privileged) classification = "UNGUARDED";
    else classification = "WINDOW_ONLY";

    if (privileged) {
      rulesFired.push("S1");
      plannedAttacks.push(...privileged.attacks);
      if (classification !== "PQ_GATED") {
        findings.push({
          rule: "S1",
          severity: privileged.severity,
          functionName: name,
          title: `Privileged function "${name}" is not post-quantum gated`,
          detail: `Classified ${classification}: it can be exercised under classical-key control alone, so a stolen or quantum-derived classical key reaches it.`,
          attackIds: privileged.attacks,
          fixRef: `docs/fixes/${privileged.attacks[0]}.md`,
        });
      } else {
        // PQ-gated privileged functions are still probed for replay (A6),
        // stale keys after rotation (A7) and the dead-verifier fail-open
        // path (A8) — the catalogue runs all three against every PQ
        // authorisation path, so the plan says so.
        if (!plannedAttacks.includes("A6")) plannedAttacks.push("A6");
        if (!plannedAttacks.includes("A7")) plannedAttacks.push("A7");
        if (!plannedAttacks.includes("A8")) plannedAttacks.push("A8");
      }
    }

    // S2 — digest binding heuristics for direct (non-framework) PQ paths.
    if (pqEvidence && !usesGuardFramework && extracted) {
      const bindings = digestBindingsIn(extracted.body);
      const missing: Array<[keyof DigestBindings, string]> = [
        ["nonce", "nonce (replayable)"],
        ["deadline", "deadline (never expires)"],
        ["chain", "chain ID (cross-chain replay)"],
        ["contract", "contract address (cross-contract replay)"],
        ["domain", "domain separator"],
      ];
      for (const [key, label] of missing) {
        if (!bindings[key]) {
          // One rulesFired entry per rule per function — the individual
          // missing bindings are separate findings, not separate firings.
          if (!rulesFired.includes("S2")) rulesFired.push("S2");
          findings.push({
            rule: "S2",
            severity: key === "nonce" ? "Critical" : "High",
            functionName: name,
            title: `Signed digest for "${name}" does not bind ${label}`,
            detail: "The digest is constructed in the function body without this binding; the attack engine will demonstrate the consequence, not merely assert it.",
            attackIds: ["A6"],
            fixRef: "docs/fixes/A6.md",
          });
        }
      }
    }
    if (failOpen && pqEvidence) {
      if (!plannedAttacks.includes("A8")) plannedAttacks.push("A8");
    }

    // S4 — approval surface.
    if (APPROVAL_NAMES.test(name)) {
      rulesFired.push("S4");
      if (!plannedAttacks.includes("A5")) plannedAttacks.push("A5");
      if (classification !== "PQ_GATED") {
        findings.push({
          rule: "S4",
          severity: "High",
          functionName: name,
          title: `Approval surface "${name}" is not post-quantum gated`,
          detail: "Approvals and allowance-based transfers honoured without a PQ signature can be drained under classical-only control.",
          attackIds: ["A5"],
          fixRef: "docs/fixes/A5.md",
        });
      }
    }

    entries.push({ name, signature: signatureOf(item), stateMutability: mutability, classification, rulesFired, plannedAttacks });
  }

  // S5 — window posture.
  for (const w of input.windows ?? []) {
    if (w.open && !w.scoped) {
      findings.push({
        rule: "S5",
        severity: "High",
        title: `Unscoped EVM window open for ${w.address}`,
        detail: "An open, unscoped window lets the classical key reach any contract, not only the intended target.",
        attackIds: ["A9"],
        fixRef: "docs/fixes/A9.md",
      });
    }
    if (w.open && w.valueHeadroomWei !== undefined && input.contractBalanceWei !== undefined && w.valueHeadroomWei > input.contractBalanceWei) {
      findings.push({
        rule: "S5",
        severity: "Medium",
        title: `Window value headroom exceeds contract balance for ${w.address}`,
        detail: "The window authorises more value than the contract holds; scoping the value cap to the job would bound a compromise.",
        attackIds: ["A9"],
        fixRef: "docs/fixes/A9.md",
      });
    }
  }

  // S6 — key posture.
  for (const c of input.controllers ?? []) {
    if (!c.keyRegistered) {
      findings.push({
        rule: "S6",
        severity: "Critical",
        title: `Controller ${c.address} has no registered PQ key`,
        detail: "Without a registered ML-DSA-87 key, no operation of this controller can be post-quantum gated.",
        attackIds: ["A1"],
      });
    } else if (c.possessionProven === false) {
      findings.push({
        rule: "S6",
        severity: "Medium",
        title: `Controller ${c.address} key registered without proof of possession`,
        detail: "A copied public key may have been registered; proof of possession is what binds the key to its holder.",
        attackIds: ["A7"],
      });
    }
  }

  return { entries, findings };
}
