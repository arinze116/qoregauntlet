import type { ReactNode } from "react";

export function SectionHead({ title, note }: { title: string; note?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <h2 className="text-xl font-semibold tracking-[-.035em] text-ink sm:text-2xl">{title}</h2>
      {note && <div className="text-sm text-ink-3">{note}</div>}
    </div>
  );
}

export function SectionNav({ label, sections }: { label: string; sections: readonly (readonly [string, string])[] }) {
  return (
    <nav aria-label={label} className="section-nav">
      {sections.map(([id, title]) => <a key={id} href={`#${id}`} className="nav-link"><span>{title}</span></a>)}
    </nav>
  );
}
