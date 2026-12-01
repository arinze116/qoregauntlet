"use client";

import { useEffect, useState } from "react";

/** Live diana chain status, via the scaffold-carried @qorechain/sdk wiring
 *  in /api/chain. Plainly labelled when the read fails. */
export function ChainStatus() {
  const [data, setData] = useState<{ chainId?: string; height?: string; error?: string } | null>(null);
  useEffect(() => {
    fetch("/api/chain")
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData({ error: "chain read failed" }));
  }, []);
  if (!data)
    return (
      <span className="tnum font-mono text-[0.75rem] uppercase tracking-[0.08em] text-ink-3">
        Diana — reading…
      </span>
    );
  if (data.error)
    return (
      <span className="font-mono text-[0.75rem] uppercase tracking-[0.08em] text-caution">
        Diana — {data.error}
      </span>
    );
  return (
    <span className="tnum inline-flex items-center gap-2 font-mono text-[0.75rem] uppercase tracking-[0.08em] text-ink-2">
      <span aria-hidden className="pulse-dot inline-block h-[7px] w-[7px] rounded-full bg-held" />
      Diana · block {data.height}
    </span>
  );
}
