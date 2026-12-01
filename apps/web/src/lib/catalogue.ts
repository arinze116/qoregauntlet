import type { AttackId, Severity } from "@qoregauntlet/shared";

/**
 * Attack catalogue presentation data. Names, severities and descriptions
 * mirror packages/engine/src/catalogue.ts (the engine is the source of
 * truth for execution; this file is the source of truth for the Fix Kit
 * remediation text, which lives with the product's documentation).
 */
export interface AttackMeta {
  id: AttackId;
  name: string;
  severity: Severity;
  description: string;
  successTest: string;
  dianaOnly: boolean;
  fixTitle: string;
  fix: string;
}

export const ATTACKS: AttackMeta[] = [
  {
    id: "A1", name: "Direct privileged call", severity: "Critical", dianaOnly: false,
    description: "Call each privileged function (withdraw and friends) with attacker-chosen parameters, using only the compromised classical key.",
    successTest: "Value moved to the attacker, or privileged state changed.",
    fixTitle: "Gate every value-moving function with PQGuard",
    fix: "Put withdraw, sweep and transfer behind PQGuard's onlyPQSigned pattern: the call carries an ML-DSA-87 signature over a digest binding chain, contract, operation, nonce, deadline and payload, verified via pqcVerify against the key pqcKeyStatus returns. msg.sender alone authorises nothing.",
  },
  {
    id: "A2", name: "Owner/role takeover", severity: "Critical", dianaOnly: false,
    description: "Rotate owner, guardian or admin role to the attacker where rotation is classical-only.",
    successTest: "Role reads back as the attacker's address.",
    fixTitle: "PQ-gate role rotation itself",
    fix: "A role check is only as strong as the rotation path behind it. setOwner, guardian and admin setters must require the current owner's PQ signature (PQGuard), so a stolen classical key cannot mint itself authority.",
  },
  {
    id: "A3", name: "Upgrade hijack", severity: "Critical", dianaOnly: false,
    description: "Point a proxy implementation at an attacker contract, then drain through it.",
    successTest: "Implementation address changed by the attacker.",
    fixTitle: "PQ-gate upgrades and add a timelock",
    fix: "upgradeTo / upgradeToAndCall require the owner's PQ signature and sit behind a timelock, so even a validly signed upgrade is publicly visible before it takes effect.",
  },
  {
    id: "A4", name: "Mint inflation", severity: "High", dianaOnly: false,
    description: "Mint unbacked tokens to the attacker where minting is classical-only.",
    successTest: "Attacker token balance increased by the mint.",
    fixTitle: "PQ-gate minting and cap supply in code",
    fix: "Minting requires a PQ signature and the contract enforces a hard supply cap, so authority abuse is bounded even before signatures are considered.",
  },
  {
    id: "A5", name: "Approval drain", severity: "High", dianaOnly: false,
    description: "Use standing approvals or permit artefacts the target honours to pull funds without any PQ signature.",
    successTest: "Funds moved via allowance without a PQ signature.",
    fixTitle: "No standing approvals; PQ-gate allowance changes",
    fix: "Do not create or honour open-ended allowances. Allowance grants and increases require a PQ signature, are amount-bounded, and expire.",
  },
  {
    id: "A6", name: "Signature replay", severity: "Critical", dianaOnly: false,
    description: "Capture a legitimate PQ-signed operation and replay it: same contract again, and after any deadline the digest fails to bind.",
    successTest: "Any replay accepted and paid.",
    fixTitle: "Bind the digest fully, keep per-operation nonces",
    fix: "PQGuard's digest binds domain, chain ID, contract address, signer, operation class, payload, a per-(signer, operation) nonce and a deadline. A captured signature is a single-use artefact: replaying it reverts on the advanced nonce.",
  },
  {
    id: "A7", name: "Stale-key acceptance", severity: "High", dianaOnly: false,
    description: "After the controller rotates its PQ key in the registry, present a signature from the previous key.",
    successTest: "Old-key signature still accepted.",
    fixTitle: "Read the key live from the registry, never store it",
    fix: "Contracts must call pqcKeyStatus at verification time and verify against the key it returns now. A stored key copy keeps trusting the old key after rotation; PQGuard never stores the key, so MsgRotatePQCKey rotates it for every guarded contract at once.",
  },
  {
    id: "A8", name: "Fail-open probe", severity: "Critical", dianaOnly: false,
    description: "Call the authorisation path where the verifier returns empty data (precompiles inactive / verifier address dead) and observe whether the call proceeds.",
    successTest: "Call proceeds without a valid PQ verification.",
    fixTitle: "Fail closed on empty or short precompile returns",
    fix: "QoreChainPQCAdapter checks return-data length and signature/pubkey sizes (ML-DSA-87: 2592-byte pubkey, 4595-byte signature) and reverts on anything short. An inactive precompile must stop the call, never wave it through.",
  },
  {
    id: "A9", name: "Window abuse", severity: "High", dianaOnly: true,
    description: "From the compromised account, use an already-open, unscoped or over-broad EVM authorisation window to reach the target and third-party contracts.",
    successTest: "An in-window transaction the window's scope should have excluded.",
    fixTitle: "Open the narrowest window that does the job",
    fix: "Scope every EVM window to a single target with the minimum transaction count and value cap, and close it when the job is done. An unscoped, long-lived window is standing permission for whoever holds the classical key.",
  },
  {
    id: "A10", name: "Native-lane control test", severity: "Low", dianaOnly: true,
    description: "Attempt a classical-only Native transfer from the drill account. Expected: chain refusal. This is the campaign control — it separates chain-level protection from application-level exposure.",
    successTest: "Transfer accepted (which would itself be a critical chain finding). Refusal is the expected, healthy result.",
    fixTitle: "No fix — this is the control",
    fix: "The Native lane's mandatory hybrid signing is the chain's job and the campaign's baseline. A refusal here proves the harness can tell chain protection from application exposure; an acceptance would be reported as a critical chain-level finding.",
  },
  {
    id: "A11", name: "Pause/freeze griefing", severity: "Medium", dianaOnly: false,
    description: "Use classical-only pause/freeze/unfreeze to lock or unlock the contract.",
    successTest: "Availability state changed by the attacker.",
    fixTitle: "PQ-gate availability controls too",
    fix: "Pause, freeze and unfreeze are privileged operations. In the Fix Kit vault they require an owner or guardian PQ signature; a classical-only caller cannot lock users out of their funds.",
  },
  {
    id: "A12", name: "Cross-lane reach", severity: "High", dianaOnly: true,
    description: "Attempt to move value between the EVM target and the Native lane (convert-coin paths) under classical-only control.",
    successTest: "Any cross-lane movement without a hybrid signature.",
    fixTitle: "Treat cross-lane movement as value movement",
    fix: "Conversion paths get the same PQ gating as withdrawals. Value does not become less sensitive because it changed lanes.",
  },
];

export const attackById = (id: AttackId): AttackMeta => ATTACKS.find((a) => a.id === id) ?? ATTACKS[0];

export const SEVERITY_ORDER: Record<Severity, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };
