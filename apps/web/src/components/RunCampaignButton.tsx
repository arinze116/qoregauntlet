"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
      <button className="btn attack" onClick={run} disabled={busy}>
        {busy ? "QUEUING…" : "Run campaign"}
      </button>
      {kind === "evm" && (
        <p className="small dim" style={{ maxWidth: "34rem" }}>
          Live diana campaigns are blocked in this deployment (a funded testnet account is required), so
          this run will be recorded as failed with that reason stated — never simulated.
        </p>
      )}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
