"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Crosshair } from "lucide-react";
import { UnavailablePanel } from "./UnavailablePanel";

/**
 * The explanation shown BEFORE anything is started on a deployment
 * whose API is read-only for campaigns (the hosted one): it serves the
 * recorded campaigns from a seeded store that is not persistent across
 * server instances, so a run started there would vanish from the
 * target's history and its page would 404. The honest action is to say
 * so up front and point at the local runner — never to start silently.
 */
function ReadOnlyNotice() {
  return (
    <UnavailablePanel
      title="New campaigns don't start from this hosted site"
      cause="This hosted deployment is read-only for campaigns: it serves the recorded campaigns from a seeded store that is not persistent across server instances, so a run started here would vanish instead of joining this target's history."
    />
  );
}

export function RunCampaignButton({
  targetId,
  kind,
  campaignsReadOnly = false,
}: {
  targetId: string;
  kind: string;
  campaignsReadOnly?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ cause?: string } | null>(null);
  const [notice, setNotice] = useState(false);

  async function run() {
    if (campaignsReadOnly) {
      // No request is made: the panel comes first, nothing is started.
      setNotice((v) => !v);
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      // Same-origin proxy (app/api/targets/[id]/runs): the browser never
      // calls the API cross-origin, so a dead API is a structured 502 —
      // never a bare "Failed to fetch".
      const res = await fetch(`/api/targets/${targetId}/runs`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (json.error === "campaigns-read-only") {
          // The API itself is read-only (the capability check above was
          // made when the page rendered; this is the same honesty,
          // enforced at the source).
          setNotice(true);
        } else {
          setFailure(
            json.error === "api-unreachable"
              ? {}
              : { cause: `The API refused the request: ${json.error ?? `status ${res.status}`}.` },
          );
        }
        setBusy(false);
        return;
      }
      router.push(`/runs/${json.run.id}`);
    } catch {
      setFailure({});
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={run}
        disabled={busy}
        aria-expanded={campaignsReadOnly ? notice : undefined}
        className="qg-button qg-button-primary"
      >
        <Crosshair size={18} strokeWidth={1.75} aria-hidden />
        {busy ? <span className="font-mono text-[0.9rem]">QUEUING…</span> : "Run campaign"}
      </button>
      {campaignsReadOnly && <p className="mt-2 text-sm text-ink-3">Hosted campaigns are read-only. This button opens an explanation.</p>}
      {kind === "evm" && !campaignsReadOnly && (
        <p className="mt-3 max-w-[34rem] leading-relaxed text-ink-2">
          Live diana campaigns are blocked in this deployment (a funded testnet account is required), so
          this run will be recorded as failed with that reason stated — never simulated.
        </p>
      )}
      {notice && <ReadOnlyNotice />}
      {failure !== null && <UnavailablePanel title="This campaign couldn't be started" cause={failure.cause} />}
    </div>
  );
}
