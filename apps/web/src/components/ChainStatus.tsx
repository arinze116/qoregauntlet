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
  const [lastRead, setLastRead] = useState<{ height: string; at: string; receivedAt: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let live = true;
    const read = () =>
      fetch("/api/chain", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          if (!live) return;
          if (d && typeof d.height === "string" && typeof d.readAt === "string" && Number.isFinite(Date.parse(d.readAt)) && !d.error) {
            setLastRead({ height: d.height, at: d.readAt, receivedAt: Date.now() });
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
      <span className={`text-xs ${failed ? "text-caution" : "text-ink-3"}`}>
        {failed ? "Diana testnet · chain read failed" : "Diana testnet · reading…"}
      </span>
    );
  }

  const stale = failed || now - lastRead.receivedAt > STALE_MS;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-2">
      <span
        aria-hidden
        className={`inline-block size-1.5 rounded-full ${stale ? "bg-caution" : "bg-held"}`}
      />
      <span>Diana testnet</span><span className="font-mono">Block {lastRead.height}</span>
      <time dateTime={lastRead.at} title={lastRead.at}>Read {fmtReadTime(Date.parse(lastRead.at))} WAT</time>
      {stale && <span className="font-semibold text-caution">Stale</span>}
    </span>
  );
}
