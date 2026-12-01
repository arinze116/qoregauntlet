"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, ShieldX, Vault } from "lucide-react";
import { API_BASE } from "@/lib/api";

type Kind = "reference-vulnerable" | "reference-hardened" | "evm";

const inputCls =
  "w-full rounded-lg border border-line bg-paper-raised px-3.5 py-2.5 font-mono text-[0.9rem] text-ink placeholder:text-ink-3 focus:border-line-strong";
const labelCls = "mb-2 block text-[0.9rem] font-medium text-ink";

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
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isRef = kind !== "evm";
  const defaultName =
    kind === "reference-vulnerable"
      ? "VulnerableVault (reference target)"
      : kind === "reference-hardened"
        ? "HardenedVault (reference target)"
        : "";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/targets`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || defaultName,
          kind,
          evmAddress: isRef ? undefined : evmAddress.trim(),
          controlProofSig: isRef ? undefined : controlProofSig.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `API returned ${res.status}`);
      router.push(`/targets/${json.target.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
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
          placeholder={defaultName || "My vault"}
          className={inputCls}
          style={{ fontFamily: "var(--font-sans)" }}
        />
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
              placeholder="0x…"
              className={inputCls}
            />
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
              placeholder="Signature from the contract controller's registered PQ key"
              className={inputCls}
            />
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

      {error && (
        <p role="alert" className="mt-6 font-medium text-breach">
          {error}
        </p>
      )}
      <p className="mt-8">
        <button
          type="submit"
          disabled={busy || (!isRef && !ack)}
          className="inline-flex min-h-[48px] items-center rounded-lg bg-ink px-6 py-3 text-[1rem] font-semibold text-paper shadow-[0_1px_2px_rgba(28,25,19,0.25),0_6px_16px_-8px_rgba(28,25,19,0.5)] transition-[transform,box-shadow,background-color] duration-150 ease-out hover:-translate-y-px active:scale-[0.96] disabled:cursor-not-allowed disabled:bg-ink-3 disabled:shadow-none"
        >
          {busy ? <span className="font-mono text-[0.9rem]">REGISTERING…</span> : "Register target"}
        </button>
      </p>
    </form>
  );
}
