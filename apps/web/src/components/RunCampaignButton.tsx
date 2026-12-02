"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Crosshair } from "lucide-react";
import { UnavailablePanel } from "./UnavailablePanel";

/**
 * The explanation shown BEFORE anything is started on a deployment
 * whose API is read-only for campaigns: it serves recorded campaigns
 * from a store that is not persistent, so a run started there would
 * vanish from the target's history. Kept for such deployments; the
 * production runner is persistent and never shows it.
 */
function ReadOnlyNotice() {
  return (
    <UnavailablePanel
      title="New campaigns don't start from this deployment"
      cause="This deployment is read-only for campaigns: it serves recorded campaigns from a store that is not persistent, so a run started here would vanish instead of joining this target's history."
    />
  );
}

type Environment = "DIANA_TESTNET" | "LOCAL_ANVIL";

const ENVIRONMENTS: { id: Environment; label: string; note: string }[] = [
  {
    id: "DIANA_TESTNET",
    label: "Diana testnet",
    note: "The real campaign: attacks execute as transactions on qorechain-diana against the deployed contract, and the verdict is recorded and attested on-chain in the Verdict Registry. Takes a few minutes; a daily cap protects the operator account.",
  },
  {
    id: "LOCAL_ANVIL",
    label: "Local chain",
    note: "A fast rehearsal: the same catalogue and scanner run against a fresh local chain on the runner. Real results, labelled Local Anvil — not attested on-chain.",
  },
];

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
  const [environment, setEnvironment] = useState<Environment>("DIANA_TESTNET");
  const selectable = kind !== "evm";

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
        body: JSON.stringify(selectable ? { environment } : {}),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (json.error === "campaigns-read-only") {
          setNotice(true);
        } else if (json.error === "queue-full") {
          setFailure({
            cause:
              "The runner's queue is full — several campaigns are already waiting. Nothing was started; try again in a few minutes.",
          });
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

  const selected = ENVIRONMENTS.find((e) => e.id === environment) ?? ENVIRONMENTS[0];

  return (
    <div>
      {selectable && !campaignsReadOnly && (
        <div className="mb-3">
          <div
            role="radiogroup"
            aria-label="Campaign environment"
            className="inline-flex rounded-full border border-line p-1"
          >
            {ENVIRONMENTS.map((env) => (
              <button
                key={env.id}
                type="button"
                role="radio"
                aria-checked={environment === env.id}
                onClick={() => setEnvironment(env.id)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  environment === env.id ? "bg-action text-on-action" : "text-ink-2 hover:text-ink-1"
                }`}
              >
                {env.label}
              </button>
            ))}
          </div>
          <p className="mt-2 max-w-[34rem] leading-relaxed text-ink-2">{selected.note}</p>
        </div>
      )}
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
      {campaignsReadOnly && <p className="mt-2 text-sm text-ink-3">Campaigns are read-only on this deployment. This button opens an explanation.</p>}
      {kind === "evm" && !campaignsReadOnly && (
        <p className="mt-3 max-w-[34rem] leading-relaxed text-ink-2">
          Campaigns run on diana against gauntlet targets. Your own contract must first be deployed
          through the gauntlet pipeline (Methodology: running against your own contract) — a run
          started now is recorded as failed with that reason stated, never simulated.
        </p>
      )}
      {notice && <ReadOnlyNotice />}
      {failure !== null && <UnavailablePanel title="This campaign couldn't be started" cause={failure.cause} />}
    </div>
  );
}
