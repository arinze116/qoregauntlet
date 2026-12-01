import type { ReactNode } from "react";

/** A journal section head (design.md v2 §3/§4): the label is attached to
 *  the block it names, over a strong rule — never a floating eyebrow. */
export function SectionHead({ title, note }: { title: string; note?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 border-t-2 border-line-strong pt-4">
      <h2 className="text-[0.8rem] font-semibold uppercase tracking-[0.14em] text-ink">{title}</h2>
      {note && <div className="font-mono text-[0.75rem] text-ink-3">{note}</div>}
    </div>
  );
}
