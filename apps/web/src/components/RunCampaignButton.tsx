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
        className="inline-flex min-h-[48px] items-center gap-2.5 rounded-lg bg-breach px-6 py-3 text-[1rem] font-semibold text-paper shadow-[0_1px_2px_rgba(28,25,19,0.25),0_6px_16px_-8px_rgba(188,42,26,0.55)] transition-[transform,box-shadow,background-color] duration-150 ease-out hover:-translate-y-px hover:shadow-[0_2px_3px_rgba(28,25,19,0.25),0_10px_20px_-8px_rgba(188,42,26,0.55)] active:scale-[0.96] disabled:cursor-not-allowed disabled:bg-ink-3 disabled:shadow-none"
      >
        <Crosshair size={18} strokeWidth={1.75} aria-hidden />
        {busy ? <span className="font-mono text-[0.9rem]">QUEUING…</span> : "Run campaign"}
      </button>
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
