import type { ReactNode } from "react";

export function SectionHead({ title, note }: { title: string; note?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <h2 className="text-2xl font-semibold tracking-[-.035em] text-ink">{title}</h2>
      {note && <div className="text-sm text-ink-3">{note}</div>}
    </div>
  );
}
