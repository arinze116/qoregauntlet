"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, ShieldX, Vault } from "lucide-react";
import { UnavailablePanel } from "./UnavailablePanel";

type Kind = "reference-vulnerable" | "reference-hardened" | "evm";

const inputCls =
  "min-h-11 w-full rounded-lg border border-line-strong bg-paper-raised px-3 py-2.5 text-base text-ink placeholder:text-ink-3 aria-invalid:border-breach sm:text-sm";
const labelCls = "mb-2 block text-[0.9rem] font-medium text-ink";
const fieldErrorCls = "mt-2 text-[0.875rem] font-medium text-breach";

const EVM_ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
/** Native-lane (bech32) addresses are accepted in the address field too
 *  and validated as such — the API stores them as the native address. */
const QOR_ADDRESS_RE = /^qor1[0-9a-z]{38,}$/;

const CHOICES: Array<{
  kind: Kind;
  icon: typeof ShieldX;
  title: string;
  sub: string;
}> = [
  {
    kind: "reference-vulnerable",
    icon: ShieldX,
    title: "VulnerableVault",
    sub: "Reference target — five planted holes (pre-authorised)",
  },
  {
    kind: "reference-hardened",
    icon: ShieldCheck,
    title: "HardenedVault",
    sub: "Reference target — Fix Kit applied (pre-authorised)",
  },
  {
    kind: "evm",
    icon: Vault,
    title: "My own contract",
    sub: "A contract you control on qorechain-diana",
  },
];

/**
 * The explanation shown BEFORE anything is registered on a deployment
 * whose API is read-only for targets (the hosted one): it serves the
 * recorded targets from a seeded store that is not persistent across
 * server instances, so a target registered there would be listed by
 * one instance and "not found" by the next. The honest action is to
 * say so up front and point at the local deployment — never to accept
 * a registration that cannot be kept.
 */
function ReadOnlyNotice() {
  return (
    <UnavailablePanel
      title="Targets can't be registered from this hosted site"
      cause="This hosted deployment is read-only for registration: it serves the recorded targets from a seeded store that is not persistent across server instances, so a target registered here would vanish — its page would read 'Record not found' on the next read. Registration works in full on a local deployment."
    />
  );
}

