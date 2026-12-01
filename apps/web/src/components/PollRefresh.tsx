"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Refreshes the server-rendered page every 2s while a run is live
 *  (design.md v2 §7: a plain mono status line updates; no skeleton shimmer). */
export function PollRefresh({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(t);
  }, [active, router]);
  if (!active) return null;
  return (
    <p className="inline-flex items-center gap-2 font-mono text-[0.75rem] uppercase tracking-[0.08em] text-ink-2">
      <span aria-hidden className="pulse-dot inline-block h-[7px] w-[7px] rounded-full bg-breach" />
      Running — this page updates as results land
    </p>
  );
}
