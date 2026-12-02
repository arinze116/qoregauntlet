"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function PollRefresh({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(t);
  }, [active, router]);
  if (!active) return null;
  return (
    <p className="inline-flex items-center gap-2 text-sm text-ink-2">
      <span aria-hidden className="inline-block size-1.5 rounded-full bg-held" />
      Running — this page updates as results land
    </p>
  );
}
