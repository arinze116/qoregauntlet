import type { SurfaceEntry } from "@qoregauntlet/shared";

/** The surface map: every function on the target, how the scanner
 *  classified it, which rules fired, which attacks were planned. */
export function SurfaceTable({ entries }: { entries: SurfaceEntry[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[0.9375rem]">
        <thead>
          <tr className="border-b border-line-strong text-left font-mono text-[0.72rem] uppercase tracking-[0.1em] text-ink-3">
            <th className="py-2 pr-4 font-medium">Function</th>
            <th className="py-2 pr-4 font-medium">Classification</th>
            <th className="py-2 pr-4 font-medium">Rules fired</th>
            <th className="py-2 font-medium">Planned attacks</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.signature} className="border-b border-line transition-colors duration-150 hover:bg-paper-raised">
              <td className="py-2.5 pr-4 font-mono text-[0.83rem]">{e.signature}</td>
              <td className="py-2.5 pr-4 font-mono text-[0.83rem]">{e.classification.replace(/_/g, " ")}</td>
              <td className="py-2.5 pr-4 font-mono text-[0.83rem] text-ink-2">{e.rulesFired.join(", ") || "—"}</td>
              <td className="py-2.5 font-mono text-[0.83rem] text-ink-2">{e.plannedAttacks.join(", ") || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
