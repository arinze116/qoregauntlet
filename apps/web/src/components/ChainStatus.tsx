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
  if (!data) return <span className="mono small dim">DIANA — reading…</span>;
  if (data.error) return <span className="mono small" style={{ color: "var(--caution)" }}>DIANA — {data.error}</span>;
  return (
    <span className="mono small dim">
      DIANA TESTNET — CHAIN {data.chainId} · BLOCK {data.height}
    </span>
  );
}
