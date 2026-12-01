"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Refreshes the server-rendered page every 2s while a run is live
 *  (design.md §5: a plain status line updates; no skeleton shimmer). */
export function PollRefresh({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(t);
  }, [active, router]);
  if (!active) return null;
  return (
    <p className="mono small" style={{ color: "var(--brass)" }}>
      <span className="pulse-dot" />
      RUNNING — THIS PAGE UPDATES AS RESULTS LAND
    </p>
  );
}