export function TargetForm({ targetsReadOnly = false }: { targetsReadOnly?: boolean }) {
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("reference-vulnerable");
  const [name, setName] = useState("");
  const [evmAddress, setEvmAddress] = useState("");
  const [controlProofSig, setControlProofSig] = useState("");
  const [ack, setAck] = useState(false);
  const [failure, setFailure] = useState<{ cause?: string } | null>(null);
  const [notice, setNotice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState<{ name?: boolean; addr?: boolean; proof?: boolean }>({});

  const isRef = kind !== "evm";
  const defaultName =
    kind === "reference-vulnerable"
      ? "VulnerableVault (reference target)"
      : kind === "reference-hardened"
        ? "HardenedVault (reference target)"
        : "";

  // Inline validation (C12): the form explains itself and the submit
  // button stays disabled until every field it needs is valid.
  const addrValid = EVM_ADDRESS_RE.test(evmAddress.trim()) || QOR_ADDRESS_RE.test(evmAddress.trim());
  const nameError = !isRef && name.trim().length === 0 ? "Give the target a name." : null;
  const addrError = !addrValid
    ? "Enter the contract address as a 0x-prefixed 20-byte EVM address (or its qor1… native address)."
    : null;
  const proofError =
    controlProofSig.trim().length === 0
      ? "The control proof is required — QoreGauntlet only attacks targets whose controller has authorised the test."
      : !/^0x[0-9a-fA-F]{64,}$|^[0-9a-fA-F]{64,}$|^[A-Za-z0-9+/]{64,}={0,2}$/.test(controlProofSig.trim())
        ? "That doesn't look like a signature — paste the full ML-DSA-87 signature (a long hex or base64 string), not a password or a private key."
        : null;
  const valid = isRef || (!nameError && !addrError && !proofError && ack);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (targetsReadOnly) {
      // No request is made: the panel comes first, nothing is registered.
      setNotice((v) => !v);
      return;
    }
    setTouched({ name: true, addr: true, proof: true });
    if (!valid) return;
    setFailure(null);
    setBusy(true);
    try {
      // Same-origin proxy (app/api/targets): never a cross-origin
      // browser call to the API, never a bare "Failed to fetch".
      const res = await fetch(`/api/targets`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || defaultName,
          kind,
          evmAddress: isRef || !EVM_ADDRESS_RE.test(evmAddress.trim()) ? undefined : evmAddress.trim(),
          nativeAddress: isRef || EVM_ADDRESS_RE.test(evmAddress.trim()) ? undefined : evmAddress.trim(),
          controlProofSig: isRef ? undefined : controlProofSig.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (json.error === "targets-read-only") {
          // The API itself is read-only (the capability check above was
          // made when the page rendered; this is the same honesty,
          // enforced at the source).
          setNotice(true);
        } else {
          setFailure(
            json.error === "api-unreachable"
              ? {}
              : { cause: `The API refused the registration: ${json.error ?? `status ${res.status}`}.` },
          );
        }
        setBusy(false);
        return;
      }
      router.push(`/targets/${json.target.id}`);
    } catch {
      setFailure({});
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <fieldset className="m-0 border-0 p-0">
        <legend className={labelCls}>Target type</legend>
        <div className="grid gap-2">
          {CHOICES.map((c) => {
            const Icon = c.icon;
            const selected = kind === c.kind;
            return (
              <label
                key={c.kind}
                className="field-choice"
                data-selected={selected || undefined}
              >
                <input
                  type="radio"
                  name="kind"
                  value={c.kind}
                  className="size-4 shrink-0 accent-action"
                  checked={selected}
                  onChange={() => setKind(c.kind)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{c.title}</span>
                  <span className="mt-0.5 block text-xs text-ink-2">{c.sub}</span>
                </span>
                <Icon size={19} strokeWidth={1.75} aria-hidden className={selected ? "text-ink" : "text-ink-3"} />
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-8">
        <label htmlFor="name" className={labelCls}>
          Name
        </label>
        <input
          id="name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, name: true }))}
          placeholder={defaultName || "My vault"}
          className={inputCls}
          aria-invalid={!isRef && touched.name && !!nameError}
          aria-describedby={!isRef && touched.name && nameError ? "name-error" : undefined}
        />
        {!isRef && touched.name && nameError && (
          <p id="name-error" className={fieldErrorCls}>
            {nameError}
          </p>
        )}
      </div>

      {!isRef && (
        <>
          <div className="mt-6">
            <label htmlFor="addr" className={labelCls}>
              Contract address on Diana testnet
            </label>
            <input
              id="addr"
              type="text"
              value={evmAddress}
              onChange={(e) => setEvmAddress(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, addr: true }))}
              placeholder="0x…"
              className={`${inputCls} font-mono`}
              aria-invalid={touched.addr && !!addrError}
              aria-describedby={touched.addr && addrError ? "addr-error" : undefined}
            />
            {touched.addr && addrError && (
              <p id="addr-error" className={fieldErrorCls}>
                {addrError}
              </p>
            )}
          </div>
          <div className="mt-6">
            <label htmlFor="proof" className={labelCls}>
              Control proof signature
            </label>
            <textarea
              id="proof"
              rows={3}
              value={controlProofSig}
              onChange={(e) => setControlProofSig(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, proof: true }))}
              placeholder="Signature from the contract controller's registered PQ key"
              className={`${inputCls} font-mono`}
              aria-invalid={touched.proof && !!proofError}
              aria-describedby={touched.proof && proofError ? "proof-help proof-error" : "proof-help"}
            />
            <p id="proof-help" className="mt-1 text-xs text-ink-3">ML-DSA-87 signature over the registration statement (SPEC §5.1).</p>
            {touched.proof && proofError && (
              <p id="proof-error" className={fieldErrorCls}>
                {proofError}
              </p>
            )}
          </div>
          <div className="mt-6 rounded-lg border border-line bg-inset p-4 text-sm text-ink-2 sm:p-5">
            <h2 className="text-sm font-semibold text-caution">
              Before you continue
            </h2>
            <p className="mb-0 mt-3 leading-relaxed">
              A campaign against your own contract runs from a fresh testnet drill account whose classical
              key you deliberately hand to the attacker engine — the same model as the official Q-Day
              Drill. Use only an account that has never held mainnet funds. The key is held in worker memory
              during the run and is never stored. Note: a campaign attacks through the gauntlet target
              interface, so your contract must be deployed as a gauntlet target through the project
              pipeline before a campaign can run against it (Methodology: running against your own
              contract). Reference targets run in full from this site, on diana and on a local chain.
            </p>
            <label htmlFor="ack" className="mt-3 flex min-h-11 cursor-pointer items-start gap-3 py-2 leading-relaxed">
              <input
                id="ack"
                type="checkbox"
                checked={ack}
                onChange={(e) => setAck(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0"
                  style={{ accentColor: "var(--action)" }}
              />
              <span>I control this contract and I understand the drill-account model.</span>
            </label>
          </div>
        </>
      )}

      {failure !== null && <UnavailablePanel title="This target couldn't be registered" cause={failure.cause} />}
      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="submit"
          disabled={busy || (!valid && !targetsReadOnly)}
          aria-expanded={targetsReadOnly ? notice : undefined}
          className="qg-button qg-button-primary"
        >
          {busy ? "Registering…" : "Register target"}
        </button>
        {!isRef && !valid && !targetsReadOnly && (
          <span className="text-sm text-ink-2">
            Complete the name, a valid diana address, the control proof and the acknowledgement to register.
          </span>
        )}
      </div>
      {targetsReadOnly && <p className="mt-2 text-sm text-ink-3">Hosted registration is read-only. This button opens an explanation.</p>}
      {notice && <ReadOnlyNotice />}
    </form>
  );
}
