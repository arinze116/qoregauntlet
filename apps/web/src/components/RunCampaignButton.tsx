"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Crosshair } from "lucide-react";
import { API_BASE } from "@/lib/api";

export function RunCampaignButton({ targetId, kind }: { targetId: string; kind: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/targets/${targetId}/runs`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `API returned ${res.status}`);
      router.push(`/runs/${json.run.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="inline-flex min-h-[48px] items-center gap-2.5 rounded-lg bg-breach px-6 py-3 text-[1rem] font-semibold text-paper shadow-[0_1px_2px_rgba(28,25,19,0.25),0_6px_16px_-8px_rgba(188,42,26,0.55)] transition-[transform,box-shadow,background-color] duration-150 ease-out hover:-translate-y-px hover:shadow-[0_2px_3px_rgba(28,25,19,0.25),0_10px_20px_-8px_rgba(188,42,26,0.55)] active:scale-[0.96] disabled:cursor-not-allowed disabled:bg-ink-3 disabled:shadow-none"
      >
        <Crosshair size={18} strokeWidth={1.75} aria-hidden />
        {busy ? <span className="font-mono text-[0.9rem]">QUEUING…</span> : "Run campaign"}
      </button>
      {kind === "evm" && (
        <p className="mt-3 max-w-[34rem] leading-relaxed text-ink-2">
          Live diana campaigns are blocked in this deployment (a funded testnet account is required), so
          this run will be recorded as failed with that reason stated — never simulated.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 font-medium text-breach">
          {error}
        </p>
      )}
    </div>
  );
}
