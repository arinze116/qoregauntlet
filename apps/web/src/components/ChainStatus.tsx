"use client";

import { useEffect, useState } from "react";

const POLL_MS = 20_000;
/** A read older than two poll intervals is stale, and is labelled so:
 *  the height is only ever presented with the time it was actually
 *  read, never dressed as live. Diana itself can stall — a stalled
 *  chain and a stalled read are different claims, and the timestamp is
 *  what separates them. */
const STALE_MS = POLL_MS * 2;

function fmtReadTime(ts: number): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(ts));
}

/** Diana chain status, via the scaffold-carried @qorechain/sdk wiring
 *  in /api/chain. Polls every 20s; renders the height with the WAT time
 *  of the last successful read, and a stale marker when that read is
 *  older than two poll intervals or the latest polls are failing. */
export function ChainStatus() {
  const [lastRead, setLastRead] = useState<{ height: string; at: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let live = true;
    const read = () =>
      fetch("/api/chain", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          if (!live) return;
          if (d && typeof d.height === "string" && !d.error) {
            setLastRead({ height: d.height, at: Date.now() });
            setFailed(false);
          } else {
            setFailed(true);
          }
        })
        .catch(() => {
          if (live) setFailed(true);
        });
    read();
    const poll = setInterval(read, POLL_MS);
    // Tick so staleness is re-evaluated between polls, not only on one.
    const tick = setInterval(() => setNow(Date.now()), 5_000);
    return () => {
      live = false;
      clearInterval(poll);
      clearInterval(tick);
    };
  }, []);

  if (!lastRead) {
    return (
      <span className="font-mono text-[0.75rem] uppercase tracking-[0.08em] text-ink-3">
        {failed ? "Diana — chain read failed" : "Diana — reading…"}
      </span>
    );
  }

  const stale = failed || now - lastRead.at > STALE_MS;
  return (
    <span className="tnum inline-flex items-center gap-2 font-mono text-[0.75rem] uppercase tracking-[0.08em] text-ink-2">
      <span
        aria-hidden
        className={`inline-block h-[7px] w-[7px] rounded-full ${stale ? "bg-caution" : "pulse-dot bg-held"}`}
      />
      Diana · block {lastRead.height} · read {fmtReadTime(lastRead.at)} WAT
      {stale && <span className="font-semibold text-caution">· stale</span>}
    </span>
  );
}
