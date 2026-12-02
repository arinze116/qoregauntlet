"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, ShieldX, Vault } from "lucide-react";
import { UnavailablePanel } from "./UnavailablePanel";

type Kind = "reference-vulnerable" | "reference-hardened" | "evm";

const inputCls =
  "w-full rounded-lg border border-line bg-paper-raised px-3.5 py-2.5 font-mono text-[0.9rem] text-ink placeholder:text-ink-3 focus:border-line-strong";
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

export function TargetForm() {
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("reference-vulnerable");
  const [name, setName] = useState("");
  const [evmAddress, setEvmAddress] = useState("");
  const [controlProofSig, setControlProofSig] = useState("");
  const [ack, setAck] = useState(false);
  const [failure, setFailure] = useState<{ cause?: string } | null>(null);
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
      : null;
  const valid = isRef || (!nameError && !addrError && !proofError && ack);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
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
        setFailure(
          json.error === "api-unreachable"
            ? {}
            : { cause: `The API refused the registration: ${json.error ?? `status ${res.status}`}.` },
        );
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
        <legend className={labelCls}>Target</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {CHOICES.map((c) => {
            const Icon = c.icon;
            const selected = kind === c.kind;
            return (
              <label
                key={c.kind}
                className={`block cursor-pointer rounded-[10px] border bg-paper-raised p-4 transition-[border-color,box-shadow] duration-150 ${
                  selected
                    ? "border-ink shadow-[0_1px_2px_rgba(28,25,19,0.12),0_8px_20px_-12px_rgba(28,25,19,0.35)]"
                    : "border-line hover:border-line-strong"
                }`}
              >
                <input
                  type="radio"
                  name="kind"
                  className="sr-only"
                  checked={selected}
                  onChange={() => setKind(c.kind)}
                />
                <Icon size={20} strokeWidth={1.75} aria-hidden className={selected ? "text-ink" : "text-ink-3"} />
                <span className="mt-2.5 block font-display text-[1.15rem] font-medium leading-tight">{c.title}</span>
                <span className="mt-1 block text-[0.8125rem] leading-relaxed text-ink-2">{c.sub}</span>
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
          style={{ fontFamily: "var(--font-sans)" }}
          aria-invalid={!isRef && touched.name && !!nameError}
        />
        {!isRef && touched.name && nameError && (
          <p role="alert" className={fieldErrorCls}>
            {nameError}
          </p>
        )}
      </div>

      {!isRef && (
        <>
          <div className="mt-6">
            <label htmlFor="addr" className={labelCls}>
              Contract address on diana (EVM lane)
            </label>
            <input
              id="addr"
              type="text"
              value={evmAddress}
              onChange={(e) => setEvmAddress(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, addr: true }))}
              placeholder="0x…"
              className={inputCls}
              aria-invalid={touched.addr && !!addrError}
            />
            {touched.addr && addrError && (
              <p role="alert" className={fieldErrorCls}>
                {addrError}
              </p>
            )}
          </div>
          <div className="mt-6">
            <label htmlFor="proof" className={labelCls}>
              Control proof — ML-DSA-87 signature over the registration statement (SPEC §5.1)
            </label>
            <textarea
              id="proof"
              rows={3}
              value={controlProofSig}
              onChange={(e) => setControlProofSig(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, proof: true }))}
              placeholder="Signature from the contract controller's registered PQ key"
              className={inputCls}
              aria-invalid={touched.proof && !!proofError}
            />
            {touched.proof && proofError && (
              <p role="alert" className={fieldErrorCls}>
                {proofError}
              </p>
            )}
          </div>
          <div className="mt-8 rounded-[10px] border border-caution bg-paper-raised p-6">
            <h2 className="m-0 text-[0.8rem] font-semibold uppercase tracking-[0.14em] text-caution">
              Before you continue
            </h2>
            <p className="mb-0 mt-3 leading-relaxed">
              A campaign against your own contract runs from a fresh testnet drill account whose classical
              key you deliberately hand to the attacker engine — the same model as the official Q-Day
              Drill. Use only an account that has never held mainnet funds. The key is held in worker memory
              during the run and is never stored. Note: live diana campaigns are currently blocked in this
              deployment — they need a funded testnet account (see the target page after registering). Local
              campaigns against the reference targets work in full.
            </p>
            <label htmlFor="ack" className="mt-4 flex cursor-pointer items-start gap-3 leading-relaxed">
              <input
                id="ack"
                type="checkbox"
                checked={ack}
                onChange={(e) => setAck(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0"
                style={{ accentColor: "var(--ink)" }}
              />
              <span>I control this contract and I understand the drill-account model.</span>
            </label>
          </div>
        </>
      )}

      {failure !== null && <UnavailablePanel title="This target couldn't be registered" cause={failure.cause} />}
      <p className="mt-8">
        <button
          type="submit"
          disabled={busy || !valid}
          className="inline-flex min-h-[48px] items-center rounded-lg bg-ink px-6 py-3 text-[1rem] font-semibold text-paper shadow-[0_1px_2px_rgba(28,25,19,0.25),0_6px_16px_-8px_rgba(28,25,19,0.5)] transition-[transform,box-shadow,background-color] duration-150 ease-out hover:-translate-y-px active:scale-[0.96] disabled:cursor-not-allowed disabled:bg-ink-3 disabled:shadow-none"
        >
          {busy ? <span className="font-mono text-[0.9rem]">REGISTERING…</span> : "Register target"}
        </button>
        {!isRef && !valid && (
          <span className="ml-4 text-[0.875rem] text-ink-2">
            Complete the name, a valid diana address, the control proof and the acknowledgement to register.
          </span>
        )}
      </p>
    </form>
  );
}
