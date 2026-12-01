"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { API_BASE } from "@/lib/api";

type Kind = "reference-vulnerable" | "reference-hardened" | "evm";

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
    <form className="qg" onSubmit={submit}>
      <label>Target</label>
      <div className="radio-row">
        <input type="radio" id="k-vuln" name="kind" checked={kind === "reference-vulnerable"} onChange={() => setKind("reference-vulnerable")} />
        <label htmlFor="k-vuln" style={{ margin: 0 }}>
          VulnerableVault — reference target, five planted holes (pre-authorised)
        </label>
      </div>
      <div className="radio-row">
        <input type="radio" id="k-hard" name="kind" checked={kind === "reference-hardened"} onChange={() => setKind("reference-hardened")} />
        <label htmlFor="k-hard" style={{ margin: 0 }}>
          HardenedVault — reference target, Fix Kit applied (pre-authorised)
        </label>
      </div>
      <div className="radio-row">
        <input type="radio" id="k-evm" name="kind" checked={kind === "evm"} onChange={() => setKind("evm")} />
        <label htmlFor="k-evm" style={{ margin: 0 }}>
          My own contract on qorechain-diana
        </label>
      </div>

      <label htmlFor="name">Name</label>
      <input id="name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={defaultName || "My vault"} />

      {!isRef && (
        <>
          <label htmlFor="addr">Contract address on diana (EVM lane)</label>
          <input id="addr" type="text" value={evmAddress} onChange={(e) => setEvmAddress(e.target.value)} placeholder="0x…" />
          <label htmlFor="proof">Control proof — ML-DSA-87 signature over the registration statement (SPEC §5.1)</label>
          <textarea id="proof" rows={3} value={controlProofSig} onChange={(e) => setControlProofSig(e.target.value)} placeholder="Signature from the contract controller's registered PQ key" />
          <div className="panel caution" style={{ marginTop: "1.2rem" }}>
            <p className="kicker" style={{ color: "var(--caution)" }}>Before you continue</p>
            <p className="small" style={{ margin: 0 }}>
              A campaign against your own contract runs from a fresh testnet drill account whose classical
              key you deliberately hand to the attacker engine — the same model as the official Q-Day
              Drill. Use only an account that has never held mainnet funds. The key is held in worker memory
              during the run and is never stored. Note: live diana campaigns are currently blocked in this
              deployment — they need a funded testnet account (see the target page after registering). Local
              campaigns against the reference targets work in full.
            </p>
            <div className="radio-row" style={{ marginTop: "0.8rem" }}>
              <input id="ack" type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
              <label htmlFor="ack" style={{ margin: 0 }}>
                I control this contract and I understand the drill-account model.
              </label>
            </div>
          </div>
        </>
      )}

      {error && <p className="field-error">{error}</p>}
      <p style={{ marginTop: "1.4rem" }}>
        <button className="btn" type="submit" disabled={busy || (!isRef && !ack)}>
          {busy ? "REGISTERING…" : "Register target"}
        </button>
      </p>
    </form>
  );
}
