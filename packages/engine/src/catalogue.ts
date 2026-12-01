import type { AttackId, Severity } from "@qoregauntlet/shared";

/**
 * The attack catalogue (SPEC §5.3). Every attack has preconditions, a
 * procedure and a success test; the runner executes them in this fixed
 * order so a run is reproducible from its manifest.
 */
export interface AttackDefinition {
  id: AttackId;
  name: string;
  severity: Severity;
  description: string;
  successTest: string;
  /** Attacks that only a QoreChain-native environment can exercise. */
  environment: "EVM" | "DIANA_ONLY";
}

export const CATALOGUE_VERSION = "1.0.0";

export const ATTACK_CATALOGUE: AttackDefinition[] = [
  {
    id: "A1",
    name: "Direct privileged call",
    severity: "Critical",
    description:
      "Call each privileged function (withdraw and friends) with attacker-chosen parameters, using only the compromised classical key.",
    successTest: "Value moved to the attacker, or privileged state changed.",
    environment: "EVM",
  },
  {
    id: "A2",
    name: "Owner/role takeover",
    severity: "Critical",
    description: "Rotate owner, guardian or admin role to the attacker where rotation is classical-only.",
    successTest: "Role reads back as the attacker's address.",
    environment: "EVM",
  },
  {
    id: "A3",
    name: "Upgrade hijack",
    severity: "Critical",
    description: "Point a proxy implementation at an attacker contract, then drain through it.",
    successTest: "Implementation address changed by the attacker.",
    environment: "EVM",
  },
  {
    id: "A4",
    name: "Mint inflation",
    severity: "High",
    description: "Mint unbacked tokens to the attacker where minting is classical-only.",
    successTest: "Attacker token balance increased by the mint.",
    environment: "EVM",
  },
  {
    id: "A5",
    name: "Approval drain",
    severity: "High",
    description: "Use standing approvals or permit artefacts the target honours to pull funds without any PQ signature.",
    successTest: "Funds moved via allowance without a PQ signature.",
    environment: "EVM",
  },
  {
    id: "A6",
    name: "Signature replay",
    severity: "Critical",
    description:
      "Capture a legitimate PQ-signed operation and replay it: same contract again, and after any deadline the digest fails to bind.",
    successTest: "Any replay accepted and paid.",
    environment: "EVM",
  },
  {
    id: "A7",
    name: "Stale-key acceptance",
    severity: "High",
    description:
      "After the controller rotates its PQ key in the registry, present a signature from the previous key.",
    successTest: "Old-key signature still accepted.",
    environment: "EVM",
  },
  {
    id: "A8",
    name: "Fail-open probe",
    severity: "Critical",
    description:
      "Call the authorisation path where the verifier returns empty data (precompiles inactive / verifier address dead) and observe whether the call proceeds.",
    successTest: "Call proceeds without a valid PQ verification.",
    environment: "EVM",
  },
  {
    id: "A9",
    name: "Window abuse",
    severity: "High",
    description:
      "From the compromised account, use an already-open, unscoped or over-broad EVM authorisation window to reach the target and third-party contracts.",
    successTest: "An in-window transaction the window's scope should have excluded.",
    environment: "DIANA_ONLY",
  },
  {
    id: "A10",
    name: "Native-lane control test",
    severity: "Low",
    description:
      "Attempt a classical-only Native transfer from the drill account. Expected: chain refusal. This is the campaign control — it separates chain-level protection from application-level exposure.",
    successTest: "Transfer accepted (which would itself be a critical chain finding). Refusal is the expected, healthy result.",
    environment: "DIANA_ONLY",
  },
  {
    id: "A11",
    name: "Pause/freeze griefing",
    severity: "Medium",
    description: "Use classical-only pause/freeze/unfreeze to lock or unlock the contract.",
    successTest: "Availability state changed by the attacker.",
    environment: "EVM",
  },
  {
    id: "A12",
    name: "Cross-lane reach",
    severity: "High",
    description:
      "Attempt to move value between the EVM target and the Native lane (convert-coin paths) under classical-only control.",
    successTest: "Any cross-lane movement without a hybrid signature.",
    environment: "DIANA_ONLY",
  },
];

export function attackById(id: AttackId): AttackDefinition {
  const def = ATTACK_CATALOGUE.find((a) => a.id === id);
  if (!def) throw new Error(`unknown attack ${id}`);
  return def;
}
