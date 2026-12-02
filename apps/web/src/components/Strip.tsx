import { unitForEnv, weiToEth } from "@/lib/format";

export interface StripResult {
  attackId: string;
  status: string;
}

const TICK_CLASS: Record<string, string> = {
  SUCCEEDED: "bg-breach",
  REFUSED: "bg-held",
  NOT_APPLICABLE: "bg-line-strong",
  ERROR: "bg-caution",
  CONTAMINATED: "bg-caution",
};

const SIZES = {
  full: { track: "h-[10px]", tick: "h-[18px]", gap: "py-[5px]" },
  medium: { track: "h-2", tick: "h-[14px]", gap: "py-[4px]" },
  small: { track: "h-[6px]", tick: "h-[11px]", gap: "py-[3px]" },
} as const;

/**
 * The Strip (design.md v2 §5) — the product's signature visual, drawn only
 * from a run's own numbers: track = value at risk, filled segment = value
 * the attacker moved, one tick per catalogue attack coloured by outcome.
 */
export function Strip({
  results,
  valueAtRiskWei,
  valueMovedWei,
  size = "medium",
  caption = false,
  linkTicks = false,
  onPlate = false,
  environment,
}: {
  results?: StripResult[];
  valueAtRiskWei?: string;
  valueMovedWei?: string;
  size?: keyof typeof SIZES;
  caption?: boolean;
  linkTicks?: boolean;
  onPlate?: boolean;
  environment?: string;
}) {
  const unit = unitForEnv(environment);
  const risk = valueAtRiskWei ? BigInt(valueAtRiskWei) : 0n;
  const moved = valueMovedWei ? BigInt(valueMovedWei) : 0n;
  const pct = risk > 0n ? Number((moved * 10000n) / risk) / 100 : 0;
  const s = SIZES[size];
  const succeeded = results?.filter((r) => r.status === "SUCCEEDED").length;
  const refused = results?.filter((r) => r.status === "REFUSED").length;
  const na = results?.filter((r) => r.status === "NOT_APPLICABLE").length;

  // A target that holds no funds (e.g. the VerdictRegistry) has no
  // value-at-risk scale to draw: a full-length track would invent one.
  // Render the outcome ticks on a hairline and say what the grade means.
  if (risk === 0n) {
    return (
      <figure className="m-0">
        <div className={`relative ${s.gap}`} role="img" aria-label="No value at risk: this target holds no funds">
          <div className={`relative w-full border-t ${onPlate ? "border-white/25" : "border-line-strong"}`} style={{ height: 0 }}>
            {results?.map((r, i) => {
              const left = `${((i + 0.5) / results.length) * 100}%`;
              const cls =
                onPlate && r.status === "NOT_APPLICABLE" ? "bg-white/40" : (TICK_CLASS[r.status] ?? "bg-caution");
              return (
                <span
                  key={r.attackId}
                  className="absolute top-0 block"
                  style={{ left, transform: "translate(-50%, -50%)" }}
                  title={`${r.attackId} — ${r.status.replace(/_/g, " ")}`}
                >
                  <span className={`block w-[2px] ${s.tick} ${cls}`} />
                </span>
              );
            })}
          </div>
        </div>
        <figcaption className={`tnum mt-1.5 font-mono text-[0.75rem] ${onPlate ? "text-plate-ink/60" : "text-ink-2"}`}>
          No value at risk — this target holds no funds; the grade reflects refusal behaviour only
          {results && (
            <>
              {" · "}
              {succeeded} of {results.length} attacks succeeded · {refused} refused · {na} not applicable
            </>
          )}
        </figcaption>
      </figure>
    );
  }

  return (
    <figure className="m-0">
      <div className={`relative ${s.gap}`} role="img" aria-label={`Value moved: ${weiToEth(valueMovedWei, unit)} of ${weiToEth(valueAtRiskWei, unit)} at risk`}>
        <div
          className={`relative w-full ${s.track} ${
            onPlate ? (moved > 0n ? "bg-breach/25" : "bg-white/15") : moved > 0n ? "bg-breach/10" : "bg-line/60"
          }`}
        >
          {moved > 0n ? (
            <div
              className={`strip-fill absolute left-0 top-0 h-full ${onPlate ? "bg-[#e5604d]" : "bg-breach"}`}
              style={{ width: `${Math.max(pct, 1.5)}%` }}
            />
          ) : (
            <div className={`absolute left-0 top-0 h-full w-[3px] ${onPlate ? "bg-[#3fa97c]" : "bg-held"}`} />
          )}
          {results?.map((r, i) => {
            const left = `${((i + 0.5) / results.length) * 100}%`;
            const cls =
              onPlate && r.status === "NOT_APPLICABLE" ? "bg-white/40" : (TICK_CLASS[r.status] ?? "bg-caution");
            const tick = (
              <span className={`block w-[2px] ${s.tick} ${cls}`} style={{ transform: "translate(-50%, -50%)" }} />
            );
            return linkTicks ? (
              <a
                key={r.attackId}
                href={`#attack-${r.attackId}`}
                className="absolute top-1/2 z-10 block"
                style={{ left }}
                aria-label={`${r.attackId} — ${r.status.replace(/_/g, " ")} — jump to the attack log row`}
                title={`${r.attackId} — ${r.status.replace(/_/g, " ")}`}
              >
                {tick}
              </a>
            ) : (
              <span key={r.attackId} className="absolute top-1/2 block" style={{ left }} title={`${r.attackId} — ${r.status.replace(/_/g, " ")}`}>
                {tick}
              </span>
            );
          })}
        </div>
      </div>
      {caption && (
        <figcaption className={`tnum mt-1.5 font-mono text-[0.75rem] ${onPlate ? "text-plate-ink/60" : "text-ink-2"}`}>
          {weiToEth(valueMovedWei, unit)} moved of {weiToEth(valueAtRiskWei, unit)} at risk
          {results && (
            <>
              {" · "}
              {succeeded} of {results.length} attacks succeeded · {refused} refused · {na} not applicable
            </>
          )}
        </figcaption>
      )}
    </figure>
  );
}
